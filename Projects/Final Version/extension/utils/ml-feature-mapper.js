// utils/ml-feature-mapper.js

export default function featureMapper({
  components,
  keywordInfo,
  typoInfo,
  homographInfo,
  structuralRaw,
}) {
  if (!components || !structuralRaw) return null;

  const hostname = components.hostname || "";

  return {
    // -------------------------
    // Protocol / host
    // -------------------------
    is_ip_address: components.isIPAddress ? 1 : 0,
    is_http: structuralRaw.isHTTP ? 1 : 0,
    is_https: structuralRaw.isHTTPS ? 1 : 0,

    // -------------------------
    // Length & structure
    // -------------------------
    domain_length: hostname.length,
    // subdomain_count: components.subdomainCount || 0,
    subdomain_count: components.subdomain
      ? components.subdomain.split(".").length
      : 0,

    // -------------------------
    // Character composition
    // -------------------------
    digit_count: structuralRaw.digitCount ?? 0,
    hyphen_count: structuralRaw.hyphenCount ?? 0,
    dot_count: structuralRaw.dotCount ?? 0,
    entropy: structuralRaw.entropy ?? 0,

    // -------------------------
    // Structural tricks
    // -------------------------
    has_encoded_traversal: structuralRaw.hasEncodedTraversal ? 1 : 0,
    has_literal_traversal: structuralRaw.hasLiteralTraversal ? 1 : 0,
    has_encoded_redirect: structuralRaw.hasEncodedDoubleSlash ? 1 : 0,
    has_mid_double_slash: structuralRaw.hasMidDoubleSlash ? 1 : 0,
    has_at_symbol: structuralRaw.hasAtSymbol ? 1 : 0,

    suspicious_subdomain: structuralRaw.suspiciousSubdomain ? 1 : 0,

    // -------------------------
    // Intent & brand signals
    // -------------------------
    has_intent: keywordInfo?.hasIntent ? 1 : 0,
    // intent_in_domain: keywordInfo?.intentInDomain ? 1 : 0, you must implement this
    has_brand_reference: keywordInfo?.hasBrandReference ? 1 : 0,
    // brand_in_domain: keywordInfo?.brandInDomain ? 1 : 0, you must implement this

    // -------------------------
    // Typosquatting
    // -------------------------
    is_typosquat: typoInfo?.isSimilarToBrand ? 1 : 0,
    typo_distance:
      typeof typoInfo?.editDistance === "number" ? typoInfo.editDistance : -1,

    // -------------------------
    // Homograph
    // -------------------------
    homograph_severity: homographInfo?.severity
      ? HOMOGRAPH_SEVERITY_MAP[homographInfo.severity]
      : 0,
  };
}
const HOMOGRAPH_SEVERITY_MAP = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};
