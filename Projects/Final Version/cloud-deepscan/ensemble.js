function sigmoid(x) {
  return 1 / (1 + Math.exp(-x));
}

function computeFinalScore(edgeProb, metaScore) {
  const logit = -4 + (3 * edgeProb) + (4 * metaScore);
  const prob = sigmoid(logit);

  let label = "SAFE";
  if (prob > 0.6) label = "PHISHING";
  else if (prob > 0.4) label = "SUSPICIOUS";

  return { prob, label };
}

module.exports = { computeFinalScore };