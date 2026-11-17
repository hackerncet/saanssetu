/**
 * Pure domain functions for air-quality interpretation, household advice,
 * and illustrative travel emissions.
 *
 * Forecasts are estimates, not certified monitoring-station measurements.
 * Emission factors are illustrative vehicle/tailpipe assumptions.
 *
 * @module core
 */

/** @typedef {{name:string,country:string,lat:number,lon:number}} City */
/** @typedef {{label:string,level:string,description:string}} AQICategory */
/** @typedef {{children?:boolean,elderly?:boolean,sensitive?:boolean,commute?:string}} HouseholdProfile */

export const CITIES = Object.freeze([
  { name: "Delhi", country: "India", lat: 28.6139, lon: 77.2090 },
  { name: "Bengaluru", country: "India", lat: 12.9716, lon: 77.5946 },
  { name: "Hyderabad", country: "India", lat: 17.3850, lon: 78.4867 },
  { name: "Mumbai", country: "India", lat: 19.0760, lon: 72.8777 },
  { name: "Kolkata", country: "India", lat: 22.5726, lon: 88.3639 },
  { name: "Chennai", country: "India", lat: 13.0827, lon: 80.2707 },
  { name: "Pune", country: "India", lat: 18.5204, lon: 73.8567 },
  { name: "Chandigarh", country: "India", lat: 30.7333, lon: 76.7794 },
]);

export const CO2_FACTORS = Object.freeze({
  carPerVehicleKm: 0.19,
  busPerPassengerKm: 0.07,
  walkingAndCyclingTailpipe: 0,
});

/** @param {unknown} value @returns {value is number} */
export function finite(value) {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Strict US AQI normalization. Out-of-range values are rejected, not silently
 * clamped into valid categories.
 *
 * @param {unknown} value
 * @returns {number|null}
 */
export function safeAQI(value) {
  return finite(value) && value >= 0 && value <= 500
    ? Math.round(value)
    : null;
}

/** @param {unknown} aqi @returns {AQICategory} */
export function category(aqi) {
  const value = safeAQI(aqi);
  if (value === null) {
    return { label: "Unavailable", level: "unknown", description: "No validated forecast is available." };
  }
  if (value <= 50) {
    return { label: "Good", level: "good", description: "Air quality is generally satisfactory." };
  }
  if (value <= 100) {
    return {
      label: "Moderate",
      level: "moderate",
      description: "Unusually sensitive people may prefer reduced prolonged outdoor exertion.",
    };
  }
  if (value <= 150) {
    return {
      label: "Unhealthy for sensitive groups",
      level: "sensitive",
      description: "Children, older adults and people with heart or lung conditions should reduce prolonged outdoor exertion.",
    };
  }
  if (value <= 200) {
    return {
      label: "Unhealthy",
      level: "unhealthy",
      description: "Everyone should limit prolonged outdoor exertion; sensitive groups should avoid it.",
    };
  }
  if (value <= 300) {
    return {
      label: "Very unhealthy",
      level: "very",
      description: "Avoid prolonged outdoor activities and follow local health alerts.",
    };
  }
  return {
    label: "Hazardous",
    level: "hazardous",
    description: "Avoid outdoor exertion; follow local emergency guidance.",
  };
}

/** @param {number} value @param {number} digits */
function rounded(value, digits = 2) {
  return Number(value.toFixed(digits));
}

/**
 * Illustrative, transparent tailpipe CO₂ comparison for one trip.
 * Car is total vehicle emissions; bus is aggregated for the passengers.
 * Walking/cycling avoids tailpipe CO₂ but not full lifecycle emissions.
 *
 * @param {unknown} km
 * @param {unknown} [passengers]
 */
export function comparison(km, passengers = 1) {
  const rawDistance = Number(km);
  const rawPassengers = Number(passengers);
  const distance = Number.isFinite(rawDistance)
    ? Math.max(0, Math.min(200, rawDistance))
    : 0;
  const count = Number.isFinite(rawPassengers)
    ? Math.max(1, Math.min(8, Math.round(rawPassengers)))
    : 1;

  const car = distance * CO2_FACTORS.carPerVehicleKm;
  const bus = distance * count * CO2_FACTORS.busPerPassengerKm;
  return {
    distance,
    passengers: count,
    carKg: rounded(car),
    busKg: rounded(bus),
    walkKg: CO2_FACTORS.walkingAndCyclingTailpipe,
    busSavedKg: rounded(Math.max(0, car - bus)),
    walkSavedKg: rounded(car),
  };
}

/**
 * Rule-based advice when valid AQI data exists or is unavailable.
 * It is not an individual medical assessment.
 *
 * @param {unknown} aqi
 * @param {HouseholdProfile} [household]
 */
export function guidance(
  aqi,
  { children = false, elderly = false, sensitive = false, commute = "public" } = {},
) {
  const value = safeAQI(aqi);
  const risk = value === null
    ? -1
    : value <= 50 ? 0 : value <= 100 ? 1 : value <= 150 ? 2 : value <= 200 ? 3 : 4;
  const vulnerable = Boolean(children || elderly || sensitive);

  const outdoor = risk === -1
    ? "Forecast unavailable. Check your local official air-quality alert before planning extended outdoor activity."
    : risk >= 4
      ? "Choose indoor activities today and monitor official advisories."
      : risk >= 3
        ? "Avoid strenuous outdoor exercise; move errands indoors where possible."
        : risk >= 2
          ? "Shorten time outside and avoid heavy exercise during polluted hours."
          : risk === 1
            ? "Keep longer outdoor activity flexible; sensitive family members may need breaks."
            : "Outdoor activity is generally suitable; stay alert for changing conditions.";

  const indoor = risk === -1
    ? "Avoid smoking, incense and burning indoors; use suitable filtration if available, and check outdoor conditions before ventilating."
    : risk >= 2
      ? "Close windows during pollution peaks; use a properly sized HEPA air cleaner if available, and ventilate when outdoor air improves."
      : "Ventilate when outdoor conditions are favorable; avoid smoking, incense and unnecessary indoor burning.";

  const routine = vulnerable && risk === -1
    ? "Check official local alerts before planning activities for children, older adults and people with respiratory conditions."
    : vulnerable && risk >= 2
      ? "Give children, older adults and people with breathing conditions priority for lower-exposure travel, indoor activities and prescribed care."
      : "Plan errands together and avoid unnecessary idling or extra trips.";

  const travel = commute === "car"
    ? "Combine trips, avoid engine idling and consider public transit when feasible."
    : commute === "walk" && risk >= 2
      ? "Avoid prolonged walking or cycling during high-pollution conditions; consider a lower-exposure transport option."
      : "Use public transport, shared rides or walking/cycling when outdoor conditions make it sensible.";

  return { outdoor, indoor, routine, travel, risk, vulnerable };
}

/**
 * Trust boundary: validate external forecast before it reaches the UI.
 *
 * @param {unknown} payload
 * @returns {{aqi:number,pm25:number|null,pm10:number|null,time:string|null,hours:string[],values:unknown[]}|null}
 */
export function validForecast(payload) {
  if (!payload || typeof payload !== "object") return null;
  const current = payload.current;
  if (!current || typeof current !== "object") return null;
  const aqi = safeAQI(current.us_aqi);
  if (aqi === null) return null;

  if (typeof current.time === "string") {
    const rawTime = current.time.endsWith("Z") ? current.time : current.time + "Z";
    const observedAt = Date.parse(rawTime);
    if (!Number.isFinite(observedAt) || Math.abs(Date.now() - observedAt) > 18 * 60 * 60 * 1000) {
      return null;
    }
  }

  return {
    aqi,
    pm25: finite(current.pm2_5) && current.pm2_5 >= 0 ? current.pm2_5 : null,
    pm10: finite(current.pm10) && current.pm10 >= 0 ? current.pm10 : null,
    time: typeof current.time === "string" ? current.time : null,
    hours: Array.isArray(payload.hourly?.time) ? payload.hourly.time : [],
    values: Array.isArray(payload.hourly?.us_aqi) ? payload.hourly.us_aqi : [],
  };
}

/**
 * Validate untrusted geocoding results before exposing them to the UI.
 * @param {unknown} result
 * @returns {City|null}
 */
export function validatedCity(result) {
  if (!result || typeof result !== "object" ||
      typeof result.name !== "string" ||
      result.name.trim().length < 2 ||
      result.name.length > 80 ||
      !finite(result.latitude) ||
      !finite(result.longitude) ||
      Math.abs(result.latitude) > 90 ||
      Math.abs(result.longitude) > 180) {
    return null;
  }

  const clean = (value) => typeof value === "string"
    ? [...value].filter((char) => char.codePointAt(0) >= 32 && char !== "<" && char !== ">").join("").slice(0, 80).trim()
    : "";
  return {
    name: clean(result.name),
    country: clean(result.country) || "Unknown",
    lat: result.latitude,
    lon: result.longitude,
  };
}
