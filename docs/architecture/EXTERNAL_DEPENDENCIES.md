# TONBYT External Dependencies and Integrations

**Status:** Inventory and verification plan. No integration is considered operational until tested.

| Dependency | Purpose | Required decision / verification |
|---|---|---|
| Telegram Bot API | Bot entry, deep links, messages, notifications, Mini App launch | Confirm bot ownership, token secret handling, webhook setup and rate limits |
| Telegram Mini Apps SDK | Telegram WebView integration, init data, theme/viewport and native interactions | Pin supported SDK; test Android/iOS/Desktop clients |
| Telegram identity/account-age source | Eligibility and identity discovery | Bot API does not expose full account history; investigate lawful, compliant, technically supportable sources; do not request login codes/passwords/session files |
| Cloudflare Workers | API and backend runtime | Configure dev/staging/prod, secrets, logs and traces |
| Cloudflare D1 | Relational application database | Create separate databases per environment; validate SQLite-compatible schema and limits |
| Cloudflare R2 | Identity cards and generated assets | Define bucket, access policy, object lifecycle and signed/public delivery strategy |
| Cloudflare Queues | Retryable background tasks | Define consumers, retries, dead-letter handling and idempotency |
| Cloudflare Cron Triggers | Scheduled maintenance and periodic work | Define schedules, UTC handling and duplicate-safe job execution |
| TON Connect | Wallet connection and proof verification | Confirm supported wallets, manifest URL, network and verification rules |
| Admin authentication/MFA | Protect separate admin app | Choose identity provider or secure custom implementation; require MFA and RBAC |
| Monitoring/alerts | Reliability, abuse and operational visibility | Select alert destinations and retention; keep sensitive data out of logs |
| Legal/privacy review | Privacy, ads, rewards and Mystery Boxes | Review target markets, Telegram rules, data retention, chance-based rewards and advertising-provider terms |

## Integration principles

- Secrets live only in Cloudflare Worker secrets or an approved secret store.
- Never commit tokens, private keys, API credentials or user session material.
- External provider claims are not accepted as verified until signature/response validation succeeds.
- All provider calls have timeouts, bounded retries and safe failure states.
- No unsupported claim about Telegram account age, activity, token value, withdrawals or financial returns.
- Mystery Box probability and reward outcomes are generated server-side and audited.
