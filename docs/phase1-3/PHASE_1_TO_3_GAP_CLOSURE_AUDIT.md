# TONBYT Phases 1–3 Gap-Closure Audit

**Audit date:** 5 December 2026  
**Branch:** `main`  
**Scope:** Non-owner-dependent implementation and automated verification work only.  
**Production:** No production Worker or database changes are authorized or recorded by this exercise.

## Executive disposition

This exercise closes two code-level gaps and corrects several contradictory documents. It does **not** declare Phases 1–3 complete.

| Phase | Disposition | What is now true | Remaining gate |
|---|---|---|---|
| 1 — Foundation | Implementation largely present; automated coverage strengthened | Telegram webhook secret validation, private `/start` and `/help`, Mini App link response, auth/session, onboarding and Admin foundations are in the repository. A dedicated `/help` webhook regression test has been added. | Owner's live Telegram-to-Mini-App journey and Admin role/login acceptance can be deferred to final manual acceptance. |
| 2 — Identity Discovery | Partially implemented; external identity proof remains blocked | Identity history/sharing, consent/revocation foundations, separate TONBYT participation, low-confidence ID estimator, and profile-footprint proxy are implemented. Estimator now refuses IDs outside observed anchors. | No validated Telegram registration-month source; no calibrated ID-estimator benchmark; no validated Telegram Activity methodology or representative cohort. |
| 3 — Reward infrastructure | Core ledger foundation exists; full Phase 3 exit not yet demonstrated | TONBYT/BYT balances, immutable reward rows, idempotency, and server-side ledger-backed credits are used by initial rewards, Core, check-ins and tasks. | Dedicated Phase 3 integration/concurrency/reconciliation acceptance, Admin reward configuration/effective dating, audit/reconciliation tooling and budget monitoring are not evidenced as complete. |

## Code-level changes made in this exercise

1. **Telegram ID estimator boundary safety**
   - Removed linear extrapolation below and above the observed reference-anchor range.
   - IDs outside the range now return `unavailable: outside_dataset_range`; no date or eligibility estimate is fabricated beyond observed anchors.
   - Updated unit tests to assert fail-closed behavior on both boundaries.
   - Updated the identity baseline and estimator documentation to match the implementation.

2. **Phase 1 bot help coverage**
   - Added an automated webhook test for private `/help`, including the help response and Mini App button.
   - Existing tests already cover invalid webhook secrets, `/start`, ignored non-private/unrelated commands and owner-only webhook registration.

3. **Eligibility documentation correction**
   - Removed stale four-month examples from the TDLib proof-of-concept document.
   - The documented owner-approved rule is now consistently three elapsed UTC calendar months: three months or older qualifies; less than three months does not.
   - The estimator remains explicitly low-confidence and uncalibrated; it is not described as Telegram-verified.

## Phase 1 — remaining non-owner-dependent checks

- Automated webhook tests cover secret rejection, private `/start`, private `/help`, and irrelevant/group updates.
- Telegram webhook registration has an owner-only Admin action and automated authorization/error tests.
- The bot's command path does not mark onboarding complete or bypass the Mini App's server-side authentication flow.
- Full authenticated Telegram WebView onboarding and real Admin login/role acceptance require the owner's live account and are intentionally deferred. No user physical testing was performed in this exercise.

## Phase 2 — unresolved evidence gates

- Telegram Bot API does not expose registration month/year. The TDLib first-contact metadata proposal remains an unvalidated technical hypothesis requiring a TONBYT-controlled Telegram test account and a lawful, privacy-reviewed experiment.
- The numeric Telegram ID estimator is an estimate from sparse public anchors. It has not been independently calibrated against known registration months; it must remain visibly estimated/low-confidence and must not be represented as proof.
- Telegram Activity cannot be inferred from TONBYT participation. The current public-profile-footprint proxy is a limited profile metadata proxy, not a validated measurement of Telegram usage. Keep its low-confidence/proxy description explicit and do not present population percentiles as real.
- No owner testing is needed to complete the documentation and automated logic already available. The missing native evidence and independent benchmark cannot honestly be fabricated by code-only tests.

## Phase 3 — gaps requiring engineering acceptance work

The repository contains a central reward ledger and wallet balances, but the Phase 3 roadmap exit criteria require stronger evidence than merely having ledger tables and reward-writing functions.

The following remain open until verified in code and automated tests:
- retry/concurrency safety across every reward-producing workflow, not only selected idempotent paths;
- a dedicated audit of the exact 5% adjustment rules and proof that each applicable reward is adjusted once and exceptions remain unchanged;
- owner/admin-configurable reward rules with effective dates and immutable change history;
- ledger-to-balance reconciliation, including detection of missing, duplicated or inconsistent postings;
- reward-budget monitoring and safe limits/alerts;
- a dedicated Phase 3 acceptance suite proving no client-side balance mutation and complete ledger coverage.

Do not invent reward values, budget limits, effective dates or configuration policy. Existing blueprint reward values and exceptions remain authoritative.

## Verification record

- Source-level review completed against current `main`.
- Existing latest CI before this gap-closure commit sequence passed typecheck, migrations/smoke, unit tests, builds and deployed development API smoke checks (run `47509957432`).
- This exercise adds regression tests and changes implementation. The new commits must pass their own CI run before these changes can be called verified.
- No live Telegram account, wallet, browser interaction, or physical device testing was performed.
- No production deployment or production database operation was performed.

## Next engineering order

1. Wait for and inspect CI for this gap-closure commit sequence.
2. Complete the Phase 3 reward audit and add automated reconciliation, concurrency and adjustment tests for every reward producer.
3. Close remaining Phase 1 automated gaps that can be covered without a real Telegram account.
4. Keep Phase 2 in a clearly pending/estimated state until a compliant native source and independent validation evidence exist.
5. Revisit only the owner-dependent live acceptance checks at final testing, as requested.
