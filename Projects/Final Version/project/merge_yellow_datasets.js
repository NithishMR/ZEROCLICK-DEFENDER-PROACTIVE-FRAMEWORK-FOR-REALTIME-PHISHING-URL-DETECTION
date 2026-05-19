// merge_yellow_datasets.js
// Purpose:
// Merge all YELLOW-only datasets into one final ML dataset
// Adds source column
// Deduplicates by URL

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import csv from "csv-parser";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATASETS = [
  {
    path: path.join(
      __dirname,
      "data/processed/kaggle_balanced_dataset_yellow.csv",
    ),
    source: "kaggle",
  },
  {
    path: path.join(__dirname, "data/processed/urlhaus_yellow_v1.csv"),
    source: "urlhaus",
  },
  {
    path: path.join(__dirname, "data/processed/synthetic_legit_yellow.csv"),
    source: "synthetic_legit",
  },
];

const OUTPUT_PATH = path.join(
  __dirname,
  "data/processed/final_ml_yellow_dataset.csv",
);

fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });


async function merge() {
  const out = fs.createWriteStream(OUTPUT_PATH);
  out.write("url,label,source\n");

  const seenUrls = new Set();

  let total = 0;
  let duplicates = 0;
  let skipped = 0;

  console.log("Merging YELLOW datasets…");

  for (const dataset of DATASETS) {
    console.log(`→ Processing ${dataset.source}`);

    await new Promise((resolve, reject) => {
      fs.createReadStream(dataset.path)
        .pipe(csv())
        .on("data", (row) => {
          try {
            const url = (row.url || "").trim();
            const label = String(row.label).trim();

            if (!url || (label !== "0" && label !== "1")) {
              skipped++;
              return;
            }

            if (seenUrls.has(url)) {
              duplicates++;
              return;
            }

            seenUrls.add(url);
            out.write(`"${url}",${label},${dataset.source}\n`);
            total++;
          } catch {
            skipped++;
          }
        })
        .on("end", resolve)
        .on("error", reject);
    });
  }

  out.end();

  console.log("====================================");
  console.log("MERGE COMPLETE");
  console.log("Total rows:", total);
  console.log("Duplicates removed:", duplicates);
  console.log("Skipped invalid rows:", skipped);
  console.log("Saved to:", OUTPUT_PATH);
  console.log("====================================");
}

merge();
