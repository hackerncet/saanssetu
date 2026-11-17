# SaansSetu — Engineering Quality Improvement Round 2
Date: 17 November 2026

## Official Hack2skill baseline (before these changes)

The existing Challenge 6 submission scored **96.24/100** with Code Quality **86**, Security **99**, Efficiency **100**, Testing **98**, Accessibility **98**, and Problem Statement Alignment **100**. The submission page showed **1 of 3 attempts used** and rank **#10** when reviewed. **This document does not claim a new official score.** The Hack2skill evaluation has not been rerun since this improvement round.

## Changes shipped

### Code Quality

- Reorganized the frontend into a smaller application coordinator, network/service modules, AI transport and pure chart logic under `src/`.
- Rewrote `core.mjs` as documented, independently testable AQI, CO₂, household recommendation and validation logic.
- Reformatted the formerly near-single-line CSS into a readable 846-line stylesheet without altering the visual theme.
- Added a pinned ESLint toolchain with recommended rules and checks for unused bindings, unsafe evaluation, strict equality and deprecated `var`.
- Added `ARCHITECTURE.md`, `CONTRIBUTING.md`, `.editorconfig` and `.gitignore`.

### Security

- Added Content Security Policy to static responses covering script, style, font, connect, image, object, framing, form and base URL sources.
- Preserved existing server-side Workers AI binding, bounded streaming request bodies, same-origin checks, explicit error handling and no client-side API secrets.
- CSP currently allows inline style and script because the current site includes inline styles and structured JSON-LD. Removing those allowances safely remains future work.
- Per-isolate rate limiting is **not** distributed abuse prevention; Cloudflare WAF/rate limiting is still recommended.

### Efficiency

- Kept the lightweight dependency-free runtime with cancelable forecast requests and stale-result protection.
- Browser payloads are modular with a single-file Cloudflare Worker bundle for reliable direct deployment.
- Existing efficiency score was already 100; this release does not claim a new performance benchmark.

### Testing

- **43 automated tests passed, 0 failed** in GitHub Actions.
- Added tests for chart SVG rendering and text alternatives, corrupt values, service injection, stale/invalid forecasts, assistant fallback, semantic accessibility patterns, CSP headers, and production Worker routes.
- **Application-only coverage** (test files excluded): **98.20% lines, 83.78% branches, 100.00% functions**.
- Coverage gates in CI: **≥98% lines, ≥82% branches, 100% functions**. These are measured thresholds for the Node-tested modules, not proof of universal correctness.
- CI enforces `npm run lint`, `npm run check` and `npm run test:coverage`.

### Accessibility

- Added an announced chat log with `role="log"`, live model/fallback mode status, labelled household controls, and accessible range output.
- Preserved keyboard focus, skip link, responsive layout, semantic page structure, reduced-motion styling and text alternatives for chart content.
- Independent WCAG 2.2 AA/axe and assistive-technology testing is still pending; automated markup assertions alone do not certify compliance.

### Problem Statement Alignment

- Preserved the location-aware US AQI forecast, worldwide city search, family routines, indoor-air suggestions, travel emissions illustration, and GenAI guidance.
- Estimates are identified as estimates; environmental and medical recommendations do not pretend to be clinical diagnoses or certified sensor readings.

## Evidence

- Repository: https://github.com/hackerncet/saanssetu
- Cloudflare production: https://saanssetu.pages.dev/
- Round-2 deployment: https://63b18b36.saanssetu.pages.dev
- Green GitHub Actions run: https://github.com/hackerncet/saanssetu/actions/runs/44129818177

## Remaining release risks

- Running an AI evaluator a second time may change the score unpredictably; **100/100 cannot be guaranteed** without the evaluator's detailed criteria and a new submission.
- Browser E2E, Lighthouse, contrast testing, screen-reader checks, performance budgets, WAF rules, distributed rate limiting, and independent scientific/security reviews have not been completed.
- Production deployment was verified by Cloudflare status and browser-rendered homepage, not by a full end-to-end user-journey suite.
- The repo may benefit from a lockfile for its development tooling; the production app itself has no npm runtime dependencies.

## Commands

```sh
npm install
npm run lint
npm run check
npm run test:coverage
npm run build
```

A new Hack2skill attempt is a separate irreversible evaluation step and is not initiated by this improvement round. The current submission should be rerun only when its limited remaining attempts are worth using.
