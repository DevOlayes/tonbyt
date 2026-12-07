# Phase 9 — Initial Security Review

**Review date:** 7 December 2026  
**Baseline:** `9a517b750ee05fb54fceca3ab888b1690c4ed380`  
**Scope:** Source-level review of the Worker entrypoint, Telegram authentication, Admin authentication, sessions, reward modules, and Wrangler development configuration. This is not a penetration test or a production security certification.

## Findings requiring remediation or explicit disposition

| ID | Priority | Finding | Evidence / impact | Required action |
|---|---|---|---|---|
| SEC-001 | High | No application-level throttling is visible on Telegram authentication or Admin password login. | The routes accept repeated credential/authentication attempts and perform cryptographic work and D1 reads/writes. Edge-level Cloudflare protections may exist, but they are not configured or evidenced in this repository. | Add a bounded, privacy-conscious rate-control design and tests; document any Cloudflare edge rules as external dependencies. |
| SEC-002 | Medium | API middleware does not visibly apply a consistent baseline of browser security headers. | The API origin also serves the Mini App and Admin assets. Missing explicit headers leave browser hardening dependent on platform defaults. | Review CSP compatibility with Telegram WebView and TON Connect, then add safe headers without breaking the Mini App; verify actual response headers in development. |
| SEC-003 | Medium | Telegram webhook update IDs are validated as integers but no durable processed-update deduplication is visible in the webhook handler. | Telegram may retry webhook updates. Some operations have independent idempotency, but channel membership state updates and command replies can repeat. | Add durable update deduplication with a bounded retention policy; ensure duplicate updates are acknowledged without repeating side effects. |
| SEC-004 | Medium | Admin password hashing currently derives PBKDF2-SHA-256 using 100,000 iterations for new hashes. | The implementation is materially below current OWASP PBKDF2-SHA256 guidance (600,000 iterations). Existing legacy hashes labelled 310,000 are deliberately verified at 100,000. | Plan a compatible hash-version migration: increase iterations for new hashes, transparently rehash successful logins, and preserve legacy verification only during transition. |
| SEC-005 | Medium | Telegram initData validation does not visibly reject duplicate security-sensitive parameters before canonicalization. | URLSearchParams.get() selects one value while iteration includes every pair. Explicit duplicate rejection reduces ambiguity and makes parser behavior easier to reason about. | Reject duplicate keys, including hash/auth_date/user, and add signed-payload tests for duplicates and malformed encodings. |
| SEC-006 | Medium | The current automated tests are predominantly unit tests with mocked D1 bindings. | Mocked D1 behavior does not establish Cloudflare D1 transaction, batch, uniqueness, and concurrent request semantics. | Add isolated local D1 integration tests for the highest-value race/idempotency paths. |
| SEC-007 | Medium | The CI dependency audit currently reports advisory details but does not fail on high/critical findings. | A future vulnerable dependency could merge while CI remains green. | Gate CI on at least high severity and document an exception process. |
| SEC-008 | Launch blocker | No production-specific Wrangler configuration or tested production rollback path is present in the inspected repository. | Current Wrangler config is explicitly `tonbyt-api-dev` / `tonbyt-dev` and has `MYSTERY_BOX_TEST_MODE=true`. | Keep deployment development-only until production resources/config are intentionally provisioned and separately reviewed. Never reuse the dev config as production. |

## Existing controls observed

- Telegram Mini App initData uses Telegram's HMAC validation and a maximum age check.
- Member and Admin sessions are signed with HMAC and have expiry checks; Admin sessions expire after eight hours and active role is re-read from D1 on each Admin request.
- Admin roles are checked server-side and owner-only operations exist.
- Telegram webhook uses the configured secret-token header and rejects missing configuration.
- Reward ledger idempotency keys have database uniqueness constraints; selected reward paths use D1 batch operations.
- Mystery Vault outcome selection uses cryptographic randomness and validates configured probability totals.
- Emergency pause and feature controls exist; Vaults remain behind a separate legal-review gate.
- Development and production have not been treated as interchangeable.

## Review limitations

This review did not test Cloudflare WAF/rate-limit rules, browser/device behavior, real Telegram delivery, wallet-provider behavior, production secrets, production D1, legal compliance, or actual attacker exploitation. Those remain separate verification or owner approval items. No production data or configuration was accessed or changed.
