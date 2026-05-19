const SCRIPT_RANGES = {
  cyrillic: /[\u0400-\u04FF]/,
  greek: /[\u0370-\u03FF]/,
  turkish: /[\u0100-\u024F]/,
  vietnamese: /[\u1EA0-\u1EFF]/,
};

// Characters attackers commonly use to imitate Latin letters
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

export function detectHomograph(hostname) {
  let severity = "none";
  const unicodeChars = [];
  const confusables = [];

  // ---------------------------------------------------------
  // 1. PUNYCODE DETECTION (xn--) -> CRITICAL
  // ---------------------------------------------------------
  if (hostname.includes("xn--")) {
    return {
      hasUnicode: true,
      unicodeChars: [],
      confusables: [],
      severity: "critical",
      hostname,
    };
  }

  // ---------------------------------------------------------
  // 2. Check actual characters in the hostname
  // ---------------------------------------------------------
  for (const char of hostname) {
    const code = char.charCodeAt(0);

    // ASCII → skip
    if (code <= 0x7f) continue;

    // Non-ASCII → this is Unicode
    unicodeChars.push(char);

    // Script classifications
    if (SCRIPT_RANGES.cyrillic.test(char)) severity = upgrade(severity, "high");
    else if (SCRIPT_RANGES.greek.test(char))
      severity = upgrade(severity, "high");
    else if (SCRIPT_RANGES.turkish.test(char))
      severity = upgrade(severity, "medium");
    else if (SCRIPT_RANGES.vietnamese.test(char))
      severity = upgrade(severity, "low");
    else severity = upgrade(severity, "low");

    // Confusable characters → CRITICAL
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

// Helper to escalate severity
function upgrade(current, next) {
  const levels = ["none", "low", "medium", "high", "critical"];
  return levels[Math.max(levels.indexOf(current), levels.indexOf(next))];
}
