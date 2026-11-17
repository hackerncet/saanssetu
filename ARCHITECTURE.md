# SaansSetu engineering architecture

## Purpose

SaansSetu helps households make practical decisions about urban pollution and winter smog. Forecasts are **not** regulatory sensor measurements; trip emissions are **illustrative tailpipe comparisons**. The application does not diagnose medical conditions.

## Trust boundaries

1. **Open-Meteo air-quality forecast:** externally sourced model data flows through `src/services/api.mjs` and the pure `validForecast()` validator before rendering. Missing, stale, negative and out-of-range AQI is rejected.
2. **Geocoding:** a user-provided city name is bounded; returned coordinates and labels are validated before selection. Precise device geolocation is not requested.
3. **Model chat:** the browser submits bounded questions to `/api/chat` on the same origin. The Cloudflare Worker checks request method, origin, request content type, size and rate limits before invoking Cloudflare Workers AI. Generated output is shown with `textContent`, never interpreted as HTML. Failure uses an explicitly labelled local fallback.
4. **Cloudflare Pages hosting:** `scripts/build-pages.mjs` packages static UI assets and the Worker into a self-contained deployment. This avoids a previously observed Pages direct-upload 404.

## Modules

- `core.mjs` — pure AQI category, household guidance, CO₂ assumptions, forecast and location validation
- `src/services/api.mjs` — forecast and geocoding network boundary; fetch dependency injectable for tests
- `src/services/assistant.mjs` — chat API boundary and deterministic fallback guidance
- `src/ui/chart.mjs` — text-accessible SVG chart renderer and separately testable data transform
- `app.mjs` — UI state, event bindings and interaction sequencing; newer requests cancel stale forecasts
- `_worker.js` — Cloudflare Pages advanced-mode runtime and GenAI proxy
- `styles.css` — responsive visual design including keyboard focus and reduced-motion support

## Verification

```bash
npm install
npm run lint
npm run check
npm run test:coverage
npm run build
```

CI runs the checks on pushes and pull requests. Coverage reports exclude the test suite itself. Additional work remains for complete browser E2E coverage, independently verified WCAG audits, load tests, distributed WAF/Turnstile controls, scientific review of emission factors, and formal security review.

## Maintainability rules

- Do not mix remote I/O with pure calculations; expose injected fetch for new services
- Validate external payloads at their boundary, not only inside UI components
- Do not embed credentials in static assets; keep AI model access in the Worker
- Do not describe forecasted AQI as a live regulatory sensor value
- Always label estimates, medical uncertainty and offline fallback
- Update tests and the audit report when changing decision logic
- Verify a production URL by actually loading it before claiming release success

## Authorship and attribution

SaansSetu's new implementation is developed by Paladugu Ganesh Naidu. External information sources Open-Meteo/CAMS and US EPA are credited in the interface and README. No ownership of third-party source code is asserted.
