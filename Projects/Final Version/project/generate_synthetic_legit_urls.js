// generate_synthetic_legit_urls.js
// Purpose:
// Generate synthetic LEGITIMATE brand URLs
// These are benign but phishing-looking (YELLOW)
// Output is raw URLs → must go through JS pipeline later

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";


const BRAND_PATTERNS = {
  "google.com": {
    subdomains: ["accounts", "myaccount", "support"],
    paths: ["/login", "/signin", "/security", "/account"],
  },
  "facebook.com": {
    subdomains: ["www"],
    paths: ["/login", "/security", "/recover"],
  },
  "amazon.com": {
    subdomains: ["www"],
    paths: ["/ap/signin", "/ap/account"],
  },
  "microsoft.com": {
    subdomains: ["login", "account", "support"],
    paths: ["/", "/security"],
  },
  "apple.com": {
    subdomains: ["appleid"],
    paths: ["/signin", "/account"],
  },
  "paypal.com": {
    subdomains: ["www", "secure"],
    paths: ["/signin", "/myaccount", "/webapps/mpp/account"],
  },
  "github.com": {
    subdomains: ["github.com"],
    paths: ["/login", "/session"],
  },
  "linkedin.com": {
    subdomains: ["www"],
    paths: ["/login", "/checkpoint/lg/login"],
  },
  "twitter.com": {
    subdomains: ["twitter.com"],
    paths: ["/login", "/account/access"],
  },
  "netflix.com": {
    subdomains: ["www"],
    paths: ["/login", "/YourAccount"],
  },
  "reddit.com": {
    subdomains: ["www"],
    paths: ["/login", "/settings"],
  },
  "yahoo.com": {
    subdomains: ["login"],
    paths: ["/", "/account"],
  },
  "instagram.com": {
    subdomains: ["www"],
    paths: ["/accounts/login"],
  },
  "dropbox.com": {
    subdomains: ["www"],
    paths: ["/login", "/account"],
  },
  "adobe.com": {
    subdomains: ["account"],
    paths: ["/signin", "/security"],
  },
};


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUTPUT_PATH = path.join(__dirname, "data/raw/synthetic_legit_urls.csv");

fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });

function generate() {
  const out = fs.createWriteStream(OUTPUT_PATH);
  out.write("url,label\n"); 

  let count = 0;

  for (const [domain, cfg] of Object.entries(BRAND_PATTERNS)) {
    for (const sub of cfg.subdomains) {
      for (const pathPart of cfg.paths) {
        let url;

        if (sub === domain) {
          url = `https://${domain}${pathPart}`;
        } else {
          url = `https://${sub}.${domain}${pathPart}`;
        }

        out.write(`"${url}",0\n`);
        count++;
      }
    }
  }

  out.end();
  console.log("====================================");
  console.log("Synthetic legit URL generation done");
  console.log("Total URLs:", count);
  console.log("Saved to:", OUTPUT_PATH);
  console.log("====================================");
}

generate();
