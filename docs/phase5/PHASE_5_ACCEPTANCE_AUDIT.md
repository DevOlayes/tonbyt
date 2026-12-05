# Phase 5 — Tasks and Community Acceptance Audit

**Specification:** TONBYT Master Project Blueprint, Sections 10, 14, 15, 19, 22, 23, 26 and Phase 5 in Section 25.  
**Environment:** Development Worker `tonbyt-api-dev` and D1 database `tonbyt-dev`.  
**Production:** No production Worker or production database was changed.

## Implemented in the repository

### Task catalogue, rewards and review
- Getting Started, Daily Engagement, Community and Sharing task records are seeded.
- Task statuses support Available, Started, Submitted, Under review, Approved, Reward credited and Rejected.
- Manual submissions support moderator review and rejection reasons.
- One-time and daily limits are enforced server-side.
- Reward credits use unique idempotency keys and ledger-backed wallet balance updates.
- The 5% reduction is applied once to task rewards using whole-unit rounding.
- Onboarding and identity-discovery task rows display their blueprint rewards without paying those rewards a second time.
- Daily Core activation and collection bonuses are separate from Core cycle earnings and limited to one task bonus per day.
- Exceptional reproduced-bug-report bonuses are constrained by the blueprint maximums.

### TON Connect
- The Mini App uses the official `@tonconnect/ui-react` wallet picker.
- The Worker serves a host-aware manifest and a PNG app icon with cross-origin access for wallet clients.
- The frontend now submits a connection event automatically and the API calls the idempotent automatic-task reward path.
- Migration 0025 changes the wallet task to automatic verification. Its configured reward is 95 original TONBYT; after the global reduction, the expected credit is 90 TONBYT.
- A regression assertion now covers the 90 TONBYT calculation and the D1 smoke test is being updated to cover one-time wallet credit.

**Security qualification:** The current endpoint accepts the wallet address and app name reported by the authenticated Mini App. It does not yet verify a TON Connect `ton_proof` signature server-side. A browser-reported connection is therefore not cryptographic proof of wallet control. Before treating this integration as fraud-resistant or launch-ready, add a server-issued nonce and server-side `ton_proof` verification, including domain, timestamp, network, address/state-init and one-time nonce checks. Official protocol guidance: https://docs.ton.org/applications/ton-connect/how-to/ton-proof.

### Tracked sharing
- Referral invitation links use random tokens; only SHA-256 token hashes are stored.
- The Telegram webhook records unique visitors, excludes self-clicks, and makes duplicate webhook delivery/reward processing idempotent.
- This Phase 5 share task records tracked invitation visits only. Referral qualification, stages and the 8% commission remain Phase 6.

### Social tasks
- Admin settings exist for Telegram channel, Telegram group, Instagram, YouTube and TikTok.
- Social tasks remain disabled and hidden until an authorized Admin configures a valid HTTPS destination.
- Social follows are manually reviewed; the app does not claim automatic verification.
- X/Twitter is excluded from the initial release.

## Blueprint gaps still open

### Special challenge subsystem — NOT IMPLEMENTED
The blueprint calls for weekly, monthly, seasonal, limited-time and founding-member challenges; objective counts; date windows; one featured challenge; verified objective completion; once-per-challenge rewards; and the following reduced completion bonuses:
- Weekly: 475 TONBYT + 95 BYT Points.
- Monthly: 950 TONBYT + 285 BYT Points.
- Seasonal: 713 TONBYT + 190 BYT Points.
- Limited-time: 285 TONBYT + 48 BYT Points.
- Founding-member: 950 TONBYT + 285 BYT Points.

The current repository has a generic manually reviewed “Community challenge” task, but no dedicated challenge campaign/objective/progress/claim subsystem. This is a material Phase 5 gap.

### Challenge-related leaderboard — NOT IMPLEMENTED AS A PHASE 5 DELIVERABLE
The blueprint includes weekly community engagement and special-challenge achievement leaderboard categories. Referral leaderboard and referral ranking logic belong to Phase 6; the challenge/community categories still need implementation or an explicitly approved deferral.

### Operational/admin coverage — PARTIAL
Task submission review and social destination settings exist. The blueprint's full task management lifecycle (create/edit/duplicate/pause/archive, participant limits and dates), challenge administration, and comprehensive task/challenge analytics are not yet evidenced as complete in the current Phase 5 implementation.

## Verification status

- Earlier Phase 5 CI runs passed for the implementation that existed before the automatic wallet reward change.
- The first automatic-wallet implementation runs exposed a Mini App response typing issue and a stale D1 smoke assertion that still expected manual wallet verification.
- The response typing issue was corrected in a subsequent commit.
- The D1 smoke test has been updated to expect automatic verification and test the one-time 90 TONBYT wallet reward; a wallet reward calculation regression test has also been added.
- GitHub Actions run `47501771573` passed on commit `aa8379c57698e226c77b8373fc952b02eb485958`: TypeScript, Phase 5 D1 migration/reward smoke, all 77 unit tests, Mini App/Admin production builds, and deployed API smoke checks.
- The latest CI runs for these corrections must complete successfully before this audit can be marked passed.
- No real Telegram user session or live wallet handoff has been tested in this environment.
- No production deployment has been made.

## Phase 5 exit decision

**Phase 5 is NOT yet accepted as complete.** The dedicated special-challenge subsystem and challenge/community leaderboard work remain missing; TON Connect also needs server-side proof verification before a security-complete acceptance. Automated CI for the latest wallet changes must pass, and a live Telegram/wallet acceptance test remains outstanding.

Do not begin Phase 6 on the assumption that Phase 5 is complete. Phase 6 referral stages, 8% commissions, Founders tiers and referral leaderboards remain out of Phase 5 scope.
