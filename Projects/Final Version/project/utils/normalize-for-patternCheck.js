// Common phishing / impersonation keywords

// Obfuscation mapping (leet patterns attackers use)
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

export default function normalizeForPatternCheck(str) {
  // Lowercase
  let clean = str.toLowerCase();

  // Replace obfuscated characters with their canonical forms
  Object.entries(OBFUSCATION_MAP).forEach(([obf, normal]) => {
    clean = clean.replaceAll(obf, normal);
  });

  return clean;
}
