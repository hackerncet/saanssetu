# SaansSetu — Breathe better, together

**SaansSetu** is an original, accessible web application designed and implemented for families navigating urban air pollution and winter smog.

**Project repository:** https://github.com/hackerncet/saanssetu  
**Production Cloudflare Pages URL:** https://saanssetu.pages.dev  
**Project lead and developer:** Paladugu Ganesh Naidu ([GitHub](https://github.com/paladuguganeshnaidu))

## What it does

- Displays **forecast-modelled** US AQI, PM2.5 and PM10 for a selected city, using Open-Meteo Air Quality data.
- Shows an AQI context panel and a 24-hour air-quality trend visualization with accessible descriptive text.
- Provides daily routine suggestions adapted to AQI and family needs (children, older adults, respiratory sensitivities).
- Suggests indoor-air actions with realistic safety notes, not exaggerated health claims.
- Compares an illustrative private-car trip with bus/walking choices using transparent emission factors and **estimated** CO₂ savings, not medical benefits.
- Offers an AI assistant endpoint powered by Cloudflare Workers AI, with an explicitly labelled offline guidance mode when AI service is unavailable.
- Uses a depth-rich animated interface, accessibility-first semantic controls, keyboard interaction and reduced-motion support.

## Quality, reliability, and scope

SaansSetu intentionally distinguishes **model-based forecasts** from ground-sensor readings. Open-Meteo values may differ from official city monitors. The app does not diagnose disease or promise that a particular trip eliminates inhaled pollution risk.

**Emission illustration (not measured values):** private car 0.19 kg CO₂/km, bus passenger 0.07 kg CO₂/km, walk/cycle 0 kg tailpipe CO₂/km. Assumptions are visible in the UI. These are illustrative comparisons, not universal life-cycle inventory values.

**Privacy:** no accounts, geolocation permission or trackers are required. Users select a city; city search requests go to Open-Meteo and conversational prompts are sent to the deployed Workers AI endpoint only when they send them. No personal medical history is required.

**Security:** AI keys are never placed in the frontend. The AI Worker performs method/origin checks, request-size limits, basic per-instance rate limiting, and bounds inputs. Production-grade distributed abuse mitigation should also use Cloudflare WAF/Turnstile where appropriate.

## Run locally

No npm dependencies needed to run the UI:

```sh
python -m http.server 8080
# Browse to http://localhost:8080
```

Run dependency-free unit tests (Node.js >= 20):

```sh
npm test
```

## Architecture

- `index.html`: accessible SPA structure, metadata and structured data.
- `styles.css`: depth-rich responsive visual design, reduced-motion support.
- `core.mjs`: pure AQI, emissions, and planning logic.
- `app.mjs`: UI bindings, fetch/error states, data visualizations, conversation.
- `_worker.js`: server-side Cloudflare Workers AI API, CORS and safety limits.
- `tests/core.test.mjs`: offline reproducible unit tests.

The Cloudflare Pages production deployment uses a **self-contained** `_worker.js` bundle for reliable static-route serving, with the frontend and AI endpoint on the same origin. Configure the Pages Workers AI binding named `AI` to activate generative replies. The browser sends requests to `/api/chat` and gracefully falls back when inference is unavailable. Cloudflare's GitHub integration returned an installation error, so the first release was deployed through direct upload; subsequent repository pushes do not auto-deploy until integration is repaired.

## Data provenance and attribution

Air-quality forecast: [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api), powered by CAMS ENSEMBLE and other model inputs. Geocoding: [Open-Meteo](https://open-meteo.com/en/docs/geocoding-api). AQI category semantics: [US EPA](https://www.airnow.gov/aqi/aqi-basics/). Credit is provided in the product interface.

## Development provenance

The developer reviewed the public concept and structure of [Vasi1951/urban-air-quality-assistant](https://github.com/Vasi1951/urban-air-quality-assistant) for comparison. **This repository contains a newly authored implementation, not a copied/rebranded clone of that project's source.** The reference repo declares Apache-2.0 in its package metadata; no ownership or authorship of its code is claimed here.

## Testing and limitations

Run `npm test` to verify pure calculation and recommendation logic. Browser integration, axe accessibility scans, real-device UI testing, load testing, operational limits and independent security review are separate release checks. A passing test suite does not establish 100% accuracy or security.

## Maintainer

**Paladugu Ganesh Naidu** — AI/Full-Stack Engineer. Contributions welcome through the repository issues and pull requests.

## Search indexing and release

The HTML includes your provided Google Search Console ownership verification meta tag, canonical and Open Graph metadata, author/creator fields, and schema.org JSON-LD. `robots.txt` and `sitemap.xml` provide crawl hints. Google indexing is not automatic; verify ownership and submit the sitemap in Google Search Console after deployment.

The motion-graphics showcase was created as promotional feature visualization, **not** a recorded functional browser walkthrough. The application should be independently browser-tested before a competition submission.

## Cloudflare Pages 404 fix (November 17, 2026)

A previously reported successful Pages direct upload returned HTTP 404 for the root route because the static asset store did not contain the uploaded files. The new release embeds all six static assets in the Pages advanced-mode Worker. The original source remains in standalone HTML, CSS and JS modules for maintainability.

```bash
npm run check
npm test
npm run build
# dist/_worker.js is the deployable, self-contained Cloudflare Pages advanced-mode worker.
```

Do not upload the unbuilt `_worker.js` alone: it delegates static files to the Pages asset store if no bundle is present. The generated `dist/_worker.js` is the correct release artifact for the direct-upload workflow. Regression coverage lives in `tests/worker.test.mjs`.

The fixed homepage and executable scripts were independently checked through Cloudflare Browser Rendering after deployment, and GitHub CI passed. Automatic Cloudflare Git integration remains unconfigured because of a Git installation error; future changes require another deployment until that is resolved.

## Quality improvement round 2 (17 November 2026)

The codebase is now organized into a domain core, small forecast/geocoding services, AI transport, SVG chart renderer and UI coordinator. CI enforces ESLint, syntax checks and application-only coverage thresholds. The latest checked release passed **43/43 automated tests**, with **98.20% line coverage, 83.78% branch coverage and 100% function coverage** among the Node-tested source modules.

- [Engineering architecture](ARCHITECTURE.md)
- [Verified quality improvements](QUALITY_IMPROVEMENTS_ROUND_2.md)
- [Quality audit and limitations](QUALITY_AUDIT_2026-11-17.md)
- [Contributor guidance](CONTRIBUTING.md)

**Important:** These engineering metrics are independent of the Hack2skill evaluator. The recorded Hack2skill score is still **96.24/100** from the earlier submission and has **not been reevaluated** after this release. Passing automated checks does not imply a 100% security, accessibility, scientific, or code-quality certification.

## NVIDIA Nemotron provider (server-side)

SaansSetu now supports **NVIDIA Nemotron via NVIDIA Build / NIM Chat Completions**. NVIDIA is preferred when a private `NVIDIA_API_KEY` is configured, and the existing Cloudflare Workers AI model remains a fallback. The app identifies the **actual provider** in the chat UI and keeps the deterministic safety fallback when both inference services fail.

**Secure local setup**

1. Copy `.env.example` to the ignored `.env` file (`Copy-Item .env.example .env` in Windows PowerShell).
2. Generate a key at [NVIDIA Build](https://build.nvidia.com/settings/api-keys) and place it in your local `.env` as `NVIDIA_API_KEY=...`.
3. Run `npm install` then `npm run dev` (Node 22+) and open `http://localhost:8788`.

**Production:** Configure `NVIDIA_API_KEY` as a **Cloudflare Pages Production secret**, not a GitHub repository file. Optionally set `NVIDIA_MODEL=nvidia/nemotron-3-super-120b-a12b` and `AI_PROVIDER=auto`. Redeploy if needed after saving the secret. See [NVIDIA setup and security](docs/NVIDIA_SETUP.md).

The model is not claimed to be live with NVIDIA until a real key has been configured and a successful model response is observed. Free endpoint access and quotas depend on the NVIDIA account. Never commit or share your API key.


## Quality improvement round 3

- Added a real, configurable **NVIDIA Nemotron** Chat Completions integration with a server-side key, Cloudflare Workers AI fallback, and honest provider indication in the interface.
- Added a Windows-friendly, private `.env` development workflow, `.env.example`, `.dev.vars.example`, and a zero-dependency local server.
- Refactored Worker request validation and inference into readable, focused functions; bounded upstream responses by bytes and preserved CSP protections.
- **63/63 tests passed** with 99.28% application-only line coverage, 92.00% branch coverage and 100% function coverage (Node-tested modules). See [Round 3 quality report](QUALITY_IMPROVEMENTS_ROUND_3.md).
- NVIDIA requires a user-supplied Cloudflare Production secret; no API key was committed or configured by this release.

The latest Hack2skill score is **89 Code Quality, 100 Security, 100 Efficiency, 100 Testing, 99 Accessibility, 100 Problem Statement Alignment** from the previous evaluation. These are **not** new or guaranteed evaluation results.
