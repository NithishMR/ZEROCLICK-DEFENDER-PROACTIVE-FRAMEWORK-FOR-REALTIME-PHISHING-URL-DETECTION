// build_ml_dataset.js
// Purpose:
// Convert FINAL YELLOW dataset → numerical ML feature vectors
// Input : data/processed/final_ml_yellow_dataset.csv
// Output: data/processed/final_ml_yellow_features.csv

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
import featureMapper from "./utils/ml-feature-mapper.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const INPUT_PATH = path.join(
  __dirname,
  "data/processed/final_ml_yellow_dataset.csv",
);

const OUTPUT_PATH = path.join(
  __dirname,
  "data/processed/final_ml_yellow_features.csv",
);

fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });

function buildMLDataset() {
  const out = fs.createWriteStream(OUTPUT_PATH);
  let headerWritten = false;

  let written = 0;
  let skipped = 0;
  let errors = 0;

  console.log("Building numerical ML dataset…");

  fs.createReadStream(INPUT_PATH)
    .pipe(csv())
    .on("data", (row) => {
      try {
        const url = (row.url || "").trim();
        const label = String(row.label).trim();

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

        const keywordInfo = analyzeKeywords(components);
        const typoInfo = detectTyposquatting(components);
        const homographInfo = detectHomograph(components.hostname);
        const structuralRaw = extractStructuralFeatures(normalized, components);

        const features = featureMapper({
          components,
          keywordInfo,
          typoInfo,
          homographInfo,
          structuralRaw,
        });

        if (!features) {
          skipped++;
          return;
        }

       
        if (!headerWritten) {
          out.write(["label", ...Object.keys(features)].join(",") + "\n");
          headerWritten = true;
        }

        out.write([label, ...Object.values(features)].join(",") + "\n");
        written++;
      } catch (err) {
        errors++;
      }
    })
    .on("end", () => {
      out.end();

      console.log("====================================");
      console.log("ML FEATURE BUILD COMPLETE");
      console.log("Rows written:", written);
      console.log("Rows skipped:", skipped);
      console.log("Errors:", errors);
      console.log("Saved to:", OUTPUT_PATH);
      console.log("====================================");
    })
    .on("error", (err) => {
      console.error("CSV read error:", err);
    });
}

buildMLDataset();
