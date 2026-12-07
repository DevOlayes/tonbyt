# Phase 6 — Referrals and Founders Acceptance Audit

**Status:** Implementation complete in development.  
**Blueprint source:** TONBYT Master Project Blueprint, Sections 11–12, Section 15, Section 16, Section 23, and Development Phase 6 (pages 6–7, 9, 12–13).  
**Implementation commit:** `c1346476bf2794c215d64faf7d13dcf9e6fbf3bb`  
**Development Worker:** `tonbyt-api-dev`  
**Development D1:** `tonbyt-dev`  
**Cloudflare build:** `67359dbc-4a80-4f90-bb5c-549e9b908a05`  
**Worker version:** `ebf4db25-35f2-4e71-a3d1-2bb33888b368` (version 53)  
**GitHub Actions:** `47560333556` — validate and deployed API smoke jobs succeeded.

## Blueprint requirements implemented

### 1. Direct referral attribution
- One direct referral level only; no second-level commission or public referral tree.
- Telegram deep-link `/start ref_<token>` creates a pending referral attribution tied to the originating tracked invitation.
- Pending attribution is attached to the authenticated Telegram user during Telegram sign-in.
- First attribution wins; referred Telegram ID and referred user ID are unique.
- Self-referrals are rejected.
- Existing Telegram accounts created before the invitation link are not attributed to that invitation.
- Referral ownership is retained in the database and cannot be changed by the user-facing API.
- Existing unique Telegram click tracking and first tracked-share reward remain intact.

### 2. Three qualification stages and referral rewards
Rewards below are the blueprint's final credited amounts. The global 5% reduction is not applied again.

| Stage | Qualification | TONBYT | BYT Points |
|---|---|---:|---:|
| Qualified | Friend joins through invitation, completes identity discovery and views the result | 238 | 24 |
| First activation | Friend activates TONBYT Core for the first time | 333 | 48 |
| Active referral | Within 7 days, friend returns and completes another qualifying activity | 380 | 71 |
| **Total** | Fully activated referral | **951** | **143** |

- Stage events are unique per referral and idempotent.
- Qualified referrals update the existing Core direct-referral progress counter.
- Stage rewards are credited to the direct referrer using the central reward ledger and wallet balances.

### 3. Ongoing 8% commission
- Exactly 8% of eligible TONBYT Core earnings actually collected by a directly invited friend after their first Core activation.
- Commission is credited from the referral allocation; it is not deducted from the invitee.
- No commission on BYT Points, referral stage rewards, milestone rewards, commissions, Mystery Box prizes or unrelated promotions.
- The 8% commission is not reduced by the global 5% adjustment.
- Commission credits use the Core cycle ID as an idempotency source; duplicate collection/retry cannot pay twice.
- Integer TONBYT commission amounts use nearest-whole-unit rounding.

### 4. Referral milestones and dashboard
Blueprint milestone rewards are implemented as final credited values, with no second 5% adjustment.

| Qualified direct referrals | TONBYT | BYT Points |
|---:|---:|---:|
| 3 | 285 | 24 |
| 10 | 713 | 71 |
| 25 | 1,425 | 143 |
| 50 | 2,850 | 238 |
| 100 | 4,750 | 285 |
| 250 | 9,500 | 285 |
| 500 | 19,000 | 285 |
| 1,000 | 47,500 | 285 |

- Dashboard reports invitations, joined, qualified, activated, active and pending referrals.
- Shows referral commission earnings, direct referral history, next milestone, lifetime milestones and weekly referral leaderboard.
- The Mini App uses the blueprint's five main navigation tabs: Home, Tasks, Referrals, Leaderboard and Founders.
- Only the member's own direct referrals are shown; no public referral tree.
- Weekly leaderboard uses qualified referral counts and display names, not Telegram IDs.

### 5. TONBYT Founding Whitelist
- Mini App menu/section label: **Founders**.
- Tier requirements and final rewards:
  - Early Supporter: 3 qualified referrals; 475 TONBYT + 95 BYT Points.
  - Growth Supporter: 20 qualified referrals; 1,900 TONBYT + 380 BYT Points.
  - Founding Ambassador: 1,000+ qualified referrals; 4,750 TONBYT + 950 BYT Points.
- Mandatory eligibility checks: completed identity discovery, verified official-channel task, verified TON-wallet task, and tier referral requirement.
- Connecting a TON wallet does not require a deposit.
- Founders tier rewards are separate from ordinary referral rewards.
- Members can progress through successive tiers; each tier has its own review and idempotent reward key.
- During an active campaign, a member completing Identity Discovery is directed to the Founders section on their first landing.
- Mini App and Admin both display campaign countdowns based on the configured start/end dates.
- Approved Founders status communicates Founding Member recognition, exclusive badge, early access to selected future features and higher-tier campaign access. Undefined financial benefits are not promised.
- Campaign defaults to closed and requires explicit owner activation and confirmed start/end dates. The blueprint's planning dates are not automatically activated.

### 6. Admin controls
Owner-protected Admin APIs and the Admin control-centre panel support:
- Open/close Founders campaign and configure dates.
- Configure tier requirements and reward amounts.
- Review and approve/reject Founders qualification requests.
- Revalidate mandatory requirements and tier threshold at approval time.
- Credit separate tier rewards once, through the central ledger.
- View referral totals and stage counts.
- Export the eligible Founders list as CSV.
- Record Admin actions in the audit log.

## Routes added
- `GET /api/referrals/dashboard`
- `GET /api/founders/status`
- `POST /api/founders/request-review`
- `GET /api/admin/referrals/overview`
- `GET /api/admin/founders/campaign`
- `PUT /api/admin/founders/campaign`
- `GET /api/admin/founders/reviews`
- `POST /api/admin/founders/reviews/:reviewId`
- `GET /api/admin/founders/eligible.csv`

## Database and tests
- Migration: `0033_phase6_referrals_founders.sql`.
- Extends central reward-ledger types for referral stages, milestones, commissions and Founders tiers.
- Adds direct referral attribution, stage events, milestone claims, Founders campaign/tier settings and qualification reviews.
- Unit tests cover exact blueprint stage rewards, milestone thresholds, Founders tiers and 8% commission calculation.
- D1 acceptance smoke verifies unique direct attribution, stage idempotency, referral reward ledger/balance consistency and Founders defaults.
- CI includes authentication smoke checks for every new member and Admin route.
- The eligible-list CSV export is downloaded through an authenticated Admin request (not an unauthenticated browser link).

## Verification results
- TypeScript typecheck: passed.
- D1 migration smoke: passed.
- Phase 6 SQL acceptance smoke: passed.
- Unit tests: passed.
- Mini App build: passed.
- Admin build: passed.
- Deployed development API smoke: passed, including authentication protection for new routes.
- Cloudflare development migrations 0033 and 0034: applied successfully.
- Cloudflare development Worker deployment: successful; version 53 is active at 100% traffic.

## Deferred owner acceptance (not a development blocker)
- Real multi-account Telegram referral journey and seven-day return qualification.
- Real collected-Core commission end-to-end with two live Telegram accounts.
- TON wallet and official-channel membership live checks for Founders qualification.
- Visual/member experience inspection in Telegram.

These checks are deferred to the owner's final product testing as instructed. They are not represented as personally verified live journeys.

## Configuration still required before Founding Whitelist launch
- Owner must confirm the campaign dates and explicitly enable the campaign.
- Tier requirements and rewards are seeded to blueprint values and can be changed only by an authorized owner.
- No production Worker or production database was changed.

## Closure hardening — 7 December 2026
- Referral milestone awards are now evaluated immediately when a direct referral first qualifies; the member dashboard remains a read/display path and an idempotent reconciliation fallback.
- Verified manual qualifying-task approvals now immediately re-evaluate the referred member's referral stages, matching the automatic-task, check-in, Core activation and collection paths.
- Phase 6 D1 acceptance smoke now additionally checks the three-qualified-referral milestone claim is unique, milestone reward ledger entries are unique, and a Core-cycle commission ledger entry is unique with no BYT Points commission.
- The 8% commission remains based only on the directly referred member's collected TONBYT Core cycle amount. The existing collection endpoint invokes the commission service only after successful Core collection.
- Changes merged to `main` in commit `e041ca337df028813097da6c1f11e9133429d0a7`.
- These changes are development hardening; final Phase 9 cross-feature and security verification remains separate.
