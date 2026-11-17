import test from "node:test";
import assert from "node:assert/strict";
import { drawTrend, trendSeries } from "../src/ui/chart.mjs";

class MockSVG {
  constructor(tag) {
    this.tagName = tag;
    this.attrs = new Map();
    this.children = [];
    this.textContent = "";
  }
  setAttribute(key, value) { this.attrs.set(key, String(value)); }
  getAttribute(key) { return this.attrs.get(key) ?? null; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = [...nodes]; }
}

test("empty forecast draws a clearly labelled unavailable state", () => {
  const previous = globalThis.document;
  globalThis.document = {createElementNS: (_ns, tag) => new MockSVG(tag)};
  try {
    const svg = new MockSVG("svg");
    const summary = new MockSVG("p");
    drawTrend(svg, summary, null);
    assert.equal(svg.children.length, 1);
    assert.match(svg.getAttribute("aria-label"), /unavailable/);
    assert.match(summary.textContent, /No validated hourly/);
  } finally {
    globalThis.document = previous;
  }
});

test("valid forecast draws data and a text-based alternative", () => {
  const previous = globalThis.document;
  globalThis.document = {createElementNS: (_ns, tag) => new MockSVG(tag)};
  try {
    const svg = new MockSVG("svg");
    const summary = new MockSVG("p");
    const now = Date.now();
    const hours = Array.from({length: 8}, (_, index) =>
      new Date(now + index * 60 * 60 * 1000).toISOString().slice(0, 16));
    const values = [75, 80, 81, 99, 104, 120, 113, 92];

    drawTrend(svg, summary, {hours, values});
    assert.match(svg.getAttribute("aria-label"), /model forecast/);
    assert.match(summary.textContent, /minimum US AQI 75/);
    assert.match(summary.textContent, /maximum 120/);
    const paths = svg.children.filter((node) => node.tagName === "path");
    assert.equal(paths.length, 2);
    assert.ok(svg.children.length > 7);
    assert.equal(svg.children.find((node) => node.tagName === "defs").children[0].tagName,"linearGradient");
  } finally {
    globalThis.document = previous;
  }
});

test("trendSeries ignores corrupt readings and caps series length", () => {
  const now = Date.now();
  const hours = Array.from({length: 45}, (_, index) =>
    new Date(now + index * 60 * 60 * 1000).toISOString().slice(0, 16));
  const values = Array.from({length: 45},(_,i) => i === 0 ? -1 : 75+i);
  const series = trendSeries({hours, values},now);
  assert.equal(series.length,24);
  assert.ok(series.every((point) => point.value >= 0 && point.value <= 500));
  assert.deepEqual(trendSeries({hours:[],values:[]},now),[]);
});
