# TONBYT API

## Required Worker secrets
Set these with Wrangler or the deployment workflow; never commit real values:
- TELEGRAM_BOT_TOKEN
- SESSION_SECRET
- ADMIN_EMAIL
- ADMIN_PASSWORD_HASH

Set APP_ORIGIN to the exact Mini App origin and ADMIN_ORIGIN to the exact Admin origin. Local development can use .dev.vars copied from .dev.vars.example.

## Initial Admin account
The first login using ADMIN_EMAIL and ADMIN_PASSWORD_HASH provisions that address as the owner role. The password hash uses PBKDF2-SHA-256 with 310,000 iterations and a unique random salt. Generate it locally:

```sh
read -s ADMIN_PASSWORD
export ADMIN_PASSWORD
node scripts/generate-admin-password-hash.mjs
unset ADMIN_PASSWORD
```

Store the resulting hash as the GitHub Actions secret ADMIN_PASSWORD_HASH and the intended owner email as ADMIN_EMAIL. Never paste the password or hash into chat, source control, or logs. Admin sessions expire after eight hours. MFA is intentionally not part of this product's Phase 1.

## D1 migrations
Apply migrations to the intended database:

```sh
npx wrangler d1 migrations apply tonbyt-dev --remote --config apps/api/wrangler.jsonc
```

## Authentication
- POST /api/auth/telegram accepts Telegram Web App initData, validates its HMAC and auth timestamp server-side, and creates/updates a D1 user.
- The response contains a seven-day signed bearer session.
- GET /api/me returns the authenticated profile.
- POST /api/onboarding/complete stores the user's display name.
- POST /api/admin/auth/login authenticates the provisioned Admin account.
- GET /api/admin/me and /api/admin/overview require an active Admin session.
- GET /api/admin/users is read-only and available to the Admin roles.

The session signing secret must be long and random. Rotating it revokes all issued sessions. Feature flags can disable onboarding or Admin endpoints using FEATURE_ONBOARDING=false or FEATURE_ADMIN=false.
