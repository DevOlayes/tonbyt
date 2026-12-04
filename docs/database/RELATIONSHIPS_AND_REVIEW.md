# TONBYT Database Relationships and Review

**Status:** Review draft — not a physical migration.
**Product authority:** TONBYT Master Project Blueprint.
**Database:** Cloudflare D1 (SQLite semantics), selected by the project owner.
**Scope:** Telegram Mini App backend and separate Admin web application.

## 1. Relationship map

### Identity and accounts
- `users` is the root record, keyed by an internal opaque ID; `telegram_user_id` is unique and stored as TEXT.
- `user_sessions` is many-to-one with users.
- `eligibility_checks`, `identity_results` and `identity_history` are one-to-many with users.
- The latest identity result is a current projection; history rows preserve prior calculation snapshots.

### Economy and reward integrity
- `currency_balances` is one-to-many from users, with exactly one row per user and supported currency (`TONBYT`, `BYT`).
- `reward_transactions` is one-to-many from users and is append-only.
- `reward_events` records each qualifying business event and is linked to the user; its idempotency key is unique.
- A reward transaction references its originating event and, where applicable, a versioned reward configuration.
- `reward_config_versions` are effective-dated; historical ledger entries retain the configuration version used.
- Balance projection changes and corresponding ledger/event writes must be committed atomically.

### Core and engagement
- A user has many `core_cycles`, `core_boosts`, `auto_claim_subscriptions`, `checkins` and `task_submissions`.
- Each Core cycle references the level/configuration snapshot used when activated.
- Each check-in is unique per user and eligible date; `checkin_streaks` is a per-user current projection.
- Tasks have many submissions and completions; completion uniqueness is enforced by task, user and completion key.
- Challenges have many user progress records.

### Referrals and Founders
- A user can own many referrals as referrer, but each referred user has at most one direct referrer.
- Referral stages belong to a referral and each reward-bearing stage references a unique reward event.
- A referral commission is tied to one eligible collected Core cycle; the cycle reference is unique to prevent duplicate commission.
- Referral milestones are unique per user and milestone key.
- Founders campaigns have many member records; a user can join each campaign once.

### Mystery Boxes, wallet and operations
- A box tier has many prize definitions and many openings.
- Each opening belongs to one user and one tier and has one unique reward event; BYT spend and prize credit are one atomic business operation.
- Wallet connections, notifications, fraud flags and support disputes belong to users.
- Admin users are separate from Telegram users. Admin roles and permissions are many-to-many through join tables.
- Admin audit logs record the acting admin, action and target; platform settings are versioned and attributable to an admin.
- Leaderboard snapshots reference a generated result set and period.

## 2. Core integrity constraints to implement

1. Unique Telegram user ID.
2. Unique reward-event idempotency key.
3. Unique user/currency balance row; only TONBYT and BYT are accepted.
4. Append-only reward ledger; corrections use compensating entries with reason and authorisation.
5. Unique check-in per user/date.
6. Unique referral attribution per referred user; reject self-referrals.
7. Unique referral commission per eligible Core cycle.
8. Unique task completion key per task/user.
9. Unique Mystery Box opening event; spend and payout committed together.
10. Server-only calculation of eligibility, rewards, balances, Core progress, referral attribution and box outcomes.
11. Effective-dated configuration; no retroactive rewrite of completed activity or ledger history.
12. Every scheduled or queued operation must be safe to retry.

## 3. Blueprint rules the schema must preserve

- Only two internal currencies: TONBYT and BYT Points (internal code proposed as `BYT`).
- Global reward multiplier of 0.95 applies once to eligible reward amounts; it does not apply to the 8% direct referral commission, box prices, Core requirements, boost percentages or the 50% boost cap.
- Core has six levels, an eight-hour cycle, server-derived accumulation and a combined boost cap of 50%.
- Direct referral commission is 8% and applies only to eligible TONBYT Core earnings actually collected by a direct referral.
- No X/Twitter tasks in the initial release.
- Mystery Box probabilities and prize amounts must match the approved blueprint; legal review is a launch gate.
- Final token supply/allocation remains deferred; do not invent withdrawals, token prices or returns.
- The user experience is a Telegram Mini App; the Admin Dashboard is a separate web application.

## 4. Decisions required before physical migrations

These are genuine blockers to final DDL and must not be guessed:

1. **Currency precision:** choose integer subunits and display formatting for TONBYT and BYT.
2. **Timestamp convention:** choose UTC integer seconds or milliseconds and use it consistently.
3. **Referral commission basis:** encode the blueprint's 8% rule against eligible collected direct-referral Core earnings, including its rounding rule.
4. **Core concurrency:** define the database constraint that guarantees no overlapping active/uncollected Core cycle for a user.
5. **Idempotency scope:** confirm whether event keys are globally unique or namespaced by event type/source.
6. **Identity data:** confirm permitted provider, evidence retention and confidence states before storing provider-specific fields.
7. **Task completion keys:** define stable keys for one-time, daily and campaign tasks.
8. **Admin MFA:** choose the authentication/MFA provider and session model.
9. **Mystery Boxes:** verify exact tier catalogue, prize ranges and probability basis points against the blueprint; keep legal clearance as a launch gate.
10. **Operational limits:** confirm expected traffic, D1 capacity, backup retention and restore objectives before production.

## 5. D1 implementation notes

- This is a D1/SQLite design, not PostgreSQL. Use SQLite-compatible DDL, bound parameters, integer arithmetic and supported constraints.
- Do not use PostgreSQL-only types, extensions, stored procedures or PL/pgSQL.
- Use D1 batch semantics for atomic multi-statement reward operations and test rollback/constraint behaviour.
- Keep development, staging and production databases separate.
- Never apply a migration to production as part of schema review.
- The existing `tonbyt-dev` D1 database was observed with zero tables at review time; this document does not modify it.

## 6. Next implementation sequence

1. Resolve the decisions in Section 4.
2. Convert the approved logical model into numbered SQLite/D1 migrations.
3. Test migrations against a local D1 database.
4. Review unique constraints, foreign keys, reward atomicity and rollback tests.
5. Apply only to the development D1 database after migration review.
6. Promote to staging and production only through reviewed deployment steps.

## 7. Review boundary

This document clarifies relationships and implementation gates. It does not claim that the database schema, API, Telegram authentication, admin authentication or any external integration is already implemented or production-ready.
