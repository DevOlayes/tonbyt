# TONBYT

TONBYT is a Telegram-native identity-discovery, engagement and rewards platform.

## Applications
- `apps/miniapp`: Telegram Mini App for users.
- `apps/admin`: separate private web administration application.
- `apps/api`: Cloudflare Worker API; D1 is the authoritative application database.

## Requirements
Node.js 22+ and npm 10+.

## Local development
```sh
npm install
npm run dev:miniapp
npm run dev:admin
npm run dev:api
```
Each application runs independently. The Admin is not part of the Telegram Mini App.

## Cloudflare
The Worker configuration is in `apps/api/wrangler.jsonc`; its `DB` binding targets the existing `tonbyt-dev` D1 database. Add future schema changes as versioned SQL migrations in `apps/api/migrations`. Do not apply remote migrations or deploy production without a reviewed, environment-specific release step.

## Product constraints
The TONBYT Master Project Blueprint is the primary product specification. Use only TONBYT and BYT Points. The backend is authoritative for eligibility, balances and reward outcomes. Reward-bearing events must be idempotent and ledgered. Do not add X/Twitter tasks to the initial release, unapproved currencies, withdrawals, token prices or financial-return claims.

## Phase status
This foundation establishes repository structure, application boundaries, Cloudflare configuration, basic CI and initial visual tokens. Product features, Telegram authentication, Admin authentication and production deployment are not implemented by Phase 0.
