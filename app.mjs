/**
 * SaansSetu application coordinator.
 *
 * Data fetching, domain rules, visualization, and chat transport live in
 * independent modules. This file is responsible only for UI state and events.
 * No API keys, medical records, tracking, or precise geolocation are stored.
 * @module app
 */
import { CITIES, category, comparison, guidance } from "./core.mjs";
import { fetchCityForecast, searchCities } from "./src/services/api.mjs";
import { askAssistantDetails, fallbackAnswer } from "./src/services/assistant.mjs";
import { drawTrend } from "./src/ui/chart.mjs";

const get = (id) => document.getElementById(id);
const text = (id, value) => { get(id).textContent = String(value); };
const number = (value, places = 1) =>
  typeof value === "number" && Number.isFinite(value) ? value.toFixed(places) : "—";

const locations = [...CITIES];
const state = {
  city: CITIES[0],
  forecast: null,
  profiles: { children: false, elderly: false, sensitive: false },
  commute: "public",
};

let forecastRequest = null;
let latestForecast = 0;
// Server attempts: NVIDIA (15s) + Workers AI (12s) + network margin.
const CHAT_TIMEOUT_MS = 32000;

function metric(id, value, units) {
  const element = get(id);
  element.textContent = String(value);
  if (!units) return;
  element.append(document.createTextNode(" "));
  const unit = document.createElement("small");
  unit.textContent = units;
  element.append(unit);
}

function renderGuidance() {
  const advice = guidance(state.forecast?.aqi ?? null, {
    ...state.profiles,
    commute: state.commute,
  });
  text("advice-outdoor", advice.outdoor);
  text("advice-indoor", advice.indoor);
  text("advice-family", advice.routine);
  text("advice-travel", advice.travel);
}

function renderImpact() {
  const totals = comparison(Number(get("distance").value), Number(get("passengers").value));
  text("km-value", `${totals.distance} km`);
  get("distance").setAttribute("aria-valuetext", `${totals.distance} kilometers per day`);
  text("saved", `${number(totals.walkSavedKg, 2)} kg CO₂`);
  text("car-emissions", `${number(totals.carKg, 2)} kg`);
  text("bus-emissions", `${number(totals.busKg, 2)} kg`);
  get("bus-bar").style.width = `${
    totals.carKg ? Math.min(100, (totals.busKg / totals.carKg) * 100) : 0
  }%`;
}

function renderForecast() {
  const data = state.forecast;
  const rating = category(data?.aqi ?? null);
  metric("aqi", data?.aqi ?? "—", "US AQI");
  metric("pm25", number(data?.pm25), "µg/m³");
  metric("pm10", number(data?.pm10), "µg/m³");
  text("aqi-label", rating.label);
  text("risk-title", rating.label);
  text("risk-description", rating.description);
  text("risk-value", data?.aqi ?? "—");

  if (data) {
    const index = data.aqi;
    text("outlook", index >= 151
      ? "Limit outdoor time"
      : index >= 101
        ? "Take precautions"
        : index >= 51 ? "Stay aware" : "Breathe easier");
    text("outlook-detail", `Based on ${state.city.name} forecast`);
    get("risk-ring").style.setProperty(
      "--progress",
      `${Math.max(3, 100 - Math.min(100, index / 3))}%`,
    );
    text(
      "data-note",
      `Model forecast from Open-Meteo/CAMS for ${state.city.name} · ${
        data.time ? data.time.replace("T", " ") + " UTC" : "current period"
      } · Not a regulatory sensor reading.`,
    );
  } else {
    text("outlook", "Unavailable");
    text("outlook-detail", "No validated city data");
    get("risk-ring").style.setProperty("--progress", "0%");
  }
  drawTrend(get("trend"), get("trend-summary"), data);
  renderGuidance();
}

function selectCity(city) {
  if (city !== state.city) {
    state.city = city;
    state.forecast = null;
    renderForecast();
  }
  return refreshForecast();
}

async function refreshForecast() {
  const token = ++latestForecast;
  forecastRequest?.abort();
  const controller = new AbortController();
  forecastRequest = controller;
  get("refresh").disabled = true;
  get("air-quality").setAttribute("aria-busy", "true");
  text("data-status", "● Fetching forecast");
  text("data-note", "Retrieving a model-based forecast from Open-Meteo/CAMS…");

  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const forecast = await fetchCityForecast(state.city, { signal: controller.signal });
    if (token !== latestForecast) return;
    state.forecast = forecast;
    renderForecast();
    text("data-status", "● Forecast loaded");
  } catch (error) {
    if (token !== latestForecast) return;
    state.forecast = null;
    renderForecast();
    text("data-status", "● Forecast unavailable");
    const timedOut = error?.name === "AbortError";
    text(
      "data-note",
      `Forecast unavailable (${timedOut ? "request timed out" : "network or data error"}). No pollution readings have been invented. Check official local alerts.`,
    );
  } finally {
    clearTimeout(timer);
    if (token === latestForecast) {
      get("refresh").disabled = false;
      get("air-quality").setAttribute("aria-busy", "false");
      forecastRequest = null;
    }
  }
}

function appendChat(textContent, own = false) {
  const entry = document.createElement("div");
  entry.className = own ? "bubble mine" : "bubble";
  entry.textContent = textContent;
  const log = get("chat-log");
  log.append(entry);
  log.scrollTop = log.scrollHeight;
  return entry;
}

async function sendQuestion(event) {
  event.preventDefault();
  const field = get("question");
  const question = field.value.trim();
  if (!question || get("ask-button").disabled) return;

  field.value = "";
  appendChat(question, true);
  get("ask-button").disabled = true;
  const reply = appendChat("Preparing guidance…");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHAT_TIMEOUT_MS);
  // Snapshot the same city, forecast and preferences for AI and fallback.
  const context = {
    city: state.city.name,
    aqi: state.forecast?.aqi ?? null,
    profiles: { ...state.profiles },
  };
  const profile = { ...context.profiles, commute: state.commute };
  get("chat-log").setAttribute("aria-busy", "true");

  try {
    const result = await askAssistantDetails(
      question,
      context,
      { signal: controller.signal },
    );
    reply.textContent = result.answer;
    text("ai-mode", result.source === "NVIDIA NIM"
      ? "NVIDIA Nemotron"
      : result.source === "Cloudflare Workers AI" ? "Cloudflare AI" : "Generative AI");
    text("chat-note", "AI responses may be incorrect. Cross-check official public-health guidance.");
  } catch {
    reply.textContent = fallbackAnswer(question, context.aqi, profile);
    text("ai-mode", "Guidance mode");
    text("chat-note", "AI unavailable. Clearly labelled, rule-based safety guidance is shown.");
  } finally {
    clearTimeout(timer);
    get("chat-log").setAttribute("aria-busy", "false");
    get("ask-button").disabled = false;
    field.focus();
  }
}

function registerCity(city) {
  let index = locations.findIndex(
    (known) => known.name === city.name &&
      known.country === city.country &&
      Math.abs(known.lat - city.lat) < 0.1,
  );
  if (index >= 0) return index;

  index = locations.push(city) - 1;
  const option = document.createElement("option");
  option.value = String(index);
  option.textContent = `${city.name}, ${city.country}`;
  get("city").append(option);
  return index;
}

async function selectSearchedCity(event) {
  event.preventDefault();
  const query = get("city-query").value.trim();
  const button = get("city-search-button");
  const status = get("city-search-status");
  if (query.length < 3 || query.length > 80) {
    status.textContent = "Enter a city name containing 3–80 characters.";
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  button.disabled = true;
  status.textContent = "Searching cities…";
  try {
    const candidates = await searchCities(query, { signal: controller.signal });
    if (candidates.length === 0) {
      status.textContent = "No matching city found. Try a nearby larger city.";
      return;
    }
    const city = candidates[0];
    const index = registerCity(city);
    get("city").value = String(index);
    status.textContent = `Showing ${city.name}, ${city.country}. Select a different location if needed.`;
    await selectCity(locations[index]);
  } catch {
    status.textContent = "City search unavailable. Use the city list or try again.";
  } finally {
    clearTimeout(timer);
    button.disabled = false;
  }
}

function installNavigation() {
  if (!("IntersectionObserver" in window)) return;
  const links = [...document.querySelectorAll(".nav a")];
  const observer = new IntersectionObserver(
    (records) => {
      const visible = records
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      for (const link of links) {
        const current = link.getAttribute("href") === `#${visible.target.id}`;
        link.classList.toggle("active", current);
        if (current) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
    },
    { rootMargin: "-20% 0px -60% 0px" },
  );
  for (const section of document.querySelectorAll("main section[id]")) observer.observe(section);
}

function initialize() {
  // Populate built-in cities before adding results from a geocoding search.
  for (let i = 0; i < locations.length; i++) {
    const city = locations[i];
    const option = document.createElement("option");
    option.value = String(i);
    option.textContent = `${city.name}, ${city.country}`;
    get("city").append(option);
  }

  get("city").addEventListener("change", (event) => {
    void selectCity(locations[Number(event.target.value)] ?? CITIES[0]);
  });
  get("city-search-form").addEventListener("submit", selectSearchedCity);
  get("refresh").addEventListener("click", () => void refreshForecast());
  get("distance").addEventListener("input", renderImpact);
  get("passengers").addEventListener("change", renderImpact);
  get("commute").addEventListener("change", (event) => {
    state.commute = event.target.value;
    renderGuidance();
  });
  get("profiles").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-profile]");
    if (!button) return;
    const key = button.dataset.profile;
    if (!Object.hasOwn(state.profiles, key)) return;
    state.profiles[key] = !state.profiles[key];
    button.setAttribute("aria-pressed", String(state.profiles[key]));
    renderGuidance();
  });
  get("chat-form").addEventListener("submit", sendQuestion);
  text("year", new Date().getFullYear());
  renderGuidance();
  renderImpact();
  installNavigation();
  void refreshForecast();
}

initialize();
