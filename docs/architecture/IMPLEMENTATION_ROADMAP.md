# TONBYT Implementation Roadmap

**Status:** Phased delivery plan aligned to the Master Project Blueprint.  
**Release rule:** No phase is complete until its acceptance tests pass.

## Phase 0 — Engineering foundation (current)

- Review and approve architecture, D1 logical schema, API outline, dependency inventory and risks.
- Create monorepo structure and shared TypeScript conventions.
- Configure Wrangler, local D1 and migration workflow.
- Set up CI checks, formatting, linting, type checks and tests.
- Establish development/staging/production configuration boundaries.
- Define design tokens and shared UI foundations from TONBYT 2; use TONBYT 1 as feel/reference only.

**Exit:** Reviewed architecture; clean repository; reproducible local setup; CI green. No production database or Worker is overwritten.

## Phase 1 — Foundation

- Telegram Bot entry and Mini App shell.
- Server-side Telegram init-data validation and session lifecycle.
- User profile, onboarding and eligibility integration boundary.
- Separate admin web app, admin login, MFA and RBAC foundation.
- D1 migrations, R2 binding if required, Worker API skeleton.
- Logging, traces, error handling and feature flags.

**Exit:** Verified Telegram login; secure admin login; user profile; mobile Telegram navigation; security tests.

## Phase 2 — Identity Discovery

- Eligibility verification provider investigation and integration.
- Seniority and Activity calculation methodology with confidence.
- Percentile framework only when defensible data exists.
- Combined titles, history, Full/Simplified identity cards and trackable sharing.
- Privacy, consent, retention and uncertainty states.

**Exit:** Verified or clearly qualified results; share links; no unsupported identity claims.

## Phase 3 — Reward infrastructure

- TONBYT and BYT Points balances.
- Immutable reward ledger and event idempotency.
- Global 5% adjustment applied exactly once where specified.
- Admin reward configuration, effective dates, audit and reconciliation.
- Reward budget monitoring.

**Exit:** No duplicate credits under retries/concurrency; every balance change ledgered; no client-side balance mutation.

## Phase 4 — Core and engagement

- Six Core levels and qualification.
- Eight-hour cycles, boosts and 50% combined cap.
- Server-derived progress and collection.
- Auto-Claim Assistant.
- Seven-day check-ins, longer milestones, streak and grace-day logic.

**Exit:** Timing, rewards, caps and streak edge-case tests pass.

## Phase 5 — Tasks and community

- Task catalogue and configured reward rules.
- Submission, evidence, review and status lifecycle.
- Daily/one-time frequency enforcement.
- Challenges and moderation tools.

**Exit:** Verification and approval flows work; event IDs prevent repeat rewards.

## Phase 6 — Referrals and Founders

- Direct referral attribution and three qualification stages.
- 8% commission on eligible collected direct-referral Core earnings only.
- Referral milestones and dashboard.
- Founding Whitelist, qualification tiers, badges and campaign controls.
- Leaderboards and privacy-safe ranking display.

**Exit:** Attribution, commission exclusions, milestones and fraud cases tested.

## Phase 7 — Mystery Boxes

- Four tiers and BYT spending.
- Server-side secure selection, probability validation and outcome history.
- Atomic spend/prize transaction and admin controls.
- Inventory/limits and legal launch gate.

**Exit:** Probability totals validated; duplicate openings impossible; all outcomes auditable; legal approval obtained.

## Phase 8 — Admin completion

Build incrementally alongside earlier phases, then complete:
- User, reward, task, referral, Core, box and Founders management.
- Notifications and campaign controls.
- Analytics, exports, audit history, fraud queue and disputes.
- Global/per-feature emergency pause and configuration history.

**Exit:** Owner can operate routine platform functions without code or direct database edits; role tests pass.

## Phase 9 — Testing and launch

- Unit, integration, end-to-end, load and security testing.
- Telegram mobile/WebView compatibility.
- Reward concurrency, idempotency, referral and box probability tests.
- Backup/export and restore rehearsal.
- Privacy/legal review, monitoring, alerts and incident runbooks.
- Staged rollout and rollback plan.

**Exit:** Critical reward/security tests pass; recovery is demonstrated; no unverified feature is represented as live.

## Delivery discipline

- Work in small feature branches and reviewed pull requests.
- Keep `main` deployable; never deploy an unreviewed experiment to production.
- Update docs and migrations in the same change as the feature.
- Mark each feature as implemented, simulated or technically unverified.
- Do not silently change blueprint economics or product behaviour.
