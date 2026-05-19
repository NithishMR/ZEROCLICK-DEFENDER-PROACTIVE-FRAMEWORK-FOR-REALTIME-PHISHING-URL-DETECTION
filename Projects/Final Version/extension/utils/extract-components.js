// utils/extract-components.js

// Minimal public suffix list (can be expanded later)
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

export function extractComponents(rawUrl) {
  try {
    const url = new URL(rawUrl);

    const protocol = url.protocol.replace(":", "").toLowerCase();
    const hostname = url.hostname.toLowerCase(); // punycoded if needed
    const path = url.pathname;
    const queryObject = Object.fromEntries(url.searchParams.entries());

    // ----------------------------
    // IP ADDRESS DETECTION
    // ----------------------------
    const isIPAddress = isIPv4(hostname) || isIPv6(hostname);

    // ----------------------------
    // DOMAIN PARSING
    // ----------------------------
    let registrableDomain = null;
    let subdomain = null;
    let tld = null;

    if (!isIPAddress) {
      const parts = hostname.split(".");

      // Check multi-part TLDs first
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
      hostname, // resolved hostname (punycoded)
      registrableDomain, // ownership boundary
      subdomain,

      path,
      queryObject,

      isIPAddress,
    };
  } catch {
    return null;
  }
}
