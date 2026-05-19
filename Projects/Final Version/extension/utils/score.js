// utils/score.js

// Helper to send to offscreen
export async function runModelInOffscreen(features) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ type: 'run_model', features }, (response) => {
      if (chrome.runtime.lastError) {
        return reject(chrome.runtime.lastError);
      }
      if (!response) {
        return reject(new Error("No response from extension"));
      }
      if (response.success) {
        resolve(response.result);
      } else {
        reject(new Error(response.error || "Inference failed"));
      }
    });
  });
}

const HOMOGRAPH_SEVERITY_MAP = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

export async function computeRiskScore({
  keywordInfo,
  typoInfo,
  homographInfo,
  structuralRaw,
  components,
}) {
  const hostname = components.hostname || "";

  const features = [
    components.isIPAddress ? 1 : 0,
    structuralRaw.isHTTP ? 1 : 0,
    structuralRaw.isHTTPS ? 1 : 0,
    hostname.length,
    components.subdomain ? components.subdomain.split(".").length : 0,
    structuralRaw.digitCount ?? 0,
    structuralRaw.hyphenCount ?? 0,
    structuralRaw.dotCount ?? 0,
    structuralRaw.entropy ?? 0,
    structuralRaw.hasEncodedTraversal ? 1 : 0,
    structuralRaw.hasLiteralTraversal ? 1 : 0,
    structuralRaw.hasEncodedDoubleSlash ? 1 : 0,
    structuralRaw.hasMidDoubleSlash ? 1 : 0,
    structuralRaw.hasAtSymbol ? 1 : 0,
    structuralRaw.suspiciousSubdomain ? 1 : 0,
    keywordInfo?.hasIntent ? 1 : 0,
    keywordInfo?.hasBrandReference ? 1 : 0,
    typoInfo?.isSimilarToBrand ? 1 : 0,
    typeof typoInfo?.editDistance === "number" ? typoInfo.editDistance : -1,
    homographInfo?.severity ? HOMOGRAPH_SEVERITY_MAP[homographInfo.severity] : 0,
  ];

  try {
    const output = await runModelInOffscreen(features);

    // ---- probability extraction ----
    let prob = 0.5;

    const probTensor =
      output?.output_probability ||
      Object.values(output || {})[0];

    const arr =
      probTensor?.cpuData ??
      probTensor?.data ??
      probTensor;

    if (Array.isArray(arr) && arr.length >= 2) {
      prob = Number(arr[1]);
    } else if (Array.isArray(arr) && arr.length === 1) {
      prob = Number(arr[0]);
    }

    prob = Math.max(0, Math.min(1, prob));

    // ---- heuristic baseline ----
    const highSignals =
      (structuralRaw?.hasEncodedTraversal ||
        structuralRaw?.hasLiteralTraversal ||
        structuralRaw?.hasMidDoubleSlash ||
        structuralRaw?.hasAtSymbol) ||
      (components?.isIPAddress && structuralRaw?.isHTTP);

    const mediumSignals =
      structuralRaw?.suspiciousSubdomain ||
      keywordInfo?.hasIntent ||
      typoInfo?.isSimilarToBrand ||
      structuralRaw?.isHTTP;

    const baseline = highSignals ? 0.7 : (mediumSignals ? 0.4 : 0);

    const finalProb = Math.max(prob, baseline);

    const riskScore = Math.floor(finalProb * 100);

    const verdict =
      riskScore > 50 ? "RED" :
      riskScore > 20 ? "YELLOW" :
      "GREEN";

    return {
      verdict,
      risk_score: riskScore,
      reasons: ["ML_MODEL_PREDICTION"],
      features,
    };

  } catch (err) {
    console.error("Model inference failed:", err);
    return {
      verdict: "ERROR",
      risk_score: 0,
      reasons: ["MODEL_INFERENCE_FAILED"],
    };
  }
}
