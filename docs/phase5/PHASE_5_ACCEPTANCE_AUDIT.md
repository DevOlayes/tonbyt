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

## Automated verification

- GitHub Actions validates TypeScript, D1 migrations and Phase 5 SQL smoke checks, unit tests, Mini App/Admin builds and deployed API smoke checks.
- Earlier successful validation of the challenge API, migration and UI commits is recorded in GitHub Actions. GitHub Actions run `47509561492` passed on commit `781ea954b138f2a4770b71afb94eab6029b97bed`: TypeScript, all migrations through 0030, Phase 5 D1 smoke (including unique challenge reward checks), all unit tests, Mini App/Admin builds and deployed API smoke checks. The dependency audit reports zero known vulnerabilities after pinning the transitive Zod dependency to a patched release.
- No production deployment has been made.
- Development D1 migrations 0025–0030 have been applied and verified against `tonbyt-dev`; the migration history and all six new challenge, proof and Telegram registry tables were confirmed. The wallet task is now configured as automatic. The official channel task remains manual until an owner adds/enables the channel destination in Admin, at which point the API changes it to automatic verification and attempts to register the expanded webhook. The current development Worker has been deployed from the latest source through Cloudflare Workers Builds: build `20b24a7b-65b1-44d7-8626-15ee7e3d47f3` completed successfully and published version `52ab5cec-223a-486c-ad38-6802e27a2b42` to `tonbyt-api-dev`. The build includes the Telegram auto-membership reward webhook and full task create/edit controls. The Worker Build configuration now tracks the `main` branch and builds/deploys the development Worker. No production Worker or production database was changed.

## Remaining Phase 5 acceptance work

1. Finish and pass the latest CI run after the TON proof, Telegram channel registry/webhook, and admin analytics commits.
2. Apply and verify migrations 0026–0029 against the development D1 database, then deploy the development Worker only.
3. Complete remaining Admin UX for editing task schedules/participant limits and editing/duplicating/archiving challenge campaigns. The core APIs and initial management UI exist, but these lifecycle screens are not yet comprehensive.
4. Add deeper automated integration tests for challenge reward concurrency/idempotency, participant caps, Telegram Bot API membership states, and successful TON proof fixtures for supported wallet versions.
5. Perform the live Telegram bot/channel and wallet acceptance session after implementation is complete, as requested. This is deliberately deferred and is not a reason to interrupt implementation now.

## Phase 5 exit decision

**Phase 5 implementation is substantially complete in the development environment.** Special challenges, leaderboards, task/challenge administration, automatic Telegram channel membership reward processing, TON proof verification, development D1 migrations and the latest development Worker deployment are in place. The remaining exit items are deeper automated success-path fixtures and the live Telegram/wallet acceptance session, which is intentionally deferred until the user is ready to configure the official channel and test the bot/wallet. Do not mark live acceptance as complete before those checks.

Do not begin Phase 6 until those remaining Phase 5 acceptance items are resolved. Phase 6 referral stages, 8% commissions, Founders tiers and referral leaderboards remain out of Phase 5 scope.
