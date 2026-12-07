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
- D1 user profile synchronisation and short blueprint-aligned onboarding: introduce TONBYT, Telegram Identity Discovery, TONBYT Core, TONBYT and BYT Points, and referrals; collect the user's display name as part of that flow.
- Separate Admin web app with password login, eight-hour signed sessions and role-based access (owner, admin, support, viewer).
- Admin MFA is explicitly excluded by product-owner instruction.
- D1 migrations for profile and Admin identity/audit foundations.
- API health endpoint, structured request/error logging, feature flags and consistent error responses.
- Single Cloudflare Worker deployment containing the Mini App at `/`, Admin at `/admin`, and API routes under `/api/*`.
- Secure secret provisioning and deployment configuration.

**Exit:** Live HTTPS Worker URL serving the Mini App at `/` and Admin at `/admin`; verified Telegram login and onboarding; secure Admin login and role enforcement; CI and deployment green; Phase 1 security/acceptance tests pass.

## Phase 2 — Identity Discovery
- Enforce the product-owner-confirmed minimum-three-month Telegram account eligibility requirement using a compliant, validated source; accounts at three months or older qualify, and accounts younger than three months do not.
- Telegram Seniority verification and Telegram Activity estimation methodology with confidence/provenance. Do not substitute TONBYT tenure or TONBYT participation for either Telegram identity dimension.
- Track TONBYT tenure and platform participation separately from Telegram Identity Discovery.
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


## Current blueprint-alignment status — 5 December 2026

This is a status correction, not a change to the Master Project Blueprint.

- **Phase 0:** Monorepo, TypeScript workspaces, Worker/D1 setup, migrations, and CI are present. D1 is the owner's explicit choice in place of the blueprint's PostgreSQL recommendation; reassess only if D1 limits are demonstrated.
- **Phase 1:** Owner-accepted complete for development. Telegram auth/session/profile foundations, onboarding, separate Admin application/auth/RBAC, Worker routing and bot entry are implemented. Automated CI/build/deployment checks continue. Physical Telegram journey checks are deferred to the owner's final product testing and do not block phase progression; they are not claimed as already performed.
- **Phase 2:** Owner-accepted complete as the blueprint's estimation-based Identity Discovery experience. Seniority and Activity use the agreed estimation patterns, five categories per dimension and 25 combined titles; percentile bands are design thresholds, not measured Telegram population statistics. Telegram numeric-ID age estimation remains explicitly low-confidence and labelled as an estimate. TONBYT tenure/participation remain separate from Telegram identity dimensions. Identity history, consent/revocation, Full/Simplified sharing and privacy-safe previews are implemented. Physical/user acceptance is deferred to final testing as directed. No message-history surveillance or unsupported verified-identity claims are permitted.
- **Phase 3:** Reward infrastructure implementation and automated acceptance are complete. The central reward ledger, task reward ledger, wallet balances, idempotency guards, effective-dated initial reward policy versions, owner-protected reconciliation and monthly budget monitoring are implemented. CI passes with 19 test files / 91 tests and a Phase 3 SQL acceptance smoke. Development migrations 0031–0032 and Worker deployment succeeded. Budget ceilings remain intentionally unconfigured until the owner approves numeric limits; monitoring does not block rewards. See `docs/phase3/PHASE_3_ACCEPTANCE_AUDIT.md`.
- **Phase 4:** Core and engagement implementation is complete in development, including six levels, eight-hour cycles, boosts, 50% cap, Auto-Claim, check-ins, milestones and grace-day rules. Seven Admin-set Auto-Claim/boost duration values remain blank pending owner-approved values; live Telegram acceptance is deferred.
- **Phase 5:** Tasks and community implementation is complete in development, including manual review, automatic task rewards, social destination controls, channel membership verification, TON Connect proof, challenge campaigns and leaderboards. Real Telegram channel membership and wallet proof acceptance are deferred until the owner can perform live account/wallet checks.
- **Phase 6:** Referrals and Founders implementation is complete in development. Direct one-level attribution, three qualification stages, 8% eligible collected-Core commission, milestone rewards, referral dashboard/weekly leaderboard, Founders tiers/requirements/reviews, campaign controls, Admin review and eligible-list export are implemented. Automated tests and deployed development API smoke passed. Campaign remains closed until the owner confirms dates and activates it. See `docs/phase6/PHASE_6_ACCEPTANCE_AUDIT.md`.
- **Phase 7:** Mystery Boxes implementation is complete in development. Migrations 0035–0036 provide the four named tiers (Spark Vault, Pulse Vault, Orbit Vault, Nova Vault), exact probabilities, 5%-adjusted prize ranges, fixed boosts, owner-configurable optional daily limits, opening history and ledger support. The Mini App presents boxes inside Tasks; backend uses secure server-side selection, atomic BYT Points spending, idempotent opening records and TONBYT prize credits. Owner-protected Admin configuration and opening-inspection APIs are live. CI unit/type/migration/acceptance/build checks and deployed authentication smoke checks passed. All tiers remain disabled until legal review is recorded and the owner enables them. Full visual Admin controls remain part of Phase 8. See `docs/phase7/PHASE_7_ACCEPTANCE_AUDIT.md`.
- **Phase 8:** Complete and closed for development on 7 December 2026. Admin controls, emergency pause, configuration/audit history, user detail/export, date-window analytics, support/dispute intake and handling, administrator lifecycle/role editing/access reviews, owner-controlled notification campaigns and audited batch delivery, and review-only automated risk signals are implemented. CI run 635 passed all 121 unit tests, TypeScript, Phases 5–8 D1 SQL acceptance, and deployment build. Development migrations 0039–0042 are verified on `tonbyt-dev`; the development Worker was deployed and its Phase 8 protected-endpoint smoke checks passed. No production changes or real Telegram campaign messages were made. See `docs/phase8/PHASE_8_ACCEPTANCE_AUDIT.md`.
- **Phase 9:** Comprehensive acceptance, security, Telegram/mobile, reward-integrity, backup and recovery testing remains deferred until the product is further developed, as directed by the owner.

### Explicit owner-approved deviations from blueprint recommendations

1. Cloudflare D1 instead of the blueprint's PostgreSQL recommendation.
2. Single Cloudflare Worker deployment and shared origin for Mini App, API and the separately built `/admin` React application.
3. Admin MFA/2FA excluded, despite the blueprint's default recommendation.

These decisions must remain visible in architecture documentation. Other product rules in the blueprint remain authoritative.

## Current execution position — 7 December 2026

Phases 1–8 are closed for development by the agreed acceptance rules. Phase 8's full CI suite (121 unit tests, TypeScript, ordered D1 migration/acceptance, deployment build) and development Worker deployment/protected-endpoint smoke checks passed. Phase 7 remains disabled for live use until legal review is recorded and an owner enables the tiers. The next phase is **Phase 9 — comprehensive testing, security, integration and production-readiness**. Physical Telegram/mobile, visual and live-recipient testing remains with the owner after Phase 9, as agreed.
