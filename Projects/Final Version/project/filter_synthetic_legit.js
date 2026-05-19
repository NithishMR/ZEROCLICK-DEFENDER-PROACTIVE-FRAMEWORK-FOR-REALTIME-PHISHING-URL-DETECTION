// filter_synthetic_legit.js
// Purpose:
// Filter synthetic legitimate URLs
// Keep ONLY YELLOW verdicts
// Label remains 0 (benign)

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

const INPUT_PATH = path.join(__dirname, "data/raw/synthetic_legit_urls.csv");

const OUTPUT_PATH = path.join(
  __dirname,
  "data/processed/synthetic_legit_yellow.csv",
);

fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });


function run() {
  const out = fs.createWriteStream(OUTPUT_PATH);
  out.write("url,label\n"); 

  let kept = 0;
  let skipped = 0;
  let errors = 0;

  console.log("Filtering synthetic legitimate URLs (YELLOW only)…");

  fs.createReadStream(INPUT_PATH)
    .pipe(csv())
    .on("data", (row) => {
      try {
        const rawUrl = (row.url || "").trim();
        const label = String(row.label).trim();

        if (!rawUrl || label !== "0") {
          skipped++;
          return;
        }

        const normalized = normalizeURL(rawUrl);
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

        out.write(`"${normalized}",0\n`);
        kept++;
      } catch (err) {
        errors++;
      }
    })
    .on("end", () => {
      out.end();

      console.log("====================================");
      console.log("Synthetic legit filter complete");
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
