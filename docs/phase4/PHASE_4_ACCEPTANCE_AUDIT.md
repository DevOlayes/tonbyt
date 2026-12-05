# Phase 4 Acceptance Audit

**Audit date:** 5 December 2026  
**Status:** OPEN — database, code-level regression, deployment, and deployed API smoke gates pass; full authenticated/economic acceptance remains pending.

## Scope

Phase 4 covers TONBYT Core progression, eight-hour cycles, boost calculation/caps, Auto-Claim, daily check-ins, streaks, grace days, and reward-ledger integration. This audit deliberately does not mark Phase 4 complete while required runtime and upstream event integrations remain unverified.

## Database audit

The `tonbyt-dev` D1 database was checked directly. Migrations `0001` through `0015` are recorded in `d1_migrations`, and the expected Phase 4 tables are present:

- `core_cycles`, `core_user_progress`, `core_boosts`, `core_auto_claims`, `core_settings`
- `checkin_state`, `daily_checkins`
- `reward_ledger`, `wallet_balances`, `activity_events`

Migration `0015_core_cycle_activated_event.sql` repairs a real schema/code mismatch: the server event union included `core_cycle_activated`, but the D1 `activity_events.event_type` CHECK constraint did not. The migration rebuilds the table while preserving existing rows and recreates both lookup indexes.

The seeded check-in schedule and Day 14/Day 30 milestone settings were verified in D1. Auto-Claim prices and boost durations remain intentionally blank; they must be configured by an authorised admin before purchases or boost grants can succeed.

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

- Check-in event insertion and `core_user_progress.checkin_count` now commit in the same D1 batch as the check-in and reward credits. This removes the failure window where a claimed reward could persist without its Core progression event.
- Check-in schedule presentation now marks the next unclaimed reward correctly across seven-day rollover and after a claim.
- Core cycle progress calculation is isolated and covered at pre-start, halfway, completion, and post-completion boundaries.
- Core collection uses the supplied clock consistently and guards against collecting a cycle whose idempotency ledger entry already exists.
- Core activation/collection events now commit in the same D1 batch as their corresponding cycle action.
- Auto-Claim price parsing rejects empty, fractional, negative, and otherwise invalid persisted values.
- Auto-Claim expiry checks use the operation's supplied clock; idempotency keys are checked against the owning user to prevent cross-user key collisions.
- Boost retries return the persisted boost values and reject idempotency-key collisions across users.
- CI now includes unauthenticated route checks for Phase 4 endpoints and prints dependency-audit findings for triage.

## Acceptance results

| Gate | Result | Evidence |
|---|---|---|
| TypeScript typecheck | PASS | CI run `47464077425` and later validation jobs |
| Unit/regression tests | PASS | CI run `47464077425` and later validation jobs |
| Mini App/Admin/API build | PASS | CI run `47464077425` and later validation jobs |
| D1 migrations 0001–0015 | PASS | `d1_migrations` verified on `tonbyt-dev` |
| D1 schema/constraint/idempotency smoke | PASS | Temporary fixture test described above; fixture removed |
| Deployed Phase 4 API smoke | PASS | Worker deployed to development as version `dda72c93-0097-49f1-a359-d0b9cb5b2531`; CI run `47486911639` passed Phase 1 + Phase 4 deployed route/auth smoke checks. The smoke route was corrected from the nonexistent `/api/checkins/summary` to the implemented `/api/checkins/calendar`. |
| Full authenticated Core/check-in journey | NOT RUN | Development D1 has no user records/test session; no real-user reward mutation was attempted |
| Task/referral progression producers | NOT IMPLEMENTED | No task-completion or verified-referral producer/workflow is present yet; those belong to the planned Phase 5/6 work |
| Auto-Claim/boost operational configuration | PENDING | Admin price and duration settings are blank; product-owner values are required |
| Dependency advisory triage | PENDING | `npm audit` reports 1 moderate and 2 critical vulnerabilities in `@vitest/mocker`, `tinypool`, and direct dependency `vitest`; automated remediation proposes a major Vitest 5.1.2 upgrade, which needs separate validation |

## Why Phase 4 remains open

The `tonbyt-api-dev` Worker is now deployed from `main` commit `60fe804c12f3c974fa317755085c90c7a7d1a774`, as version `dda72c93-0097-49f1-a359-d0b9cb5b2531` (100% traffic). Cloudflare Workers Builds completed successfully, confirmed that no D1 migrations remained to apply, uploaded the Worker and static assets, and deployed the scheduled trigger. The first smoke rerun exposed a test-path typo (`/api/checkins/summary`); the implemented route is `/api/checkins/calendar`. I corrected the smoke test, redeployed the updated `main` commit, and the latest CI run `47486911639` passed both validation and deployed Phase 1 + Phase 4 API smoke jobs.

Additionally, Core levels above the check-in-only thresholds depend on qualifying task and verified direct-referral events. The event counter infrastructure exists, but the corresponding Phase 5 task and Phase 6 referral workflows are not implemented. Those thresholds therefore cannot yet be accepted end-to-end.

## Required to close Phase 4

1. Deployment to the **development** Worker and deployed Phase 4 smoke checks are complete and passing.
2. Configure approved Auto-Claim prices and boost durations in Admin; do not invent economic values.
3. Complete an authenticated end-to-end test using an approved test account, covering check-in, streak/milestone rewards, Core activation/collection, boost cap, and Auto-Claim.
4. Triage and resolve the reported npm advisories.
5. Keep task/referral level thresholds marked as dependent on Phase 5/6 until their real server-side event producers are implemented and tested.

**Decision:** Phase 4 remains OPEN. The development Worker deployment and deployed route/auth smoke gate now pass. Closure still requires approved Auto-Claim/boost configuration, a full authenticated end-to-end test, and dependency advisory triage. Task/referral progression producers remain Phase 5/6 dependencies.
