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
| Phase 3 — Reward infrastructure | **Implementation and automated acceptance complete** | Effective-dated initial reward policy, immutable policy history, wallet reconciliation, monthly budget monitoring, combined reward history and SQL idempotency/uniqueness acceptance are implemented. | Only owner-approved numeric budget limits or future policy values remain optional configuration; no personal physical testing is required for engineering closure. |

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

## Phase 3 — engineering closure

Phase 3 implementation and automated acceptance are now complete. See `docs/phase3/PHASE_3_ACCEPTANCE_AUDIT.md`.

- Owner-protected effective-dated initial reward policy versions with append-only database enforcement and blueprint defaults as fallback.
- Read-only wallet reconciliation across central reward credits, task reward credits and Auto-Claim BYT Points spending.
- Owner-configurable monthly gross-issuance monitoring for both currencies. Limits are intentionally unconfigured until approved values are supplied; monitoring does not block rewards.
- Reward history now includes task credits.
- SQL acceptance covers idempotent initial-reward replay, balance reconciliation, Core one-open-cycle uniqueness and one daily check-in per user/date.
- Existing Phase 4/5 suites continue to cover Core, check-in, task review, task idempotency and challenge reward flows.

No payout values or budget limits were invented, and no existing user balance was changed.

## Verification record

- Source-level review completed against current `main`.
- Current acceptance commit `1689e9678175d532f3fe689e92125a2b3d2cf805` passed CI run `47512912114`: typecheck, local D1 migrations, Phase 3 SQL acceptance, Phase 5 SQL smoke, 19 test files / 91 tests, and Mini App/Admin builds. The deployed development smoke job also passed.
- This exercise adds regression tests and changes implementation. The new commits must pass their own CI run before these changes can be called verified.
- No live Telegram account, wallet, browser interaction, or physical device testing was performed.
- Development-only deployment applied migrations `0031` and `0032` to `tonbyt-dev` and deployed Worker version `4fceaac0-21d6-4c22-9513-167cd74fb390`. No production Worker or production database operation was performed.

## Remaining work outside Phase 3

1. Close the remaining Phase 1 automated gaps that can be covered without a real Telegram account; defer live Telegram-to-Mini-App and Admin acceptance to final testing.
2. Keep Phase 2 in a clearly pending/estimated state until a compliant native source and independent validation evidence exist.
3. Proceed to Phase 6 only after choosing whether to close any Phase 1/2 engineering blockers first; Phase 3 no longer blocks the roadmap.
