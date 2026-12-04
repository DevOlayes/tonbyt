# Phase 0 — Engineering Foundation

## Scope delivered
- npm-workspaces monorepo with independently runnable Mini App, Admin and API packages.
- React + Vite + TypeScript shells for the Telegram Mini App and separate Admin web app.
- Cloudflare Worker API shell using Hono.
- D1 binding configuration for the existing `tonbyt-dev` development database.
- Versioned SQL migration directory.
- GitHub Actions CI for workspace type-checking and production builds.
- Initial TONBYT blue/cyan visual tokens and dark Mini App surface.

## Architecture boundaries
The Mini App is the only user-facing application and is intended to run inside Telegram. The Admin is a separate web application and must have its own authentication and role checks. The Worker is the server-side authority; the browser must never decide eligibility, balances, reward amounts, referrals or random reward outcomes.

## Database decision
The product blueprint names PostgreSQL. The project owner subsequently selected Cloudflare's native database service; the foundation therefore targets Cloudflare D1. D1 is SQLite-compatible, not PostgreSQL. SQL, constraints, migrations and transaction design must use D1/SQLite capabilities and must not assume PostgreSQL-only features. Revisit this decision only with explicit owner approval.

## Safety and release boundary
This branch does not create or modify production data, deploy a Worker, run remote migrations, configure secrets, or expose the Admin publicly. The configured D1 identifier is the existing development database. Production bindings and deployment environments still require explicit setup and review.

## Not yet implemented
Telegram init-data verification, sessions, Admin login/2FA/RBAC, user profiles, product modules, reward ledger, scheduled jobs, fraud controls, TON Connect, external verification integrations, and operational monitoring dashboards are later implementation work. The health route is a minimal D1 connectivity check, not a complete readiness/security assessment.
