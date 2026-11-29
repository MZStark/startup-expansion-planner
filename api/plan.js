// Vercel serverless function: POST /api/plan  { company }
// Calls the Claude Messages API with the web search tool, using plain fetch
// (zero npm dependencies), then validates the JSON strategy it returns.

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SCHEMA = JSON.parse(fs.readFileSync(path.join(ROOT, "schema.json"), "utf8"));
const SYSTEM_PROMPT = fs.readFileSync(path.join(ROOT, "prompts", "system.md"), "utf8");
const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
const API_URL = "https://api.anthropic.com/v1/messages";
const MAX_CONTINUATIONS = 3;

// Light abuse protection for a public demo: per-IP limit and a small cache.
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = Number(process.env.RATE_LIMIT_PER_HOUR || 5);
const hits = new Map();
const cache = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

// Joins the text blocks of a Messages API response (web search adds tool blocks in between).
function extractText(content) {
  return (content || []).filter((b) => b.type === "text" && b.text).map((b) => b.text).join("\n");
}

// Accepts raw JSON or JSON wrapped in a Markdown fence, and checks the required keys.
function parsePlan(text) {
  const trimmed = String(text).trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("The model did not return a JSON strategy");
  const plan = JSON.parse(trimmed.slice(start, end + 1));
  for (const key of SCHEMA.required) {
    if (!(key in plan)) throw new Error(`The strategy is missing "${key}"`);
  }
  return plan;
}

async function callClaude(messages) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 8000,
      system: SYSTEM_PROMPT,
      tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 6 }],
      messages,
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const msg = (data.error && data.error.message) || `Claude API error ${response.status}`;
    throw Object.assign(new Error(msg), { status: 502 });
  }
  return data;
}

async function buildPlan(company) {
  const messages = [{
    role: "user",
    content: `Startup: ${company}\nSearch the web first, then return the expansion strategy as one JSON object matching this JSON schema:\n${JSON.stringify(SCHEMA)}`,
  }];
  let data = await callClaude(messages);
  // Server tools can pause a long turn: send the partial answer back to let Claude continue.
  for (let i = 0; data.stop_reason === "pause_turn" && i < MAX_CONTINUATIONS; i++) {
    messages.push({ role: "assistant", content: data.content });
    data = await callClaude(messages);
  }
  return parsePlan(extractText(data.content));
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Use POST" });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(503).json({ error: "Live generation is not configured on this deployment." });
  }
  // Fail closed: live generation always requires ACCESS_CODE to be set and matched.
  if (!process.env.ACCESS_CODE || req.headers["x-access-code"] !== process.env.ACCESS_CODE) {
    return res.status(401).json({ error: "Live generation needs an access code." });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const company = String(body.company || "").trim().slice(0, 80);
  if (company.length < 2) return res.status(400).json({ error: "Startup name is required." });

  const key = company.toLowerCase();
  if (cache.has(key)) return res.status(200).json({ plan: cache.get(key), cached: true });

  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (rateLimited(ip)) return res.status(429).json({ error: "Demo limit reached. Try again in an hour." });

  try {
    const plan = await buildPlan(company);
    cache.set(key, plan);
    return res.status(200).json({ plan });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || "Unexpected error" });
  }
};
