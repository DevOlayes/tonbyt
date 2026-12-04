# TONBYT

TONBYT is delivered as a Telegram Mini App for users and a separate private
web application for administrators.

## Workspace layout

- `apps/mini-app` — Telegram Mini App (React + Vite)
- `apps/admin` — separate Admin web application (React + Vite)
- `apps/api` — Cloudflare Worker API (Hono + D1)
- `apps/api/migrations` — versioned Cloudflare D1 SQL migrations

## Local development

Requirements: Node.js 22+ and npm.

```sh
npm install
npm run dev --workspace @tonbyt/mini-app
npm run dev --workspace @tonbyt/admin
npm run dev --workspace @tonbyt/api
```

Copy `apps/api/.dev.vars.example` to `apps/api/.dev.vars` and add a Telegram
BotFather token plus a long random session secret. Copy
`apps/mini-app/.env.example` to `apps/mini-app/.env` if the API URL differs
from the local default. Never commit real secrets.

The development Worker is configured to bind the dedicated Cloudflare D1
database `tonbyt-dev`. Keep staging and production resources separate.

## Product and design authority

The TONBYT Master Project Blueprint governs product structure and functionality.
TONBYT 1 guides the intended design feel; TONBYT 2 governs logo and branding.
The user-facing product remains a Telegram Mini App. Only Admin is a separate
web application.

## Current implementation status

- Phase 0: workspace scaffolding, CI workflow and Cloudflare Worker foundation.
- Phase 1 in progress: Telegram initData verification, signed sessions, D1 user
  profile migration, Mini App authentication shell, and authentication tests.
- Not yet complete: admin authentication and authorization, product features,
  production deployment, rate limiting, monitoring, and end-to-end Telegram
  verification.

The Mini App currently uses a text wordmark placeholder until the approved
TONBYT logo asset is added to the repository from the branding reference.
