/**
 * Network boundary for untrusted environmental data.
 * Injectable fetch makes timeouts, API failures, and invalid payloads testable.
 * @module services/api
 */
import { validForecast, validatedCity } from "../../core.mjs";

export const AQI_API = "https://air-quality-api.open-meteo.com/v1/air-quality";
export const GEO_API = "https://geocoding-api.open-meteo.com/v1/search";

/** @param {number} value @param {number} lower @param {number} upper */
export function inRange(value, lower, upper) {
  return typeof value === "number" && Number.isFinite(value) && value >= lower && value <= upper;
}

/**
 * @param {{name:string,lat:number,lon:number}} city
 */
export function forecastURL(city) {
  if (!city || !inRange(city.lat, -90, 90) || !inRange(city.lon, -180, 180)) {
    throw new TypeError("Invalid city coordinates");
  }
  const url = new URL(AQI_API);
  url.searchParams.set("latitude", String(city.lat));
  url.searchParams.set("longitude", String(city.lon));
  url.searchParams.set("current", "us_aqi,pm2_5,pm10");
  url.searchParams.set("hourly", "us_aqi");
  url.searchParams.set("forecast_days", "2");
  url.searchParams.set("timezone", "UTC");
  return url;
}

/**
 * @param {URL} url
 * @param {{signal?:AbortSignal, fetchImpl?:typeof fetch}} [options]
 */
async function requestJSON(url, { signal, fetchImpl = fetch } = {}) {
  const response = await fetchImpl(url.toString(), {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error("Environmental data service unavailable");
  const type = response.headers?.get?.("content-type");
  if (type && !/application\/json/i.test(type)) {
    throw new Error("Unexpected environmental data format");
  }
  return response.json();
}

/**
 * Returns null for invalid or stale data. Never invents sensor readings.
 * @param {{name:string,lat:number,lon:number}} city
 * @param {{signal?:AbortSignal, fetchImpl?:typeof fetch}} [options]
 */
export async function fetchCityForecast(city, options = {}) {
  const payload = await requestJSON(forecastURL(city), options);
  const data = validForecast(payload);
  if (!data) throw new Error("Forecast unavailable or invalid");
  return data;
}

/**
 * @param {string} input
 * @param {{signal?:AbortSignal, fetchImpl?:typeof fetch}} [options]
 */
export async function searchCities(input, options = {}) {
  const query = [...input.trim()].filter((char) => char.codePointAt(0) >= 32 && char !== "<" && char !== ">").join("");
  if (query.length < 3 || query.length > 80) {
    throw new RangeError("Search text must be 3–80 characters");
  }
  const url = new URL(GEO_API);
  url.searchParams.set("name", query);
  url.searchParams.set("count", "5");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");
  const data = await requestJSON(url, options);
  return Array.isArray(data?.results)
    ? data.results.map(validatedCity).filter(Boolean)
    : [];
}
