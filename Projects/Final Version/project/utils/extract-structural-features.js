// utils/extract-structural-features.js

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

// Keywords that should NEVER appear in subdomains of legit sites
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

export function extractStructuralFeatures(rawUrl, components) {
  const { hostname, subdomain, protocol } = components;

  const url = rawUrl.toLowerCase();

  // --------------------------------------------------
  // 🔴 HARD ATTACK FLAGS (ABSOLUTE)
  // --------------------------------------------------

  // Encoded traversal (%2e%2e)
  const hasEncodedTraversal = /%2e%2e/i.test(url);

  // Literal traversal (../)
  const hasLiteralTraversal = url.includes("../");

  // Encoded redirect (// via %2f%2f)
  const hasEncodedDoubleSlash = /%2f%2f/i.test(url);

  // Mid-path redirect (after protocol)
  const afterProtocol = url.replace(/^[a-z]+:\/\//i, "");
  const hasMidDoubleSlash = afterProtocol.includes("//");

  // @ userinfo redirect trick
  const hasAtSymbol = url.includes("@");

  // --------------------------------------------------
  // 🟡 SUSPICION SIGNALS (CONTEXTUAL)
  // --------------------------------------------------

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

  // --------------------------------------------------
  // PROTOCOL INFO
  // --------------------------------------------------

  const isHTTP = protocol === "http";
  const isHTTPS = protocol === "https";
  const isOtherProtocol = !isHTTP && !isHTTPS;

  return {
    // 🔴 absolute attacks
    hasEncodedTraversal,
    hasLiteralTraversal,
    hasEncodedDoubleSlash,
    hasMidDoubleSlash,
    hasAtSymbol,

    // 🟡 suspicion signals
    digitCount,
    hyphenCount,
    dotCount,
    entropy,
    suspiciousSubdomain,

    // protocol
    isHTTP,
    isHTTPS,
    isOtherProtocol,
  };
}
