// utils/analyze-keyword.js
import normalizeForPatternCheck from "./normalize-for-patternCheck.js";

// What action is the page trying to push?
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

// Which brands are being referenced?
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

export function analyzeKeywords(components) {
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

    // Debug / ML usefulness
    rawScannedText: rawText,
    normalizedScannedText: normalized,
  };
}
