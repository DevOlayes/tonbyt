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

Before running the API against a remote Cloudflare account, provision a
development D1 database and replace the development database ID in
`apps/api/wrangler.jsonc`. Keep staging and production resources separate.
Never commit secrets or production credentials.

## Product and design authority

The TONBYT Master Project Blueprint governs product structure and functionality.
TONBYT 1 guides the intended design feel; TONBYT 2 governs logo and branding.
The user-facing product remains a Telegram Mini App. Only Admin is a separate
web application.

## Current status

This repository contains initial workspace scaffolding only. Authentication,
admin security, product features, database schema, deployment and Telegram
end-to-end verification are not yet implemented.
