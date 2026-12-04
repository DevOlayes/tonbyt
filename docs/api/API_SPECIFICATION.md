# TONBYT API Specification

**Status:** Planned contract outline; it is not a statement that every listed endpoint exists. Current route coverage is limited to the Phase 1 auth/profile/Admin foundation and the initial identity/participation status endpoints.  
**Current implementation base:** `/api/*` (unversioned).  
**Proposed future versioned base:** `/api/v1/*` (not implemented yet).  
**Runtime:** Cloudflare Worker + Hono  
**Clients:** Telegram Mini App and separate Admin web application.

## 1. API conventions

- JSON request/response bodies, UTF-8.
- HTTPS only.
- User routes require a validated user session derived from Telegram Mini App authentication.
- Admin routes require an independent admin session and server-side RBAC.
- Never accept user_id, balance, eligibility, reward amount, referral owner, Core completion or Mystery Box outcome as authoritative client input.
- Validate every body, query and path parameter against shared runtime schemas.
- Return stable error codes, not stack traces or secrets.
- Use an idempotency key for every reward-bearing mutation.
- Paginate list endpoints; enforce bounded page sizes.
- Include request ID and server timestamp in responses where useful.

## 2. Authentication and profile

- `POST /auth/telegram` — validate Telegram init data server-side; create/refresh session.
- `POST /auth/logout` — revoke current session.
- `GET /users/me` — current user profile and onboarding state.
- `GET /users/me/settings` — user settings.

## 3. Identity and eligibility

- `POST /eligibility/check` — initiate/check approved eligibility method.
- `GET /identity/status` — identity discovery state.
- `POST /identity/start` — begin discovery process.
- `GET /identity/result` — current result.
- `GET /identity/history` — prior result snapshots.
- `POST /identity/share-card` — request Full or Simplified branded card and tracked link.

Do not expose a claimed account age or activity percentile unless the data source and methodology support it. Telegram Bot API limitations and any MTProto-based verification must be investigated for compliance before activation.

## 4. User product APIs

- Home: `GET /home`
- Balances and ledger: `GET /wallet/balances`, `GET /wallet/transactions`
- Core: `GET /core/status`, `POST /core/activate`, `POST /core/collect`, `GET /core/levels`, `GET /core/boosts`
- Check-ins: `GET /checkins/calendar`, `POST /checkins/claim`, `GET /checkins/streak`
- Tasks: `GET /tasks`, `POST /tasks/{taskId}/start`, `POST /tasks/{taskId}/submit`, `GET /tasks/{taskId}/status`
- Referrals: `GET /referrals/dashboard`, `GET /referrals/history`, `GET /referrals/milestones`
- Founders: `GET /founders/campaign`, `GET /founders/progress`
- Mystery Boxes: `GET /boxes`, `POST /boxes/{tierId}/open`, `GET /boxes/history`
- Challenges: `GET /challenges`, `GET /challenges/{id}/progress`, `POST /challenges/{id}/claim`
- Leaderboard: `GET /leaderboard`
- Wallet: `POST /wallet/connect/verify`, `DELETE /wallet/connection`

## 5. Admin API groups

All under `/admin` and independently protected:
- Authentication/session and MFA.
- Overview/analytics and exports.
- User search, user details, status restrictions and reviewed actions.
- Reward configuration preview, publish and rollback.
- Task creation, editing, review and moderation.
- Referral attribution investigation and commission reports.
- Core configuration and cycle inspection.
- Mystery Box tier, price, probability and payout management.
- Founders campaign and member management.
- Notifications and announcement previews/scheduling.
- Platform settings, feature switches and emergency pause.
- Audit logs, fraud queue and support disputes.

Sensitive admin actions require permission checks, confirmation, reason capture and audit entry.

## 6. Reward mutation processing contract

For a claim, completion or purchase:
1. Authenticate caller and resolve user from session.
2. Validate input and source evidence.
3. Check eligibility and feature state.
4. Derive event identity and check idempotency.
5. Read effective configuration version.
6. Calculate reward on server using integer arithmetic.
7. Commit event, ledger entry and balance projection atomically in D1.
8. Queue notifications after successful commit.
9. Return authoritative result and updated balances.

If a retry occurs, return the existing result for the same idempotency key; never pay again.

## 7. Error model

Stable codes include: `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_ERROR`, `INELIGIBLE`, `FEATURE_PAUSED`, `ALREADY_CLAIMED`, `EVENT_ALREADY_PROCESSED`, `NOT_READY`, `NOT_FOUND`, `RATE_LIMITED`, `CONFLICT`, `INTERNAL_ERROR`.

## 8. Contract work still required

Define JSON schemas, response examples, pagination format, rate limits, session/cookie strategy, webhook signatures, bot notification delivery, admin MFA integration and OpenAPI 3.1 file before endpoint implementation.
