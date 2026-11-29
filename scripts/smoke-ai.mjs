/** Production smoke test: requires actual generated text and provider metadata. */
import assert from "node:assert/strict";

const endpoint = "https://saanssetu.pages.dev/api/chat";
const start = performance.now();
const response = await fetch(endpoint, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    question: "For an AQI forecast of 160, suggest two actions for a family and explain why.",
    city: "Bengaluru",
    aqi: 160,
    profiles: { children: true },
  }),
  signal: AbortSignal.timeout(35000),
});
assert.equal(response.status, 200, "Live generative endpoint failed");
const data = await response.json();
assert.ok(["NVIDIA NIM", "Cloudflare Workers AI"].includes(data.source), "Unknown or non-generative provider");
assert.ok(typeof data.model === "string" && data.model.trim(), "Missing model");
assert.ok(typeof data.answer === "string" && data.answer.trim().length >= 20, "Missing generated answer");
console.log(JSON.stringify({ status: response.status, source: data.source, model: data.model, elapsedMs: Math.round(performance.now() - start), answer: data.answer }));
