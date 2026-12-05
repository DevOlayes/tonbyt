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
- **Phase 1:** Partially implemented, not declared complete. Telegram auth/session/profile foundations and separate Admin React app/auth/RBAC exist. The Admin login has been confirmed by the owner. The Mini App onboarding now introduces the blueprint's five required subjects and collects a display name. A Telegram `/start` and `/help` webhook handler is implemented with secret-token validation; an owner-only Admin control to inspect and register the webhook is deployed. The owner has now activated the webhook from the Admin dashboard and confirmed that the native Telegram bot chat successfully delivers the introduction message. This verifies webhook delivery and the `/start` introduction path; `/help` and the complete Telegram-to-Mini-App eligibility-first journey remain to be verified. Comprehensive testing is deferred by the owner until later development; basic CI/build/deployment checks continue.
- **Phase 2:** Partially implemented. The API reports Telegram Seniority/Activity as pending rather than fabricating them. TONBYT tenure and engagement history are explicitly separate platform-participation metrics. A Telegram numeric-ID fallback estimator is now implemented in the API and displayed in the Mini App with explicit low-confidence/un-calibrated labels; the three-month estimated eligibility check is enforced before onboarding. Direct Telegram registration-month verification is still not validated or integrated. Five Seniority and five Activity percentile bands plus all 25 deterministic combined-title combinations are implemented as pure logic; results remain withheld until valid cohort inputs exist. D1 identity history, consent, revocation, Full/Simplified share-link creation, click tracking and a privacy-safe teaser preview are implemented, but cannot issue a real identity card until a validated result is generated. Direct Telegram registration-month verification and a validated Telegram Activity estimator remain incomplete. Telegram's official documentation confirms that Bot API bots cannot access a user's last-seen/online status; MTProto exposes approximate status subject to privacy settings, while TDLib account registration month/year metadata is available only in the context of another user starting a chat. These facts rule out treating bot updates or one-time presence snapshots as a validated Telegram-wide activity measure. A dedicated, privacy-reviewed MTProto/TDLib service and longitudinal, consent-aware signal design would be required before these dimensions can be claimed as verified. No message-history surveillance or TONBYT engagement substitution is permitted.
- **Phase 3:** Reward infrastructure implementation and automated acceptance are complete. The central reward ledger, task reward ledger, wallet balances, idempotency guards, effective-dated initial reward policy versions, owner-protected reconciliation and monthly budget monitoring are implemented. CI passes with 19 test files / 91 tests and a Phase 3 SQL acceptance smoke. Development migrations 0031–0032 and Worker deployment succeeded. Budget ceilings remain intentionally unconfigured until the owner approves numeric limits; monitoring does not block rewards. See `docs/phase3/PHASE_3_ACCEPTANCE_AUDIT.md`.
- **Phase 4:** Core and engagement implementation is complete in development, including six levels, eight-hour cycles, boosts, 50% cap, Auto-Claim, check-ins, milestones and grace-day rules. Seven Admin-set Auto-Claim/boost duration values remain blank pending owner-approved values; live Telegram acceptance is deferred.
- **Phase 5:** Tasks and community implementation is complete in development, including manual review, automatic task rewards, social destination controls, channel membership verification, TON Connect proof, challenge campaigns and leaderboards. Real Telegram channel membership and wallet proof acceptance are deferred until the owner can perform live account/wallet checks.
- **Phases 6–8:** Referral qualification and commissions, Founders, Mystery Boxes, and the remaining full operational Admin modules are still future work. Existing scaffolding or event records must not be described as completed features.
- **Phase 9:** Comprehensive acceptance, security, Telegram/mobile, reward-integrity, backup and recovery testing remains deferred until the product is further developed, as directed by the owner.

### Explicit owner-approved deviations from blueprint recommendations

1. Cloudflare D1 instead of the blueprint's PostgreSQL recommendation.
2. Single Cloudflare Worker deployment and shared origin for Mini App, API and the separately built `/admin` React application.
3. Admin MFA/2FA excluded, despite the blueprint's default recommendation.

These decisions must remain visible in architecture documentation. Other product rules in the blueprint remain authoritative.

## Immediate Phase 1 / Phase 2 execution sequence — 4 December 2026

This execution sequence records the earlier Phase 1/2 work order and the product-owner clarification to the original age threshold. Its Phase 3 authorization note is historical and is superseded by the 5 December 2026 Phase 3 acceptance audit.

1. **Phase 2 technical gate — Telegram registration-month proof of concept.** Follow `docs/identity/TELEGRAM_REGISTRATION_VERIFICATION_POC.md`. Prove TDLib first-contact metadata availability, exact Telegram-ID binding, edge cases, security, and compliance before selecting it as the production source.
2. **Phase 2 fallback validation.** The local numeric-ID estimator is implemented using a MIT-declared open-source anchor dataset, with monotonic smoothing, no extrapolation, low-confidence labels, and an estimated three-month eligibility result. Remaining work: benchmark against independent known registration months and refresh anchors under a documented process. Until benchmarked, results remain explicitly estimated rather than Telegram-verified.
3. **Phase 2 Activity methodology.** Investigate only Telegram-native, legitimately accessible presence/profile signals. Define provenance, observation window, confidence and privacy limits. Do not use TONBYT platform participation as Telegram Activity.
4. **Phase 1 bot journey.** Implement the bot introduction and `/start` handling, then connect the bot to the eligibility-first journey specified in the Master Blueprint. Do not provide a route that allows an unverified user to bypass eligibility and enter normal onboarding.
5. **Phase 1/2 integration.** Implement the server-side minimum-three-month gate only after the verification source and month-boundary behavior are validated. Unavailable or contradictory evidence remains pending/further review.
6. **Phase 2 identity delivery.** Implement the five Seniority categories, five Activity categories, 25 combined titles, history, Full/Simplified cards and consent-based revocable sharing only after both dimensions have defensible inputs.
7. **Phase acceptance.** Run CI, build, API integration and security checks as each slice lands. Comprehensive manual/browser testing remains deferred as directed, but no phase is marked complete until its defined exit conditions are satisfied.

**Current action completed:** The registration verification proof-of-concept protocol is documented. A local Telegram-ID interpolation fallback, unit tests, API response, Mini App identity card, and estimated three-month onboarding gate have been added. The fallback is explicitly low-confidence and uncalibrated, refuses IDs outside the anchor range, and is not Telegram-verified. The five percentile bands and all 25 combined-title combinations are implemented. A Telegram bot `/start` and `/help` webhook handler is implemented with secret-token verification and automated tests; live webhook registration and the full Telegram-to-Mini-App user journey have been verified only to the extent recorded in Phase 1 audit documentation. Direct Telegram registration metadata remains the preferred source and is not yet validated.
