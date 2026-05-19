// utils/normalize-url.js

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

export function normalizeURL(rawUrl) {
  try {
    const url = new URL(rawUrl);

    // --------------------------------------------------
    // 1. Protocol & hostname normalization
    // --------------------------------------------------
    url.protocol = url.protocol.toLowerCase();
    url.hostname = url.hostname.toLowerCase();

    // --------------------------------------------------
    // 2. Remove fragment (#...)
    // --------------------------------------------------
    url.hash = "";

    // --------------------------------------------------
    // 3. Normalize pathname safely
    // --------------------------------------------------
    // DO NOT decode
    // DO NOT resolve traversal
    // Only remove trailing slash (except root)
    if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
      url.pathname = url.pathname.slice(0, -1);
    }

    // --------------------------------------------------
    // 4. Normalize query params
    // --------------------------------------------------
    const params = Array.from(url.searchParams.entries())
      .filter(([key]) => !TRACKING_PARAMS.has(key.toLowerCase()))
      .sort(([a], [b]) => a.localeCompare(b));

    url.search = params.length
      ? "?" + new URLSearchParams(params).toString()
      : "";

    // --------------------------------------------------
    // 5. Return stable string form
    // --------------------------------------------------
    return url.toString();
  } catch {
    // If URL parsing fails, return original string untouched
    return rawUrl;
  }
}
