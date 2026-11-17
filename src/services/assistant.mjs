/**
 * Assistant transport and deterministic safety fallback.
 * Network failures are distinguished from valid generated answers.
 * @module services/assistant
 */
import { guidance } from "../../core.mjs";

export const CHAT_PATH = "/api/chat";

/**
 * @param {string} question
 * @param {{city:string,aqi:number|null,profiles:Record<string,boolean>}} context
 * @param {{fetchImpl?:typeof fetch,signal?:AbortSignal}} [options]
 */
export async function askAssistantDetails(question, context, { fetchImpl = fetch, signal } = {}) {
  const cleanQuestion = question.trim();
  if (cleanQuestion.length < 2 || cleanQuestion.length > 500) {
    throw new RangeError("Question length must be between 2 and 500 characters");
  }
  const response = await fetchImpl(CHAT_PATH, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question: cleanQuestion,
      city: context.city,
      aqi: context.aqi,
      profiles: context.profiles,
    }),
    signal,
  });
  if (!response.ok) throw new Error("Assistant unavailable");
  const data = await response.json();
  if (!data || typeof data.answer !== "string" || !data.answer.trim()) {
    throw new Error("Invalid assistant response");
  }
  const source = ["NVIDIA NIM", "Cloudflare Workers AI"].includes(data.source)
    ? data.source
    : "Generative AI";
  const model = typeof data.model === "string"
    ? data.model.slice(0, 90)
    : "unknown";
  return { answer: data.answer.slice(0, 2200), source, model };
}

/**
 * Backwards-compatible text-only interface for existing callers and tests.
 * @param {string} question
 * @param {{city:string,aqi:number|null,profiles:Record<string,boolean>}} context
 * @param {{fetchImpl?:typeof fetch,signal?:AbortSignal}} [options]
 */
export async function askAssistant(question, context, options = {}) {
  return (await askAssistantDetails(question, context, options)).answer;
}

/**
 * Guaranteed deterministic answer when GenAI is unavailable.
 * @param {string} question
 * @param {number|null} aqi
 * @param {{children:boolean,elderly:boolean,sensitive:boolean,commute:string}} profile
 */
export function fallbackAnswer(question, aqi, profile) {
  const advice = guidance(aqi, profile);
  const query = question.toLowerCase();
  const suffix = " Rule-based guidance: AI service currently unavailable.";

  if (/indoor|home|window|filter|purifier|cooking|room/.test(query)) {
    return advice.indoor + " Avoid ozone generators; plants do not replace proper filtration." + suffix;
  }
  if (/child|school|elder|parent|asthma|family|breath/.test(query)) {
    return advice.routine + " Severe breathing problems require urgent medical attention." + suffix;
  }
  if (/bus|drive|car|commute|walk|cycle|transport|travel/.test(query)) {
    return advice.travel + " Check official air-quality alerts before outdoor active travel." + suffix;
  }
  return advice.outdoor + " " + advice.indoor + suffix;
}
