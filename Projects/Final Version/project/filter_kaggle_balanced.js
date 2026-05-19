// filter_kaggle_balanced.js
// Purpose:
// Filter Kaggle balanced dataset
// Keep ONLY URLs that trigger YELLOW verdict
// Preserve label (0 = benign, 1 = malicious)

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import csv from "csv-parser";


import { normalizeURL } from "./utils/normalize-url.js";
import { extractComponents } from "./utils/extract-components.js";
import { analyzeKeywords } from "./utils/analyze-keywords.js";
import { detectTyposquatting } from "./utils/detect-typosquatting.js";
import { detectHomograph } from "./utils/detect-homograph.js";
import { extractStructuralFeatures } from "./utils/extract-structural-features.js";
import { computeRiskScore } from "./utils/score.js";


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const INPUT_PATH = path.join(__dirname, "data/raw/balanced_urls.csv");
const OUTPUT_PATH = path.join(
  __dirname,
  "data/processed/kaggle_balanced_dataset_yellow.csv",
);

fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });


async function run() {
  const out = fs.createWriteStream(OUTPUT_PATH);
  out.write("url,label\n");

  let kept = 0;
  let skipped = 0;
  let errors = 0;

  console.log("Processing Kaggle balanced dataset…");

  fs.createReadStream(INPUT_PATH)
    .pipe(csv())
    .on("data", (row) => {
      try {
        const url = (row.url || "").trim();
        const label = String(row.result).trim(); 

        if (!url || (label !== "0" && label !== "1")) {
          skipped++;
          return;
        }

        const normalized = normalizeURL(url);
        const components = extractComponents(normalized);

        if (!components) {
          skipped++;
          return;
        }

        const homographInfo = detectHomograph(components.hostname);
        const keywordInfo = analyzeKeywords(components);
        const typoInfo = detectTyposquatting(components);
        const structuralRaw = extractStructuralFeatures(normalized, components);

        const risk = computeRiskScore({
          keywordInfo,
          typoInfo,
          homographInfo,
          structuralRaw,
          components,
        });

        if (risk.verdict !== "yellow") {
          skipped++;
          return;
        }

        out.write(`"${url}",${label}\n`);
        kept++;
      } catch (err) {
        errors++;
      }
    })
    .on("end", () => {
      out.end();

      console.log("====================================");
      console.log("KAGGLE FILTER COMPLETE");
      console.log("Kept (YELLOW):", kept);
      console.log("Skipped:", skipped);
      console.log("Errors:", errors);
      console.log("Saved to:", OUTPUT_PATH);
      console.log("====================================");
    })
    .on("error", (err) => {
      console.error("CSV read error:", err);
    });
}

run();
