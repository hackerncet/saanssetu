# Contributing to SaansSetu

Contributions should improve safety, maintainability, accessibility, testing or alignment with the urban-smog problem statement.

## Before opening a pull request

1. Keep changes focused and preserve the public health disclaimer.
2. Run `npm install && npm run lint && npm run check && npm run test:coverage`.
3. Add regression tests for new paths, especially invalid data and external service failures.
4. Keep screenshots and interactive checks for changes to the UI.
5. Document added external APIs, their data provenance, rate limits and privacy implications.
6. Avoid fabricated performance, pollution exposure or clinical impact claims.

Do not commit secrets, personal medical data, API keys, test-user locations or personal identifiers. Report vulnerabilities privately using the repository security policy.

## Definition of done

The CI workflow passes; changed runtime routes are accessible via keyboard and labels; errors show clear user-facing messages; no dependency or network failures are silently interpreted as healthy air; any deployment is verified on the canonical public URL. A passing test suite does not imply complete coverage, security or accessibility compliance.
