import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import worker from "../dist/_worker.js";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");

test("page offers semantic landmarks and skip navigation", () => {
  assert.match(html,/<html lang="en">/);
  assert.match(html,/<a class="skip" href="#main">/);
  assert.match(html,/<main id="main"/);
  assert.match(html,/<nav class="nav" aria-label="Sections">/);
  assert.match(html,/<section id="air-quality" aria-labelledby="air-heading">/);
});

test("input groups and live assistant log expose accessible roles", () => {
  assert.match(html,/id="profiles" role="group" aria-labelledby="profile-group-label"/);
  assert.match(html,/id="chat-log" role="log" aria-live="polite"/);
  assert.match(html,/id="ai-mode" role="status"/);
  assert.match(html,/<output id="km-value" for="distance"/);
  assert.match(html,/for="question"/);
  assert.match(html,/for="city"/);
});

test("motion accessibility and visible keyboard focus are supported", () => {
  assert.match(css,/prefers-reduced-motion/);
  assert.match(css,/:focus-visible/);
  assert.match(css,/\.sr-only/);
});

test("static pages send a scoped CSP and anti-framing headers", async () => {
  const response = await worker.fetch(new Request("https://saanssetu.pages.dev/"), {});
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-frame-options"),"DENY");
  const csp=response.headers.get("content-security-policy");
  assert.match(csp,/frame-ancestors 'none'/);
  assert.match(csp,/connect-src 'self'/);
  assert.match(csp,/object-src 'none'/);
  assert.match(csp,/upgrade-insecure-requests/);
});

test("the production HTML still includes owner metadata and verification", () => {
  assert.match(html,/google-site-verification/);
  assert.match(html,/Paladugu Ganesh Naidu/);
  assert.match(html,/application\/ld\+json/);
});
