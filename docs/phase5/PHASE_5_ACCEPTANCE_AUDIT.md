# Phase 5 — Tasks and Community Acceptance Audit

**Scope:** TONBYT Phase 5 from the master project blueprint.  
**Environment:** Development Worker `tonbyt-api-dev` and D1 database `tonbyt-dev`.  
**Production:** No production Worker or production database was changed.

## Implemented

### Task catalogue and reward rules
- Getting Started, daily engagement, community, and sharing tasks are seeded from the blueprint.
- Task lifecycle supports Available, Started, Submitted, Under review, Approved, Reward credited, and Rejected.
- Rejections retain a moderator reason; a member can resubmit after rejection.
- One-time and daily limits are enforced server-side.
- Task reward credits use unique ledger idempotency keys and wallet-balance updates conditioned on a newly inserted ledger row.
- The global 5% reward reduction is applied once to task credits, with whole-unit rounding. The 8% referral commission and non-reward prices/requirements are not altered.
- Onboarding and identity task catalogue amounts remain visible, while their task reward amounts in the database are zero to prevent paying the same onboarding/identity reward twice.
- Daily Core activation and collection task bonuses are separate from the Core cycle reward and are limited to one task bonus per user per day.

### TON Connect wallet task
- The Mini App now uses the official `@tonconnect/ui-react` wallet picker. The Worker serves a host-aware TON Connect manifest with public cross-origin access and a 180×180 PNG app icon, so the manifest points at the active app origin rather than a hard-coded development hostname.
- The picker uses the current TON Connect wallet registry rather than a hard-coded wallet list. The registry currently includes Keeper, Gram Wallet, WALTS (listed in the official registry as Walt), Telegram, and other registered TON Connect wallets.
- The member connects a wallet, then submits the displayed wallet address and wallet-app name for Admin review.
- The task remains manually reviewed. A browser-side connection event is not represented as server-verified cryptographic proof; no automatic wallet reward is issued merely because the client reports a connection.
- The task reward is credited only after an authorized Admin approves the submission.

### Tracked referral invitation sharing
- Each member can create a unique Telegram deep link using the bot's `/start ref_<token>` payload.
- Only a SHA-256 hash of the random token is stored in D1; the raw token is returned once to the member.
- The webhook records unique Telegram visitors, ignores self-clicks, and ignores duplicate visits from the same Telegram account. Click insertion and count updates are batched atomically; reward and activity processing are retried idempotently on webhook redelivery.
- The first unique visit completes the one-time referral-sharing task and invokes the idempotent reward ledger.
- This Phase 5 feature tracks invitation clicks only. It does not pay referral commissions or qualify direct referrals; the 8% commission and referral-stage logic remain Phase 6 work.

### Social tasks and Admin review
- Admin controls exist for the official Telegram channel, Telegram group, Instagram, YouTube, and TikTok destinations.
- Social tasks stay disabled and hidden until an authorized Admin supplies a valid HTTPS destination and enables them.
- External follows are manually reviewed; the app does not claim that Telegram/Instagram/YouTube/TikTok follow status is automatically verified.
- X/Twitter is not included in the initial release.
- The review centre supports approval/rejection and the optional exceptional reproduced-bug award, capped at the blueprint's 950 TONBYT and 143 BYT Points total original reward limits before the global reduction.

## Database migrations

Development D1 reports migrations **0001–0024** applied in sequence, including:
- 0016–0018: Phase 5 tasks, social tasks, and duplicate-payout safety.
- 0019–0020: wallet and referral-sharing gates before the required integrations existed.
- 0021: tracked referral invitation links and unique Telegram click attribution.
- 0022: TON Connect wallet task enabled with manual verification.
- 0023: wallet task instructions aligned with the current official TON Connect registry.
- 0024: wallet task wording explicitly names Keeper, Gram Wallet, WALTS (registry label: Walt), Telegram, and other dynamically listed compatible wallets.

The two original gates are therefore superseded by working implementations; both tasks are enabled in development with the correct verification modes. Migration 0024 was applied directly to the development D1 database and its applied row and updated task copy were read back successfully.

## Verification performed

- Development D1 migration table queried directly: migrations 0001–0024 are present with applied timestamps, including the newly applied wallet-name migration.
- Development D1 task rows queried directly:
  - `connect_ton_wallet`: enabled, manual verification, 95 original TONBYT reward.
  - `first_referral_share`: enabled, automatic tracked-click verification, 48 original TONBYT reward.
- Development D1 social-task rows queried directly: channel, group, Instagram, YouTube, and TikTok all remain disabled with no destination URL until owner configuration.
- Task catalogue SQL executed against development D1 successfully and returned the expected task rows, including the wallet and referral tasks.
- CI includes a local D1 migration/reward-review smoke test. It applies all migrations and checks manual approval credit, duplicate approval idempotency, daily task duplicate protection, tracked referral click uniqueness, and expected wallet totals.
- CI run `47499964408` completed successfully: TypeScript checks, local D1 migrations and reward/review smoke, unit tests, production build, and deployed API smoke checks all passed.
- Deployed development API smoke checks passed: task routes, wallet task routes, referral-link route, Admin review/social routes, TON Connect manifest, icon, Core/check-in routes, and existing auth boundaries.
- Development Worker deployment completed successfully; deployed version: `9a740296-904a-4a58-94fc-f4570cf298a9`.
- Dependency audit on the successful CI run reported zero vulnerabilities.

## Boundaries and launch decision

- The development build is deployed and automated acceptance checks pass.
- A real Telegram member session and a live wallet-app handoff were not simulated with a real person's account. The wallet task is intentionally Admin-reviewed; the first real Keeper/Gram Wallet/Walt/Telegram Wallet connection still needs a human acceptance pass inside Telegram.
- No production deployment was made. Phase 5 development implementation and automated verification are complete; production launch remains subject to the normal owner-controlled launch checklist and live Telegram/wallet acceptance.
