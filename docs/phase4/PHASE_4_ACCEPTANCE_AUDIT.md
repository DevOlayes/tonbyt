# Phase 4 Acceptance Audit

**Audit date:** 5 December 2026  
**Status:** OPEN — all implementation, database, regression, deployment, deployed API smoke, and dependency-security gates pass. Final closure requires product-owner economic decisions and an approved authenticated Telegram test identity.

## Scope

Phase 4 covers TONBYT Core progression, eight-hour cycles, boost calculation/caps, Auto-Claim, daily check-ins, streaks, grace days, and reward-ledger integration. Phase 4 is not marked complete until the required runtime journey and approved operational configuration are verified.

## Database audit

The `tonbyt-dev` D1 database was checked directly. Migrations `0001` through `0015` are recorded in `d1_migrations`, and the expected Phase 4 tables are present:

- `core_cycles`, `core_user_progress`, `core_boosts`, `core_auto_claims`, `core_settings`
- `checkin_state`, `daily_checkins`
- `reward_ledger`, `wallet_balances`, `activity_events`

Migration `0015_core_cycle_activated_event.sql` repairs a real schema/code mismatch: the server event union included `core_cycle_activated`, but the D1 `activity_events.event_type` CHECK constraint did not. The migration rebuilds the table while preserving existing rows and recreates both lookup indexes.

The seeded check-in schedule and Day 14/Day 30 milestone settings were verified. A fresh read-only query on 5 December confirmed all seven operational values remain blank: Auto-Claim prices for 1–4 days and boost durations for standard, strong, and special-event boosts. I also rechecked the TONBYT Master Project Blueprint in the Library: it specifies that Auto-Claim prices are to be set in Admin, but supplies no actual prices or Core boost-duration values. The Mystery Box section lists separate boost-prize durations; those are not specified as the Core boost configuration and must not be silently repurposed. These seven values therefore require explicit product-owner approval; they must not be guessed.

The same read-only check found zero user records and one active admin record in `tonbyt-dev`. No production or real-user data was changed during this audit.

## D1 integration smoke results

A temporary, uniquely named test user was created in the development database, exercised against the Phase 4 schema, and fully removed afterward. Results:

- Check-in batch created one daily check-in, one positive TONBYT ledger row, and a TONBYT balance of 95.
- A zero-valued BYT Points reward created neither a ledger row nor a wallet row, respecting the positive-amount ledger constraint.
- Check-in activity and Core progress incremented once; replaying the same idempotency key left the progress count at one.
- Core collection moved a completed cycle to `collected`, created exactly one TONBYT ledger row, credited 380 TONBYT, and recorded one collection event.
- Replaying the Auto-Claim purchase SQL debited BYT Points only once (500 to 400) and left exactly one active claim.
- The partial unique index rejected a second open Core cycle for the same user.
- The partial unique index rejected a second active Auto-Claim for the same user.
- The reward-ledger CHECK constraint rejected an amount of zero.
- The `core_cycle_activated` event type was accepted after migration 0015.
- Cleanup verification returned zero remaining audit users, cycles, check-ins, and ledger rows.

## Code and regression fixes

- Check-in event insertion and `core_user_progress.checkin_count` now commit in the same D1 batch as the check-in and reward credits.
- Check-in schedule presentation now marks the next unclaimed reward correctly across seven-day rollover and after a claim.
- Core cycle progress calculation is isolated and covered at pre-start, halfway, completion, and post-completion boundaries.
- Core collection uses the supplied clock consistently and guards against collecting a cycle whose idempotency ledger entry already exists.
- Core activation/collection events now commit in the same D1 batch as their corresponding cycle action.
- Auto-Claim price parsing rejects empty, fractional, negative, and otherwise invalid persisted values.
- Auto-Claim expiry checks use the operation's supplied clock; idempotency keys are checked against the owning user to prevent cross-user key collisions.
- Boost retries return persisted boost values and reject idempotency-key collisions across users.
- CI includes unauthenticated route checks for Phase 4 endpoints and dependency-audit reporting.

## Acceptance results

| Gate | Result | Evidence |
|---|---|---|
| TypeScript typecheck | PASS | CI run `47487235105` |
| Unit/regression tests | PASS | CI run `47487235105`: 15 test files, 70 tests |
| Mini App/Admin/API build | PASS | CI run `47487235105` |
| D1 migrations 0001–0015 | PASS | `d1_migrations` verified on `tonbyt-dev` |
| D1 schema/constraint/idempotency smoke | PASS | Temporary fixture test described above; fixture removed |
| Development Worker deployment and deployed API smoke | PASS | Worker version `dda72c93-0097-49f1-a359-d0b9cb5b2531`; deployed Phase 1 + Phase 4 smoke passed in CI runs `47486911639` and `47487235105` |
| Runtime authentication configuration presence | PASS | Worker bindings include `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `TELEGRAM_BOT_TOKEN`, and `TELEGRAM_WEBHOOK_SECRET`; smoke endpoints return configured-auth response codes. Secret values were not read. |
| Full authenticated Core/check-in journey | NOT RUN | D1 currently has zero users; no approved Telegram test account/session was available. No live reward mutation was attempted. |
| Auto-Claim/boost operational configuration | BLOCKED | All four Auto-Claim price settings and all three boost-duration settings are blank in live D1. Product-owner approval is required. |
| Dependency advisory triage | PASS | Upgraded direct Vitest dependency to pinned 5.1.2. CI run `47487235105` reports `npm audit`: 0 vulnerabilities; typecheck, all 70 tests, and builds pass. |

## Dependency security remediation

The API's direct Vitest dependency was pinned to `5.1.2` in `apps/api/package.json`. The resulting CI run installed the updated toolchain and reported zero npm vulnerabilities (0 info, low, moderate, high, or critical). All 70 tests across 15 files passed under Vitest 5.1.2; all workspace typechecks and Mini App/Admin builds also passed.

## Deployment and smoke evidence

The `tonbyt-api-dev` Worker was deployed from `main` commit `60fe804c12f3c974fa317755085c90c7a7d1a774`, as version `dda72c93-0097-49f1-a359-d0b9cb5b2531` (100% traffic). Cloudflare Workers Builds completed successfully, confirmed no D1 migrations remained to apply, uploaded the Worker and static assets, and deployed the scheduled trigger. The deployed smoke path was corrected from the nonexistent `/api/checkins/summary` to the implemented `/api/checkins/calendar`.

The Vitest security-remediation commit is `e57a9a51e5f473449aeea68c6551e42769d9c3a7`. CI run `47487235105` passed both validation and deployed Phase 1 + Phase 4 API smoke jobs, including all 70 tests under Vitest 5.1.2 and a zero-vulnerability npm audit. This dependency-only change does not alter deployed Worker application code.

## Phase 5/6 dependencies

The Core event-counter infrastructure supports `task_completed` and `referral_qualified`, but the actual task-completion and verified-direct-referral producers are not implemented. These are planned Phase 5/6 workflows and remain explicitly deferred; they are not represented as completed Phase 4 functionality. Levels requiring those events cannot be accepted end-to-end until those producers exist.

## Required to close Phase 4

1. Obtain product-owner-approved values for Auto-Claim prices (1, 2, 3, and 4 days) and boost durations (standard, strong, and special-event, in hours), then configure them in Admin.
2. Run the authenticated end-to-end journey on an approved development Telegram test account: check-in, streak/milestone rewards, Core activation/collection, boost cap, and Auto-Claim. The test must use a disposable/approved account and verify cleanup or explicitly document retained test records.
3. Keep task/referral level thresholds marked as Phase 5/6 dependencies until their real server-side event producers are implemented and tested.

**Decision:** Phase 4 remains OPEN and must not be marked accepted yet. Database integrity, code regression, development deployment, deployed API smoke, and npm security gates now pass. The only remaining Phase 4 closure gates are: (a) product-owner approval and Admin configuration of the seven missing economic values; and (b) an approved development Telegram test account/session to execute the full authenticated journey and verify resulting ledger/balance changes. The blueprint does not contain those seven values, and the development database currently has no user accounts. I have not invented economic terms, weakened authentication, or created a fabricated user journey to force a PASS. Phase 5/6 task/referral producers remain deferred dependencies, not silently accepted as implemented.
