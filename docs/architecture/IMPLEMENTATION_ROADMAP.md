# TONBYT Implementation Roadmap

**Status:** Phased delivery plan aligned to the Master Project Blueprint.  
**Release rule:** No phase is complete until its acceptance tests pass.

## Phase 0 — Engineering foundation
- Review architecture, D1 schema, API outline, dependencies and risks.
- Create monorepo structure and shared TypeScript conventions.
- Configure Wrangler, local D1 and migration workflow.
- Set up CI checks, type checks and tests.
- Establish development/staging/production configuration boundaries.
- Define design tokens and shared UI foundations from TONBYT 2; use TONBYT 1 as feel/reference only.

**Exit:** Reviewed architecture; clean repository; reproducible local setup; CI green.

## Phase 1 — Foundation
- Telegram Bot entry and Mini App shell.
- Server-side Telegram init-data validation and seven-day signed session lifecycle.
- D1 user profile synchronisation and first-run display-name onboarding.
- Separate Admin web app with password login, eight-hour signed sessions and role-based access (owner, admin, support, viewer).
- Admin MFA is explicitly excluded by product-owner instruction.
- D1 migrations for profile and Admin identity/audit foundations.
- API health endpoint, structured request/error logging, feature flags and consistent error responses.
- Single Cloudflare Worker deployment containing the Mini App at `/`, Admin at `/admin`, and API routes under `/api/*`.
- Secure secret provisioning and deployment configuration.

**Exit:** Live HTTPS Worker URL serving the Mini App at `/` and Admin at `/admin`; verified Telegram login and onboarding; secure Admin login and role enforcement; CI and deployment green; Phase 1 security/acceptance tests pass.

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
- Code changes are committed directly to main as requested; no pull-request workflow.
- Keep CI green and deploy from main.
- Update docs and migrations with the feature.
- Mark each feature as implemented, simulated or technically unverified.
- Do not silently change blueprint economics or product behaviour.
