# Phase 5 — Tasks and Community Acceptance Audit

**Specification:** TONBYT Master Project Blueprint, Sections 10, 14, 15, 19, 20, 22, 23, 26 and Phase 5 in Section 25.  
**Environment:** Development Worker `tonbyt-api-dev` and D1 database `tonbyt-dev`.  
**Production:** No production Worker or production database was changed.

## Implemented

### Task catalogue, rewards and review
- Getting Started, Daily Engagement, Community and Sharing task records are seeded.
- Task statuses support Available, Started, Submitted, Under review, Approved, Reward credited and Rejected.
- Manual submissions support moderator review and rejection reasons.
- One-time and daily limits are enforced server-side.
- Reward credits use unique idempotency keys and ledger-backed wallet balance updates.
- The global 5% reduction is applied once to configured task rewards using whole-unit rounding.
- Onboarding and identity-discovery task rows display blueprint rewards without paying those rewards a second time.
- Daily Core activation and collection bonuses are separate from Core cycle earnings and limited to one task bonus per day.
- Exceptional reproduced-bug-report bonuses are constrained by blueprint maximums.
- Task scheduling windows, unique participant caps and archive state are enforced server-side. Admin APIs support edit, pause/reactivate, duplicate and archive; the Admin UI exposes pause/reactivate, duplicate and archive controls.
- Task participation, status and reward analytics are exposed through an admin API and displayed in the Admin dashboard.

### Official Telegram channel membership
- Saving/enabling the official Telegram channel destination changes the channel task to automatic verification.
- Saving the channel destination attempts to activate the Telegram webhook with `message`, `my_chat_member` and `chat_member` updates.
- Bot channel membership updates are recorded so private-channel chat IDs can be resolved when the bot is added as an administrator after the webhook is active.
- Telegram `chat_member` webhook updates automatically detect a transition into channel membership and credit the authenticated TONBYT user through the idempotent automatic-task reward path. The Mini App also provides a manual refresh/verification fallback using Bot API `getChatMember`; it credits only for `member`, `administrator`, `creator`, or a restricted member whose `is_member` flag is true.
- Public channel usernames are checked directly. Private invite links are supported when the bot has a recorded administrator membership update and the configured private channel can be uniquely resolved. If the bot is not an administrator or the private channel cannot be uniquely identified, the endpoint fails closed and does not pay.
- Membership reward credit is idempotent and uses the central task reward ledger.
- The bot token remains a Worker secret; it is not exposed to the Mini App.

### TON Connect wallet ownership
- The Mini App requests a server-issued, short-lived TON proof payload before opening the wallet picker.
- The API validates the signed `ton_proof`: dApp domain and UTF-8 byte length, timestamp window, expected network, wallet state-init-derived address, public key and Ed25519 signature.
- Proof payloads are stored hashed, expire after five minutes and are consumed once.
- Wallet ownership is stored server-side with a unique wallet-address constraint.
- The wallet task endpoint refuses reward credit unless a recent server-verified proof exists for that authenticated user and address.
- The verifier supports standard Wallet V3R2, V4R2 and V5R1 state-init layouts. Unsupported wallet contracts fail closed rather than accepting an unverified client-reported address.
- Automated guard tests cover rejection of wrong network, wrong domain and mismatched nonce.

### Special challenges
- Dedicated challenge campaign, objective and claim tables exist.
- Challenge types include weekly, monthly, seasonal, limited-time and founding-member.
- Admin can create campaigns with three server-verified objectives, configure dates, choose one featured challenge, pause and reactivate campaigns.
- Supported objective events are check-ins, qualifying task completions and Core collections.
- User progress is derived from server-side activity events within the campaign date window.
- Rewards are paid once per user per challenge through the central reward ledger and wallet balances.
- Challenge reward values are taken from the blueprint and reduced by 5% exactly once at credit time.
- The founding-member challenge uses a separate challenge claim and does not pay Founding Whitelist tier rewards.

### Phase 5 leaderboards
- Weekly community engagement leaderboard uses server-side check-in, task-completion and Core-collection events over the rolling seven-day window.
- Special challenge achievements leaderboard uses successful unique challenge claims.
- Referral rankings and referral leaderboards remain Phase 6 scope.

### Tracked sharing and social tasks
- Referral invitation links use random tokens; only SHA-256 token hashes are stored.
- Telegram webhook tracking records unique visitors, excludes self-clicks and makes duplicate webhook delivery/reward processing idempotent.
- This Phase 5 share task records tracked invitation visits only. Referral qualification, stages and the 8% commission remain Phase 6.
- Social destination settings exist for Telegram channel/group, Instagram, YouTube and TikTok.
- External social follows remain manual-review tasks; the product does not claim unsupported automatic verification.
- X/Twitter is excluded from the initial release.

## Automated verification and development release

- Latest GitHub Actions CI run **47509766595** completed successfully on the current `main` commit `35612b3ea4c05c6c4e8f9ebdf8971c26cacf4341`.
- Both CI jobs passed: TypeScript validation; local application of all D1 migrations; Phase 5 reward/review SQL smoke checks; all workspace unit tests; Mini App and Admin production builds; and deployed development API smoke checks.
- Development D1 database `tonbyt-dev` has all migrations `0001` through `0030` recorded as applied. This includes Phase 5 migrations `0025`–`0030` for automatic TON Connect rewards, special challenges, task lifecycle, TON proof, Telegram channel registry and challenge reward ledger.
- Development Worker `tonbyt-api-dev` was deployed from the latest source through Cloudflare Workers Builds. Build `20b24a7b-65b1-44d7-8626-15ee7e3d47f3` completed successfully and published version `52ab5cec-223a-486c-ad38-6802e27a2b42`.
- Deployed API smoke checks verified Worker health, Mini App and Admin documents, configuration, auth protection, task routes, Telegram webhook secret enforcement, TON Connect manifest/icon, and relevant Phase 4/5 endpoints.
- The latest code is on the repository's `main` branch. No production Worker or production database was changed.

## Operational acceptance intentionally deferred

The Phase 5 implementation is complete in development. The following require owner-controlled live Telegram/wallet configuration and are deliberately deferred until the user is ready; they are not code-completion blockers:

1. Add the official Telegram channel in Admin and ensure the bot is an administrator. Saving the destination activates the channel task and attempts to register the webhook; live membership reward delivery can then be confirmed against the actual channel.
2. Connect a real TON wallet in the Mini App and confirm the supported wallet's live TON Connect proof flow and one-time reward credit.

These live checks are not represented as completed. Automated CI and deployed development smoke checks have passed without using the user's Telegram or wallet account.

## Phase 5 exit decision

**Phase 5 implementation: COMPLETE in the development environment.** Task catalogue and reward lifecycle, review queue, task administration, tracked sharing, Telegram channel membership verification and automatic reward handling, TON Connect ownership proof, special challenges and challenge administration, leaderboards, analytics, database migrations, and development deployment are implemented. Latest CI is green and the development database is fully migrated.

Live Telegram channel and wallet acceptance remain operational checks to perform when the owner configures the channel and is ready to connect a wallet. Phase 6 features—referral stages, 8% commissions, Founders tiers and referral leaderboards—remain outside Phase 5 scope. Do not deploy or modify production as part of this phase.
