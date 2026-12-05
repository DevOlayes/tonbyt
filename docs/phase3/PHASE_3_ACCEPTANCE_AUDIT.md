# TONBYT Phase 3 — Reward Infrastructure Acceptance Audit

**Audit date:** 5 December 2026  
**Branch:** `main`  
**Status:** IMPLEMENTATION COMPLETE; automated CI and development deployment checks passed.  
**Production:** Unchanged. All remote migration and Worker operations in this audit targeted development resources only.

## Executive result

Phase 3's remaining non-owner-dependent engineering work has been implemented and verified. The reward system now has:
- ledger-to-wallet reconciliation across all current reward-credit sources and Auto-Claim BYT Points spends;
- owner-protected monthly issuance-budget monitoring and configuration;
- append-only, effective-dated overrides for the two initial onboarding/identity reward types, with existing blueprint amounts retained as fallback;
- reward history that includes task credits, not just the central reward ledger;
- database-level idempotency/uniqueness acceptance coverage for initial rewards, Core open cycles and daily check-ins;
- CI coverage for reward reconciliation, budget monitoring, policy versioning, reward calculations and deployed route protection.

No reward amounts, budget ceilings, or policy changes were invented or applied to existing users. Monthly budgets remain unconfigured until the owner supplies approved limits. Budget monitoring is observational and does not block reward issuance.

## Implemented

### 1. Wallet reconciliation

New module: `apps/api/src/reward-audit.ts`

The reconciliation model computes expected balances from:
- `reward_ledger`: onboarding, identity discovery, Core cycle, daily check-in, check-in milestone and special challenge credits;
- `task_reward_ledger`: manual and automatic community/task credits;
- `core_auto_claims`: BYT Points cost recorded as a debit.

It compares the resulting expected amount against `wallet_balances`, reports per-currency totals and identifies user/currency mismatches. The endpoint is read-only and owner/audit-permission protected:

- `GET /api/admin/rewards/reconciliation`

The endpoint never repairs or silently changes balances. A mismatch is surfaced for investigation.

### 2. Monthly reward budget monitoring

Migration `0031_phase3_reward_budgets.sql` creates one monthly limit per currency. New endpoints:

- `GET /api/admin/rewards/budgets`
- `PUT /api/admin/rewards/budgets`

The report sums gross reward issuance from both reward ledgers for the current UTC month and compares it with an optional owner-configured limit. It reports issued amounts, entry counts, remaining amount, utilization and status.

Both currencies are intentionally `unconfigured` until approved limits are entered. No arbitrary ceiling or warning percentage was added. The feature is monitoring-only; it does not reject payouts.

### 3. Effective-dated initial reward policy

Migration `0032_phase3_reward_policy_versions.sql` creates append-only policy versions for:
- `onboarding_completed`
- `identity_discovery_completed`

Database triggers prevent updating or deleting historical versions; a unique index prevents duplicate effective-start versions for a reward type/currency pair.

Owner-protected endpoints:
- `GET /api/admin/rewards/policies`
- `POST /api/admin/rewards/policies`

When an active version exists, initial reward issuance uses its amount. Otherwise the existing blueprint-derived defaults remain:
- onboarding: 48 TONBYT;
- identity discovery: 238 TONBYT and 24 BYT Points.

These are the existing final credited values; the global 5% adjustment is not applied a second time. Policy creation is audited. New policy versions affect future credits only; existing idempotent credits are not rewritten.

### 4. Complete reward history

`getRewardSummary` now combines the central reward ledger and task reward ledger. Users can see their task credits in the same reward history instead of having those credits omitted from the summary.

### 5. Reward calculation and idempotency

The existing task reward calculation tests continue to verify:
- the global 5% adjustment and whole-unit rounding;
- normal task reward values;
- exceptional reproduced-bug-report bonus limits;
- the adjustment being applied once to the combined eligible amount;
- rejection of invalid or unauthorized exceptional bonuses.

The new SQL acceptance smoke verifies:
- duplicate initial-reward idempotency keys do not double-credit the wallet;
- task reward credits are included in reconciliation;
- Auto-Claim BYT Points spending is subtracted from expected balances;
- Core permits only one open cycle per user;
- daily check-ins permit only one claim per user/UTC date;
- reward budget defaults exist without inventing numeric limits;
- reconciliation matches the fixture wallet balances.

Existing Phase 4/5 CI coverage continues to exercise Core collection, check-ins, automatic task reward replay, task review and challenge reward-ledger behavior.

## Verification

Latest CI run for the current acceptance commit:
- Run: `47512912114`
- Result: **SUCCESS**
- TypeScript typecheck: passed
- D1 migrations and Phase 5 SQL smoke: passed
- Phase 3 reward acceptance SQL smoke: passed
- Unit tests: **19 test files, 91 tests passed**
- Mini App and Admin production builds: passed
- Deployed development API smoke checks: passed, including authentication protection for the new reward Admin endpoints.

Development deployment:
- Worker: `tonbyt-api-dev`
- Worker version: `4fceaac0-21d6-4c22-9513-167cd74fb390`
- Cloudflare build: `0b2a2215-1ee5-414d-a2c5-3a6d060ee035`
- D1 migrations `0031` and `0032`: applied successfully to `tonbyt-dev`.
- Production Worker and production database: not touched.

## Owner-dependent operational items

These are not code or automated-test blockers and do not require personal physical testing to finish the engineering work:
- Enter monthly reward budget limits only when the owner has approved the actual TONBYT and BYT Points limits.
- Add future reward-policy versions only when the owner has approved the exact reward values and effective dates.
- Review any real reconciliation mismatch if/when live users and transactions exist.

No owner input is required to keep the current defaults operating. An unconfigured monthly budget is explicitly reported as such; it is not treated as a failure.

## Phase 3 disposition

**Phase 3 engineering and automated acceptance: COMPLETE.**

The remaining owner-controlled configuration is optional until approved values are available. Real Telegram-user acceptance and any physical-device testing remain deferred to the final product acceptance phase, as requested.
