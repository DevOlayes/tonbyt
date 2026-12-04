# TONBYT System Architecture

**Status:** Architecture proposal for review  
**Product authority:** TONBYT Master Project Blueprint  
**Infrastructure decision:** Cloudflare-native, with D1  
**Product boundary:** Telegram Mini App for users; separate private web Admin Dashboard.

## 1. Product topology

- **Telegram Bot:** entry point, deep links, notifications and Mini App launch.
- **Telegram Mini App:** the complete user-facing product. It is not a conventional public website.
- **Admin Dashboard:** separate React web application at the future `/admin` origin/path. It is not embedded in the Mini App.
- **API:** Cloudflare Worker; all business rules and privileged operations run server-side.
- **Database:** Cloudflare D1 (SQLite semantics), the system of record for application state and reward ledger. This is the owner's explicit infrastructure choice; the Master Blueprint's PostgreSQL recommendation is a documented technical deviation, not an accidental substitution.
- **Object storage:** R2 for generated identity cards and other appropriate files.
- **Async processing:** Queues and scheduled Worker triggers for retryable background work.
- **Source and change history:** GitHub repository `DevOlayes/tonbyt`.

## 2. Recommended application stack

- TypeScript throughout.
- Mini App: React, Vite, Tailwind CSS, Telegram Mini Apps SDK.
- Admin: separate React, Vite and Tailwind application, sharing approved UI primitives and API types only.
- API: Cloudflare Workers with Hono for routing and middleware.
- Database access: D1 binding with parameterised SQL; migrations committed to Git.
- Validation: shared runtime schemas for request and response contracts.
- Testing: unit tests for domain rules, Worker/API integration tests against local D1, and end-to-end Telegram-WebView/mobile checks.
- Wallet: TON Connect integration, introduced only in the wallet phase.

This is a proposed stack, not a claim that these packages or integrations are already installed.

## 3. Logical architecture

```text
Telegram Bot
    |
Telegram Mini App -------------------- Separate Admin Web App
    |                                          |
    +---------------- HTTPS API ---------------+
                         |
                 Cloudflare Worker
          Auth | Domain modules | Admin RBAC
                         |
              +----------+----------+
              |          |          |
             D1         R2       Queues/Cron
          system of   assets     background
            record
```

Both frontends use the same versioned API. Admin routes require separate admin authentication and server-side role checks.

## 4. Backend domains

Authentication and sessions; users; eligibility; identity discovery; Core; rewards; ledger; check-ins; tasks; referrals; commissions; Founders; Mystery Boxes; challenges; leaderboards; notifications; wallet; admin; analytics; anti-fraud; support disputes.

Keep domain logic independent from HTTP handlers and database adapters. No frontend may calculate authoritative rewards, balances, eligibility, Core progress, referral attribution or prize outcomes.

## 5. D1 data and transaction strategy

D1 is a managed relational database with SQLite semantics, not PostgreSQL. Design migrations and SQL for SQLite/D1; do not assume PostgreSQL extensions, PL/pgSQL, server-side stored procedures or PostgreSQL-specific types.

- Store monetary-style internal units as integers; do not use floating-point arithmetic for rewards.
- Use UTC Unix timestamps (integer seconds or milliseconds, consistently selected) and document the choice.
- Use foreign keys, unique constraints, CHECK constraints and indexes where supported and appropriate.
- Use parameterised prepared statements for all untrusted values.
- Use D1 transactional batch operations for atomic multi-statement writes; test rollback and constraint behaviour.
- Use unique event identifiers and unique constraints as the final duplicate-payment barrier.
- Keep ledger entries immutable; balance rows are projections updated in the same transaction and periodically reconciled.
- Keep reward configuration versioned with effective timestamps. New settings must not rewrite past awards or active cycles.
- Design for D1 documented limits, query duration and database size; re-check current limits before launch.

D1 is the selected database because the owner explicitly chose Cloudflare's native database. Revisit only if measured scale or required database semantics exceed D1's capabilities.

## 6. Background work

Use Queues for retryable asynchronous tasks such as notifications, exports and non-immediate processing. Use scheduled Worker triggers for periodic checks (Core/Auto-Claim orchestration, expiry, check-in boundaries, campaign closure, leaderboard snapshots, reconciliation and monitoring) where suitable.

Every job must be idempotent, bounded, observable and safe to retry. Persist durable job state in D1; do not rely on in-memory timers or a Worker remaining alive. Core earning is calculated from persisted server timestamps, not a continuously running process.

## 7. Security boundaries

- Validate Telegram Mini App init data on the server, including its signature and freshness; never trust client-supplied Telegram identity.
- Use Telegram user ID as the stable external identifier; usernames are mutable.
- Keep bot tokens, signing secrets and provider credentials in Worker secrets, never Git.
- Separate user and admin sessions, cookies/tokens, routes and permissions.
- Admin: no public registration, RBAC, eight-hour session expiry, sensitive-action confirmation and audit events. MFA/2FA is intentionally excluded by the product owner's explicit instruction, overriding the blueprint's default security recommendation.
- Apply rate limits and abuse controls to authentication, claims, box openings, submissions and admin actions.
- Log security-relevant events without leaking tokens, private user data or secrets.
- Use risk scoring and human review; do not automatically ban on weak signals.

## 8. Reliability and observability

Enable Worker logs and traces, structured JSON logs, request correlation IDs, error reporting and operational alerts. Monitor D1 query performance and usage. Define backup/export and restore drills before production. Do not treat a successful deployment as proof of end-to-end feature correctness.

## 9. Deployment environments

Use separate development, staging and production Worker environments and D1 databases. Never run development migrations against production accidentally. Production deploys only from reviewed, tested commits. Keep environment-specific IDs and secrets out of source control.

## 10. Product boundary and design governance

TONBYT 3 (Master Project Blueprint) governs product structure and functionality. TONBYT 1 guides the visual experience without copying its feature layout. TONBYT 2 governs TONBYT logo and branding. The Mini App remains Telegram-native; only Admin is a separate web application. Design work must not remove or invent blueprint functionality.
