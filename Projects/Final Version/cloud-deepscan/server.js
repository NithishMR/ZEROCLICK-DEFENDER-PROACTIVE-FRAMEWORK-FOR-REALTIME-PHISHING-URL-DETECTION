const express = require("express");
const NodeCache = require("node-cache");
const awsServerlessExpress = require("aws-serverless-express");

const { computeMetaScore } = require("./metadata");
const { computeFinalScore } = require("./ensemble");

const cache = new NodeCache({ stdTTL: 1800 });
const app = express();

app.use(express.json());

const cors = require("cors");
app.use(cors());

app.use((req, res, next) => {
  if (typeof req.body === "string") {
    try {
      req.body = JSON.parse(req.body);
    } catch (e) {
      console.error("Body parse error:", e);
    }
  }
  next();
});

app.get("/", (req, res) => {
  res.send("Cloud Deep Scan Running");
});

app.post("/deep-scan", async (req, res) => {
  console.log("Incoming body:", req.body);

  try {
    const { url, edgeProbability } = req.body;

    if (!url || edgeProbability === undefined) {
      return res.status(400).json({ error: "Missing fields" });
    }

    const domain = new URL(url).hostname;

    if (cache.has(domain)) {
      return res.json(cache.get(domain));
    }

    let metaScore = 0;
    try {
      metaScore = await computeMetaScore(url);
    } catch (err) {
      console.error(err);
      metaScore = 0.5;
    }

    const result = computeFinalScore(edgeProbability, metaScore);

    const response = {
      metaScore,
      finalProbability: result.prob,
      label: result.label
    };

    cache.set(domain, response);
    res.json(response);

  } catch (err) {
    console.error("Main error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

const server = awsServerlessExpress.createServer(app);

exports.handler = (event, context) => {
  return awsServerlessExpress.proxy(server, event, context);
};