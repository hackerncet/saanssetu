/**
 * Accessible forecast chart. Pure series calculation is tested separately.
 * @module ui/chart
 */
import { safeAQI } from "../../core.mjs";

/** @param {{hours:string[],values:unknown[]}|null} forecast @param {number} [now] */
export function trendSeries(forecast, now = Date.now()) {
  if (!forecast || !Array.isArray(forecast.hours) || !Array.isArray(forecast.values)) {
    return [];
  }
  const series = [];
  const minTime = now - 60 * 60 * 1000;
  for (let i = 0; i < Math.min(forecast.hours.length, forecast.values.length); i++) {
    const rawTime = forecast.hours[i];
    const stamp = typeof rawTime === "string" ? Date.parse(rawTime + (rawTime.endsWith("Z") ? "" : "Z")) : NaN;
    const aqi = safeAQI(forecast.values[i]);
    if (Number.isFinite(stamp) && stamp >= minTime && aqi !== null) {
      series.push({ t: stamp, value: aqi });
    }
    if (series.length >= 24) break;
  }
  return series;
}

const NS = "http://www.w3.org/2000/svg";
/** @param {string} name @param {Record<string,string|number>} [attributes] */
function svgElement(name, attributes = {}) {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

/**
 * SVG text alternatives remain available even when the graph cannot render.
 * @param {SVGSVGElement} chart
 * @param {HTMLElement} description
 * @param {{hours:string[],values:unknown[]}|null} forecast
 */
export function drawTrend(chart, description, forecast) {
  const entries = trendSeries(forecast);
  chart.replaceChildren();
  if (entries.length < 2) {
    const label = svgElement("text", { x: 20, y: 110 });
    label.textContent = "Trend data temporarily unavailable";
    chart.append(label);
    chart.setAttribute("aria-label", "Hourly AQI trend unavailable");
    description.textContent = "No validated hourly air-quality forecast is currently available.";
    return;
  }

  const values = entries.map((entry) => entry.value);
  const min = Math.max(0, Math.floor(Math.min(...values) / 25) * 25 - 10);
  const max = Math.max(min + 50, Math.ceil(Math.max(...values) / 25) * 25 + 10);
  const x = (i) => 38 + (i * 592) / (entries.length - 1);
  const y = (aqi) => 183 - ((aqi - min) / (max - min)) * 146;

  for (let i = 0; i < 4; i++) {
    const yy = 38 + i * 48.33;
    chart.append(svgElement("line", { x1: 38, x2: 635, y1: yy, y2: yy, class: "gridline" }));
    const tick = svgElement("text", { x: 2, y: yy + 4 });
    tick.textContent = String(Math.round(max - ((max - min) * (yy - 38)) / 145));
    chart.append(tick);
  }

  const path = entries.map((entry, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(entry.value).toFixed(1)}`).join(" ");
  const defs = svgElement("defs");
  const gradient = svgElement("linearGradient", { id: "area", x1: 0, y1: 0, x2: 0, y2: 1 });
  for (const [offset, opacity] of [["0%", "0.28"], ["100%", "0"]]) {
    gradient.append(svgElement("stop", { offset, "stop-color": "#8ff6bd", "stop-opacity": opacity }));
  }
  defs.append(gradient);
  chart.append(
    defs,
    svgElement("path", { d: `${path} L ${x(entries.length - 1)} 190 L 38 190 Z`, class: "area" }),
    svgElement("path", { d: path, class: "line" }),
  );

  for (const index of [0, Math.floor((entries.length - 1) / 2), entries.length - 1]) {
    const tick = svgElement("text", {
      x: x(index),
      y: 209,
      "text-anchor": index === 0 ? "start" : index === entries.length - 1 ? "end" : "middle",
    });
    tick.textContent = new Date(entries[index].t).toLocaleTimeString("en-IN", {
      hour: "numeric",
      timeZone: "UTC",
    });
    chart.append(tick);
  }

  const summary = `Next ${entries.length} forecast hours: minimum US AQI ${Math.min(...values)}, maximum ${Math.max(...values)}. This is a model forecast, not a direct sensor reading.`;
  chart.setAttribute("aria-label", summary);
  description.textContent = summary;
}
