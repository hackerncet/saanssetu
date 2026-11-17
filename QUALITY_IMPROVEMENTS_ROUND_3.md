# SaansSetu — Engineering Quality Improvement Round 3

Date: 17 November 2026

## Official score before this round

Hack2skill's latest user-reported Challenge 6 scores:

| Metric | Official score |
| --- | ---: |
| Code Quality | 89 |
| Security | 100 |
| Efficiency | 100 |
| Testing | 100 |
| Accessibility | 99 |
| Problem Statement Alignment | 100 |

**The numbers above are from the earlier evaluation, not a re-evaluation of this release.** No evaluation attempt was submitted during this change.

## High-value code-quality improvements

1. Rewrote the Cloudflare Pages Worker into focused functions for static assets, request validation, bounded reads, request-rate controls, context building and AI provider calls.
2. Created a server-side **NVIDIA Nemotron adapter**, using NVIDIA Build's official Chat Completions API; the API token is read exclusively from Cloudflare bindings.
3. Preserved the existing Cloudflare Workers AI model as a fallback if NVIDIA is not configured or fails, without misrepresenting which provider generated a response.
4. Added source-controlled `.env.example`, `.dev.vars.example`, `docs/NVIDIA_SETUP.md` and secret-file ignore rules. No real NVIDIA key has been committed.
5. Added a Node 22 local server (`npm run dev`) that privately reads `.env` and serves the bundled app and AI endpoint on localhost.
6. Made the browser UI show **NVIDIA Nemotron** or **Cloudflare AI** only when the server response identifies the actual provider.
7. Preserved the existing forecast, city lookup, low-emission calculations, family safety advice, keyboard focus, reduced-motion support, security headers, and public metadata.

## Verification

Green GitHub CI run: https://github.com/hackerncet/saanssetu/actions/runs/44135144173

- 63 automated tests passed, 0 failed.
- Measured Node-tested **application-only** coverage: **99.28% lines**, **92.00% branches**, **100.00% functions**.
- Existing coverage gates still enforce >=98% lines, >=82% branches and 100% functions.
- Lint, syntax verification, bundling and source-security checks passed.
- NVIDIA integration tested with mocked HTTP responses for success, invalid provider metadata, unauthorized keys, oversized responses, network errors, configured model allowlisting, missing keys and Cloudflare fallback.
- Browser provider disclosure is checked through the app's response handling; a live NVIDIA request is **not** verified without a real user's key.

Cloudflare production release: https://ad3d5732.saanssetu.pages.dev (canonical https://saanssetu.pages.dev).\n\n## Security and deployment limitations

- **A real NVIDIA Build API key has not been configured yet.** Cloudflare Workers AI remains the operational provider unless a private production `NVIDIA_API_KEY` secret is added.
- Cloudflare Pages deployment secrets are separate from repository `.env` files.
- Local rate limiting is not globally consistent across isolates. WAF/distributed limits and independent penetration testing remain important for a public, key-backed API.
- The model may produce errors. Rule-based fallback is explicitly labelled and is not medical advice.
- A successful CI run is not proof of 100% security, accessibility or scientific accuracy; formal WCAG/manual accessibility and environmental validation are still needed.

## NVIDIA setup

See [docs/NVIDIA_SETUP.md](docs/NVIDIA_SETUP.md) for API key setup, production Cloudflare settings, Windows PowerShell local development and provider selection.

## Claim discipline

The four official 100s and the remaining 89/99 are the **previous** Hack2skill results. They cannot be certified as retained, nor can 100/100 be claimed, until a new official evaluation is completed. Keep the limited submission attempts for a fully reviewed build.
