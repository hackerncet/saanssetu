# SaansSetu Engineering Quality Audit — 17 November 2026

**Live site:** https://saanssetu.pages.dev  
**Repository:** https://github.com/hackerncet/saanssetu  
**Maintainer:** Paladugu Ganesh Naidu  
**Production release:** https://63b18b36.saanssetu.pages.dev

## Release acceptance evidence

- **43 of 43 automated checks passed** in GitHub Actions on the release source (latest verified CI run: https://github.com/hackerncet/saanssetu/actions/runs/44129818177). This proves only that the *existing tests* passed, not 100% total correctness or coverage.
- Live Cloudflare browser check: homepage loaded, city options initialized, forecast fetched and displayed, Google verification meta tag present.
- Live cloud AI check: `POST /api/chat` returned **HTTP 200** and a model-generated response after migration to `@cf/google/gemma-4-26b-a4b-it` and parsing its `choices[0].message.content` field.
- Cloudflare Pages reported the bundled production release successful.
- Google Search Console verification meta tag and sitemap are deployed, but external indexing and verification have not been confirmed.

## Improvements completed

| Dimension | Implemented/verified | Outstanding validation |
| --- | --- | --- |
| Code quality | Pure core calculation functions, independently testable Worker, single-file production bundle, Node syntax checks, explicit failure states | Independent code review and TypeScript-style type-checking beyond JSDoc; ESLint and coverage gates are now enabled |
| Security | Server-side model binding, input validation, origin and fetch-site checks, JSON-only endpoint, byte-limited streaming request body, isolate rate-map capped, security headers, no client API secrets | Distributed Cloudflare WAF rate limiting, prompt-injection red-team, SAST/dependency audit, penetration test |
| Efficiency | Dependency-free frontend, small module footprint, abortable AQI requests, stale-result protection, reduced-motion support | Lighthouse performance profiling, global latency benchmarks, cache design and service load tests |
| Testing | 43 passing tests incl. core/Worker/security, mocked model integration, live manual homepage/forecast/AI checks; weekly scheduled production smoke test added | Browser interaction automation, multi-device E2E, visual regression, accessibility automation, property-based testing |
| Accessibility | Semantic landmarks, labels and keyboard-operable inputs, live status text, text chart summary, reduced-motion preference | axe-core and WCAG 2.2 AA evaluation, screen reader user testing, full contrast audit |
| Problem alignment | Worldwide location search, US AQI model forecast, PM2.5 / PM10, hourly trends, household-specific routines, indoor-air interventions, emissions estimates, GenAI Q&A and explicit fallback mode | Independent environmental/medical expert review, verified emission factors by region and vehicle type, official sensor integration |

## Safety and numerical integrity

- A forecast estimate is not a nearby certified regulatory monitoring station.
- Negative or out-of-range AQI readings are rejected rather than falsely classified as healthy.
- Missing or stale forecasts produce explicit uncertainty; guidance must not imply measured air conditions.
- Travel-emission values are **illustrative estimates**, not proven causal health or exposure reductions.
- Family advice is general safety guidance, not individualized clinical recommendations.
- LLM output can be incorrect or adversarially influenced despite a system prompt and server-side input controls.

## Continuous verification

GitHub Actions runs for pushes and pull requests, and now has a manual trigger and a weekly Monday **02:30 UTC** scheduled smoke check of the live homepage, JavaScript module and robots.txt. This is a detection-and-feedback loop; it does **not** autonomously approve, merge, rewrite, or deploy code.

## Release limitation: cannot certify 100%

No application can responsibly be rated “100% code quality,” “100% security,” “100% accessibility,” or “1000% confidence” based only on a small automated suite. Passing a test suite is not a formal security audit, performance certification, scientific validation, or medical device approval. Appropriate claims are the observed pass counts and browser checks above.

## Video production

- Explainer: two-minute English synthesized-voice feature video using the existing dark emerald SaansSetu style
- Motion: 12 animated scenes, crossfades/zoom and graphical illustrations
- Audio: original ambient soundtrack mixed below narrated text; peak and loudness normalized
- Companion materials: caption `.srt`, transcript `.txt`, cover image
- **Visual warning:** illustrated example values, **not** a recording of a validated live browser session

## Next high-priority tasks

1. Configure Cloudflare distributed WAF/Turnstile and WAF-based rate limits for the public AI endpoint.
2. Run axe-core accessibility scans and manual screen reader/keyboard tests on mobile and desktop.
3. Add real API mocked browser E2E coverage and strict request timeout/retry integration tests.
4. Replace illustrative CO₂ factors with region/vehicle-specific documented data.
5. Configure Cloudflare Git integration or a scoped CI deploy token so a reviewed Git commit automatically becomes the release.

## Primary sources

- [Cloudflare Workers AI model deprecation notice](https://developers.cloudflare.com/changelog/post/2026-05-08-planned-model-deprecations/)
- [Cloudflare Gemma 4 model documentation](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/)
- [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api)
- [US EPA AQI Basics](https://www.airnow.gov/aqi/aqi-basics/)

## Round 2 update

New service/UI modules, 43 passing tests, ESLint, semantic accessibility fixes, CSP security headers, and application-only CI coverage gates (98% lines, 82% branches, 100% functions). See [QUALITY_IMPROVEMENTS_ROUND_2.md](QUALITY_IMPROVEMENTS_ROUND_2.md). Official Hack2skill score remains the earlier 96.24 until another submission is evaluated.
