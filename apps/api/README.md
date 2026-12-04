# TONBYT API and single-Worker deployment

## Public routes
- `/` — Telegram Mini App.
- `/admin` — Admin dashboard on the same Worker origin.
- `/api/*` — Hono API routes.
- `/health` — Worker health check.

The Mini App is intended to be opened from Telegram. Visiting the root URL in a regular browser displays a prompt to open TONBYT inside Telegram. There is no separate Pages project or separate Admin hostname.

## Required GitHub Actions secrets
- `CLOUDFLARE_API_TOKEN` — account-scoped token with Workers Scripts Write and D1 Write.
- `TELEGRAM_BOT_TOKEN`
- `SESSION_SECRET`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD` — owner account password, at least 12 characters.

The workflow uses the verified Cloudflare account ID directly. The Admin password is stored as a Worker secret and is never committed to source control. On the first successful owner login, the Worker creates a unique salted PBKDF2-SHA-256 hash in D1; the raw password is not stored in D1. Subsequent logins verify the stored hash.

## Authentication and Admin
- Telegram Web App `initData` is verified server-side; signed user sessions last seven days.
- `POST /api/onboarding/complete` stores the first-run display name.
- The Admin owner account is provisioned from `ADMIN_EMAIL` and `ADMIN_PASSWORD` on first login.
- Admin sessions last eight hours. Roles: owner, admin, support, viewer.
- MFA is intentionally excluded by product-owner instruction.
- The Admin foundation exposes a read-only overview and user list. Broader operational tools belong to later phases.
