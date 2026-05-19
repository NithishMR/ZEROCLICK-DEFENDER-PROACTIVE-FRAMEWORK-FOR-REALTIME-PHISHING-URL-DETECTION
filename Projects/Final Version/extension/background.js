// ===================================================================
// BUNDLED BACKGROUND SERVICE WORKER (All utilities included)
// ===================================================================
// This file combines all utility functions into a single module
// to work around Chrome MV3 service worker import restrictions

// ===================================================================
// UTILITY: normalize-for-patternCheck.js
// ===================================================================
const OBFUSCATION_MAP = {
  0: "o",
  1: "l",
  3: "e",
  4: "a",
  5: "s",
  7: "t",
  "@": "a",
  $: "s",
  "!": "i",
};

function normalizeForPatternCheck(str) {
  let clean = str.toLowerCase();
  Object.entries(OBFUSCATION_MAP).forEach(([obf, normal]) => {
    clean = clean.replaceAll(obf, normal);
  });
  return clean;
}

// ===================================================================
// UTILITY: normalize-url.js
// ===================================================================
const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "fbclid",
  "gclid",
  "yclid",
  "mc_cid",
  "mc_eid",
]);

function normalizeURL(rawUrl) {
  try {
    const url = new URL(rawUrl);
    url.protocol = url.protocol.toLowerCase();
    url.hostname = url.hostname.toLowerCase();
    url.hash = "";
    
    if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
      url.pathname = url.pathname.slice(0, -1);
    }

    const params = Array.from(url.searchParams.entries())
      .filter(([key]) => !TRACKING_PARAMS.has(key.toLowerCase()))
      .sort(([a], [b]) => a.localeCompare(b));

    url.search = params.length
      ? "?" + new URLSearchParams(params).toString()
      : "";

    return url.toString();
  } catch {
    return rawUrl;
  }
}

// ===================================================================
// UTILITY: extract-components.js
// ===================================================================
const MULTI_PART_TLDS = [
  "co.uk",
  "org.uk",
  "gov.uk",
  "ac.uk",
  "com.au",
  "net.au",
  "org.au",
  "co.in",
  "com.br",
  "com.cn",
];

function isIPv4(hostname) {
  return /^(?:\d{1,3}\.){3}\d{1,3}$/.test(hostname);
}

function isIPv6(hostname) {
  return /^\[[0-9a-f:]+\]$/i.test(hostname) || /^[0-9a-f:]+$/i.test(hostname);
}

function extractComponents(rawUrl) {
  try {
    const url = new URL(rawUrl);
    const protocol = url.protocol.replace(":", "").toLowerCase();
    const hostname = url.hostname.toLowerCase();
    const path = url.pathname;
    const queryObject = Object.fromEntries(url.searchParams.entries());

    const isIPAddress = isIPv4(hostname) || isIPv6(hostname);

    let registrableDomain = null;
    let subdomain = null;
    let tld = null;

    if (!isIPAddress) {
      const parts = hostname.split(".");
      const lastTwo = parts.slice(-2).join(".");
      const lastThree = parts.slice(-3).join(".");

      if (MULTI_PART_TLDS.includes(lastTwo)) {
        tld = lastTwo;
        registrableDomain = parts.slice(-3).join(".");
        subdomain = parts.slice(0, -3).join(".") || null;
      } else if (MULTI_PART_TLDS.includes(lastThree)) {
        tld = lastThree;
        registrableDomain = parts.slice(-4).join(".");
        subdomain = parts.slice(0, -4).join(".") || null;
      } else if (parts.length >= 2) {
        tld = parts[parts.length - 1];
        registrableDomain = parts.slice(-2).join(".");
        subdomain = parts.slice(0, -2).join(".") || null;
      }
    }

    return {
      protocol,
      hostname,
      registrableDomain,
      subdomain,
      path,
      queryObject,
      isIPAddress,
    };
  } catch {
    return null;
  }
}

// ===================================================================
// UTILITY: analyze-keywords.js
// ===================================================================
const INTENT_KEYWORDS = [
  "login",
  "signin",
  "verify",
  "update",
  "reset",
  "confirm",
  "unlock",
  "auth",
  "session",
  "account",
  "password",
];

const BRAND_KEYWORDS = [
  "google",
  "paypal",
  "apple",
  "microsoft",
  "facebook",
  "amazon",
  "github",
  "linkedin",
  "netflix",
];

function analyzeKeywords(components) {
  const { subdomain, path, queryObject } = components;

  const rawText = [
    subdomain || "",
    path || "",
    Object.keys(queryObject || {}).join(" "),
    Object.values(queryObject || {}).join(" "),
  ]
    .join(" ")
    .toLowerCase();

  const normalized = normalizeForPatternCheck(rawText);

  const intentMatches = new Set();
  const brandMatches = new Set();

  for (const word of INTENT_KEYWORDS) {
    if (normalized.includes(word)) {
      intentMatches.add(word);
    }
  }

  for (const brand of BRAND_KEYWORDS) {
    if (normalized.includes(brand)) {
      brandMatches.add(brand);
    }
  }

  return {
    hasIntent: intentMatches.size > 0,
    intentKeywords: Array.from(intentMatches),
    hasBrandReference: brandMatches.size > 0,
    brandKeywords: Array.from(brandMatches),
    rawScannedText: rawText,
    normalizedScannedText: normalized,
  };
}

// ===================================================================
// UTILITY: detect-typosquatting.js
// ===================================================================
const BRAND_LIST = [
  "google",
  "facebook",
  "paypal",
  "apple",
  "amazon",
  "microsoft",
  "instagram",
  "netflix",
  "linkedin",
  "discord",
  "github",
  "twitter",
];

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const matrix = Array.from({ length: a.length + 1 }, () =>
    Array(b.length + 1).fill(0)
  );

  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }

  return matrix[a.length][b.length];
}

function detectTyposquatting(components) {
  const registrableDomain = components.registrableDomain;
  const sld = registrableDomain?.split(".")[0];

  if (!sld) {
    return {
      isSimilarToBrand: false,
    };
  }

  const segments = sld.toLowerCase().split("-");

  let closestMatch = null;
  let smallestDistance = Infinity;
  let matchedSegment = null;

  for (const segment of segments) {
    for (const brand of BRAND_LIST) {
      const distance = levenshtein(segment, brand);

      if (distance < smallestDistance) {
        smallestDistance = distance;
        closestMatch = brand;
        matchedSegment = segment;
      }
    }
  }

  const isExactBrandMatch = smallestDistance === 0;
  const isSimilarToBrand = smallestDistance > 0 && smallestDistance <= 2;

  return {
    isSimilarToBrand,
    isExactBrandMatch,
    targetBrand: closestMatch,
    domainSegment: matchedSegment,
    editDistance: smallestDistance,
    sld,
  };
}

// ===================================================================
// UTILITY: detect-homograph.js
// ===================================================================
const SCRIPT_RANGES = {
  cyrillic: /[\u0400-\u04FF]/,
  greek: /[\u0370-\u03FF]/,
  turkish: /[\u0100-\u024F]/,
  vietnamese: /[\u1EA0-\u1EFF]/,
};

const CONFUSABLE_MAP = {
  а: "a",
  е: "e",
  о: "o",
  р: "p",
  с: "c",
  х: "x",
  і: "i",
  ѕ: "s",
  ο: "o",
  τ: "t",
  ρ: "p",
  ν: "v",
  μ: "m",
  İ: "I",
  ı: "i",
};

function upgrade(current, next) {
  const levels = ["none", "low", "medium", "high", "critical"];
  return levels[Math.max(levels.indexOf(current), levels.indexOf(next))];
}

function detectHomograph(hostname) {
  let severity = "none";
  const unicodeChars = [];
  const confusables = [];

  if (hostname.includes("xn--")) {
    return {
      hasUnicode: true,
      unicodeChars: [],
      confusables: [],
      severity: "critical",
      hostname,
    };
  }

  for (const char of hostname) {
    const code = char.charCodeAt(0);

    if (code <= 0x7f) continue;

    unicodeChars.push(char);

    if (SCRIPT_RANGES.cyrillic.test(char)) severity = upgrade(severity, "high");
    else if (SCRIPT_RANGES.greek.test(char))
      severity = upgrade(severity, "high");
    else if (SCRIPT_RANGES.turkish.test(char))
      severity = upgrade(severity, "medium");
    else if (SCRIPT_RANGES.vietnamese.test(char))
      severity = upgrade(severity, "low");
    else severity = upgrade(severity, "low");

    if (CONFUSABLE_MAP[char]) {
      confusables.push({ char, looksLike: CONFUSABLE_MAP[char] });
      severity = "critical";
    }
  }

  return {
    hasUnicode: unicodeChars.length > 0,
    unicodeChars,
    confusables,
    severity,
    hostname,
  };
}

// ===================================================================
// UTILITY: extract-structural-features.js
// ===================================================================
function computeEntropy(str) {
  if (!str) return 0;

  const freq = {};
  for (const c of str) freq[c] = (freq[c] || 0) + 1;

  let entropy = 0;
  for (const c in freq) {
    const p = freq[c] / str.length;
    entropy -= p * Math.log2(p);
  }

  return entropy;
}

const SUSPICIOUS_SUBDOMAIN_TOKENS = [
  "login",
  "secure",
  "verify",
  "auth",
  "update",
  "reset",
  "account",
  "billing",
];

function extractStructuralFeatures(rawUrl, components) {
  const { hostname, subdomain, protocol } = components;

  const url = rawUrl.toLowerCase();

  const hasEncodedTraversal = /%2e%2e/i.test(url);
  const hasLiteralTraversal = url.includes("../");
  const hasEncodedDoubleSlash = /%2f%2f/i.test(url);
  const afterProtocol = url.replace(/^[a-z]+:\/\//i, "");
  const hasMidDoubleSlash = afterProtocol.includes("//");
  const hasAtSymbol = url.includes("@");

  const digitCount = (hostname.match(/\d/g) || []).length;
  const hyphenCount = (hostname.match(/-/g) || []).length;
  const dotCount = (hostname.match(/\./g) || []).length;

  const entropy = computeEntropy(hostname);

  let suspiciousSubdomain = false;
  if (subdomain) {
    for (const token of SUSPICIOUS_SUBDOMAIN_TOKENS) {
      if (subdomain.toLowerCase().includes(token)) {
        suspiciousSubdomain = true;
        break;
      }
    }
  }

  const isHTTP = protocol === "http";
  const isHTTPS = protocol === "https";
  const isOtherProtocol = !isHTTP && !isHTTPS;

  return {
    hasEncodedTraversal,
    hasLiteralTraversal,
    hasEncodedDoubleSlash,
    hasMidDoubleSlash,
    hasAtSymbol,
    digitCount,
    hyphenCount,
    dotCount,
    entropy,
    suspiciousSubdomain,
    isHTTP,
    isHTTPS,
    isOtherProtocol,
  };
}

// ===================================================================
// UTILITY: PREFIX-BASED PHISHING DETECTION
// ===================================================================
async function sha256(input) {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

function generateDomainCandidates(host) {
  const parts = host.split(".");
  const candidates = [];
  for (let i = 0; i < parts.length - 1; i++) {
    const candidate = parts.slice(i).join(".");
    candidates.push(candidate);
  }
  return candidates;
}

// ===================================================================
// MAIN SERVICE WORKER CODE
// ===================================================================
let prefixSet = new Set();

const OFFSCREEN_DOCUMENT_PATH = 'offscreen.html';
let creatingOffscreen;

// ========== LOAD PREFIX DATABASE ==========
async function loadPrefixDB() {
  try {
    const response = await fetch(chrome.runtime.getURL("prefix-db.json"));
    const data = await response.json();
    prefixSet = new Set(data);
    console.log("Prefix DB loaded:", prefixSet.size);
  } catch (error) {
    console.error("Failed to load prefix DB:", error);
  }
}

loadPrefixDB();

// ========== SERVICE WORKER KEEP-ALIVE MECHANISM ==========
async function keepServiceWorkerAlive() {
    chrome.alarms.create('keep-alive-alarm', { periodInMinutes: 4 });
}

chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'keep-alive-alarm') {
        console.log('[Keep-Alive] Service worker refreshed at', new Date().toISOString());
        setupOffscreenDocument().catch(() => { });
    }
});

keepServiceWorkerAlive();

// ========== OFFSCREEN DOCUMENT SETUP ==========
async function setupOffscreenDocument() {
    const existingContexts = await chrome.runtime.getContexts({
        contextTypes: ['OFFSCREEN_DOCUMENT'],
        documentUrls: [chrome.runtime.getURL(OFFSCREEN_DOCUMENT_PATH)]
    });

    if (existingContexts.length > 0) {
        return;
    }

    if (creatingOffscreen) {
        await creatingOffscreen;
        return;
    }

    creatingOffscreen = chrome.offscreen.createDocument({
        url: OFFSCREEN_DOCUMENT_PATH,
        reasons: [chrome.offscreen.Reason.WORKERS],
        justification: 'Run ONNX Runtime Web for ML inference',
    });

    try {
        await creatingOffscreen;
    } finally {
        creatingOffscreen = null;
    }
}

// ========== FEATURE COMPUTATION ==========
const HOMOGRAPH_SEVERITY_MAP = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

async function computeFeatures(url) {
    await setupOffscreenDocument();

    const rawHost = rawHostnameFromUrl(url);
    const homographInfo = detectHomograph(rawHost);

    const normalized = normalizeURL(url);
    const components = extractComponents(normalized);

    const keywordInfo = analyzeKeywords(components);
    const typoInfo = detectTyposquatting(components);

    const structuralRaw = extractStructuralFeatures(url, components);

    const hostname = components.hostname || "";

    return {
        features: [
            components.isIPAddress ? 1 : 0,
            structuralRaw.isHTTP ? 1 : 0,
            structuralRaw.isHTTPS ? 1 : 0,
            hostname.length,
            components.subdomain ? components.subdomain.split(".").length : 0,
            structuralRaw.digitCount ?? 0,
            structuralRaw.hyphenCount ?? 0,
            structuralRaw.dotCount ?? 0,
            structuralRaw.entropy ?? 0,
            structuralRaw.hasEncodedTraversal ? 1 : 0,
            structuralRaw.hasLiteralTraversal ? 1 : 0,
            structuralRaw.hasEncodedDoubleSlash ? 1 : 0,
            structuralRaw.hasMidDoubleSlash ? 1 : 0,
            structuralRaw.hasAtSymbol ? 1 : 0,
            structuralRaw.suspiciousSubdomain ? 1 : 0,
            keywordInfo?.hasIntent ? 1 : 0,
            keywordInfo?.hasBrandReference ? 1 : 0,
            typoInfo?.isSimilarToBrand ? 1 : 0,
            typeof typoInfo?.editDistance === "number" ? typoInfo.editDistance : -1,
            homographInfo?.severity ? HOMOGRAPH_SEVERITY_MAP[homographInfo.severity] : 0,
        ],
        highSignals:
            (structuralRaw?.hasEncodedTraversal ||
                structuralRaw?.hasLiteralTraversal ||
                structuralRaw?.hasMidDoubleSlash ||
                structuralRaw?.hasAtSymbol) ||
            (components?.isIPAddress && structuralRaw?.isHTTP),

        mediumSignals:
            structuralRaw?.suspiciousSubdomain ||
            keywordInfo?.hasIntent ||
            typoInfo?.isSimilarToBrand ||
            structuralRaw?.isHTTP,
    };
}

async function analyzeUrlLocal(url) {
    try {
        if (!url || !url.startsWith('http')) {
            return { verdict: "ERROR", risk_score: 0, reasons: ["Invalid URL format"] };
        }

        // Check against known phishing domains using prefix matching
        const rawHost = rawHostnameFromUrl(url);
        const candidates = generateDomainCandidates(rawHost);

        for (const domain of candidates) {
            const hash = await sha256(domain);
            const prefix = hash.substring(0, 8);

            if (prefixSet.has(prefix)) {
                console.log("Prefix hash function detected fake url:", url);
                return {
                    verdict: "RED",
                    risk_score: 100,
                    reasons: ["Known phishing domain (prefix match)"],
                };
            }
        }

        const { features, highSignals, mediumSignals } = await computeFeatures(url);
        
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error("Model inference timeout"));
            }, 30000);

            chrome.runtime.sendMessage(
                { type: 'run_model', features },
                (response) => {
                    clearTimeout(timeout);
                    
                    if (chrome.runtime.lastError) {
                        return reject(chrome.runtime.lastError);
                    }

                    if (!response?.success) {
                        return reject(new Error(response?.error || "Model inference failed"));
                    }

                    const output = response.result;
                    let prob = 0.5;

                    const probTensor = output?.output_probability || Object.values(output || {})[0];
                    const arr = probTensor?.cpuData ?? probTensor?.data ?? probTensor;

                    if (Array.isArray(arr) && arr.length >= 2) {
                        prob = Number(arr[1]);
                    } else if (Array.isArray(arr) && arr.length === 1) {
                        prob = Number(arr[0]);
                    }

                    prob = Math.max(0, Math.min(1, prob));

                    // MORE AGGRESSIVE BASELINES for obvious phishing patterns
                    let baseline = 0;
                    if (highSignals) {
                        baseline = 0.85; // Definite attack patterns
                    } else if (mediumSignals) {
                        baseline = 0.55; // Suspicious patterns (typosquatting, HTTP, login intent)
                    }
                    
                    const finalProb = Math.max(prob, baseline);

                    // LOWER THRESHOLDS for faster detection
                    let verdict = "GREEN";
                    if (finalProb >= 0.65) verdict = "RED";      // High risk
                    else if (finalProb >= 0.40) verdict = "YELLOW"; // Medium risk

                    resolve({
                        verdict,
                        risk_score: finalProb,
                        reasons: []
                    });
                }
            );
        });
    } catch (e) {
        console.error("Local Analysis Error", e);
        return { verdict: "ERROR", risk_score: 0, reasons: ["Analysis failed: " + e.message] };
    }
}

function rawHostnameFromUrl(rawUrl) {
    const withoutProto = rawUrl.replace(/^[a-z0-9.+-]+:\/\//i, "");
    return withoutProto.split(/[\/?:#]/, 1)[0] || "";
}

// ========== EVENT LISTENERS ==========
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete' && tab.url && tab.url.startsWith('http')) {
        const { autoScan = true } = await chrome.storage.local.get('autoScan');
        if (!autoScan) return;

        const result = await analyzeUrlLocal(tab.url);
        await chrome.storage.local.set({ [`result_${tabId}`]: result });
        updateBadge(tabId, result.verdict);
    }
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'scan_url' || request.action === 'scan_link') {
        analyzeUrlLocal(request.url)
            .then(result => sendResponse(result))
            .catch(error => sendResponse({ verdict: "ERROR", risk_score: 0, reasons: [error.message] }));
        return true;
    }

    if (request.type === 'run_model') {
        setupOffscreenDocument()
            .then(() => {
                chrome.runtime.sendMessage(
                    { type: 'run_model', features: request.features },
                    (response) => {
                        if (chrome.runtime.lastError) {
                            sendResponse({ success: false, error: chrome.runtime.lastError.message });
                        } else {
                            sendResponse(response);
                        }
                    }
                );
            })
            .catch(error => sendResponse({ success: false, error: error.message }));
        return true;
    }
});

function updateBadge(tabId, verdict) {
    let color = '#888';
    let text = '?';
    if (verdict === 'RED') { color = '#F44336'; text = '!!'; }
    else if (verdict === 'YELLOW') { color = '#FF9800'; text = '!'; }
    else if (verdict === 'GREEN') { color = '#4CAF50'; text = 'OK'; }
    chrome.action.setBadgeText({ tabId, text });
    chrome.action.setBadgeBackgroundColor({ tabId, color });
}

console.log("[Background] Service worker loaded successfully (bundled version)");
