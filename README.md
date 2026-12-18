# TONBYT

TONBYT is a Telegram Mini App for users, with an Admin dashboard served from the same Cloudflare Worker.

## Public route layout
- `/` — Telegram Mini App.
- `/admin` — Admin dashboard.
- `/facebook-campaign/` — private Facebook Campaign Studio.
- `/api/*` — API.
- `/health` — service health.

Opening the root URL in a regular browser shows a prompt to open TONBYT inside Telegram. Configure the root Worker URL as the Telegram Mini App URL in BotFather.

## Workspace layout
- `apps/mini-app` — Telegram Mini App (React + Vite)
- `apps/admin` — Admin dashboard (React + Vite), built under `/admin/`
- `apps/facebook-campaign` — private owner-only marketing campaign workspace (React + Vite), built under `/facebook-campaign/`
- `apps/api` — Cloudflare Worker API (Hono + D1) and combined static asset deployment
- `apps/api/migrations` — versioned Cloudflare D1 SQL migrations

## Local development
Requirements: Node.js 22+ and npm.

```sh
npm install
npm run dev --workspace @tonbyt/mini-app
npm run dev --workspace @tonbyt/admin
npm run dev --workspace @tonbyt/api
```

Copy `apps/api/.dev.vars.example` to `apps/api/.dev.vars` and add the Telegram Bot token, long random session secret, Admin owner email and Admin password. Never commit real secrets.

## Product and design authority
The TONBYT Master Project Blueprint governs product structure and functionality. TONBYT 1 guides the intended design feel; TONBYT 2 governs logo and branding. The user-facing product remains a Telegram Mini App. Admin and Facebook Campaign are separate regular web dashboards.

## Phase 1 status
The repository contains Telegram initData verification, signed sessions, user onboarding, Admin password login with role foundation, D1 migrations, and a single-Worker deployment workflow. Phase 1 is accepted only after the live Worker deployment and end-to-end Telegram/Admin checks pass.

## Facebook Campaign Studio
The private marketing workspace is documented in [apps/facebook-campaign/README.md](apps/facebook-campaign/README.md). It uses the existing Admin owner session, D1 media storage, Workers AI, assisted Facebook group publishing, and Meta Pages API publishing when OAuth is configured.
