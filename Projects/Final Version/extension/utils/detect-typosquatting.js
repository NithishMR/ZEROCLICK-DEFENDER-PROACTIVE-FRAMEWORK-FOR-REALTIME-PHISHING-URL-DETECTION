// utils/detect-typosquatting.js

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

// Levenshtein distance (unchanged, solid implementation)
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

export function detectTyposquatting(components) {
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
