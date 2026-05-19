async function computeMetaScore(url) {
  const domain = new URL(url).hostname;

  let score = 0;
  let total = 2;

  let whois = null;
  let sslChecker = null;

  try {
    const whoisPkg = await import("whois-json");
    whois = whoisPkg.default || whoisPkg;
  } catch (e) {
    console.warn("Could not load whois-json (ESM compatibility fallback)", e.message);
  }

  try {
    const sslPkg = await import("ssl-checker");
    sslChecker = sslPkg.default || sslPkg;
  } catch (e) {
    console.warn("Could not load ssl-checker (ESM compatibility fallback)", e.message);
  }

  try {
    if (whois) {
      const data = await whois(domain).catch(() => null);
      if (data && data.creationDate) {
        const created = new Date(data.creationDate);
        const ageDays = (Date.now() - created) / (1000 * 60 * 60 * 24);
        if (ageDays < 30) score += 1;
      } else {
        score += 1;
      }
    } else {
      score += 1;
    }
  } catch {
    score += 1;
  }

  try {
    if (sslChecker) {
      const ssl = await sslChecker(domain);
      if (!ssl.valid) score += 1;
    } else {
      score += 1; 
    }
  } catch {
    score += 1;
  }

  return score / total;
}

module.exports = { computeMetaScore };