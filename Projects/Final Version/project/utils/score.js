// utils/score.js

import { POPULAR_DOMAINS } from "./POPULAR_DOMAINS.js";
const TRUSTED_BRANDS = new Set([
  "google.com",
  "github.com",
  "facebook.com",
  "paypal.com",
  "apple.com",
  "microsoft.com",
  "amazon.com",
  "linkedin.com",
  "netflix.com",
]);

const BRAND_LABELS = [
  "google",
  "paypal",
  "apple",
  "amazon",
  "microsoft",
  "facebook",
  "github",
  "linkedin",
  "netflix",
];

const DOMAIN_INTENT_KEYWORDS = [
  "login",
  "signin",
  "verify",
  "secure",
  "account",
  "auth",
  "validate",
  "update",
];

export function computeRiskScore({
  keywordInfo,
  typoInfo,
  homographInfo,
  structuralRaw,
  components,
}) {
  const registrableDomain = components?.registrableDomain;
  const isTrustedBrand = TRUSTED_BRANDS.has(registrableDomain);
  const isPopularDomain = POPULAR_DOMAINS.has(registrableDomain);
  const domainLabel = registrableDomain?.split(".")[0] || "";

  // ==================================================
  // 🔴 TIER 1 — ABSOLUTE ATTACKS (NO ML, NO CLOUD)
  // ==================================================

  if (
    homographInfo?.severity === "critical" ||
    homographInfo?.severity === "high"
  ) {
    return verdict("red", "high", ["HOMOGRAPH_ATTACK"]);
  }

  if (
    structuralRaw?.hasEncodedTraversal ||
    structuralRaw?.hasLiteralTraversal
  ) {
    return verdict("red", "high", ["PATH_TRAVERSAL_ATTACK"]);
  }

  if (
    structuralRaw?.hasEncodedDoubleSlash ||
    structuralRaw?.hasMidDoubleSlash ||
    structuralRaw?.hasAtSymbol
  ) {
    return verdict("red", "high", ["REDIRECT_TRICK"]);
  }

  if (typoInfo?.isSimilarToBrand && !typoInfo?.isExactBrandMatch) {
    return verdict("red", "high", ["TYPOSQUATTING"]);
  }

  // ==================================================
  // 🟡 TIER 2 — SUSPICIOUS (ML ESCALATION DEPENDS ON POPULARITY)
  // ==================================================

  // Brand name embedded in domain + login intent
  if (
    keywordInfo?.hasIntent &&
    !isTrustedBrand &&
    BRAND_LABELS.some((b) => domainLabel.includes(b))
  ) {
    return verdict(
      "yellow",
      isPopularDomain ? "low" : "medium",
      ["BRAND_IN_DOMAIN_WITH_LOGIN_INTENT"],
      {
        escalateToML: !isPopularDomain,
      },
    );
  }

  if (
    keywordInfo?.hasBrandReference &&
    keywordInfo?.hasIntent &&
    !isTrustedBrand
  ) {
    return verdict(
      "yellow",
      isPopularDomain ? "low" : "medium",
      ["BRAND_IMPERSONATION"],
      {
        escalateToML: !isPopularDomain,
      },
    );
  }

  if (keywordInfo?.hasIntent && !isTrustedBrand) {
    return verdict(
      "yellow",
      isPopularDomain ? "low" : "medium",
      ["LOGIN_INTENT_ON_UNTRUSTED_DOMAIN"],
      {
        escalateToML: !isPopularDomain,
      },
    );
  }

  if (structuralRaw?.suspiciousSubdomain) {
    return verdict(
      "yellow",
      isPopularDomain ? "low" : "medium",
      ["SUSPICIOUS_SUBDOMAIN"],
      {
        escalateToML: !isPopularDomain,
      },
    );
  }

  if (components?.isIPAddress) {
    return verdict("yellow", "medium", ["IP_BASED_URL"], {
      escalateToML: true,
    });
  }

  // ==================================================
  // 🟢 TIER 3 — SAFE (OPTIONAL LOCAL ML FEED)
  // ==================================================

  const hasDomainIntent = DOMAIN_INTENT_KEYWORDS.some((k) =>
    domainLabel.includes(k),
  );

  const feedToLocalML =
    hasDomainIntent &&
    !isTrustedBrand &&
    !isPopularDomain &&
    BRAND_LABELS.some((b) => domainLabel.includes(b));

  return verdict("green", "high", ["NO_RISK_SIGNALS"], { feedToLocalML });
}

// --------------------------------------------------

function verdict(level, confidence, reasons, options = {}) {
  return {
    verdict: level,
    confidence,
    reasons,

    // ML / Cloud routing
    escalateToML: options.escalateToML ?? false,
    escalateToCloud: options.escalateToCloud ?? false,

    // Silent learning channel
    feedToLocalML: options.feedToLocalML ?? false,
  };
}

// function demo() {
//   const [first, second, third] = [...POPULAR_DOMAINS];
//   console.log(first, second, third);
// }
// demo();
