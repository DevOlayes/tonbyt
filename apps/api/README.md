# TONBYT API

## Required secrets

Set Worker secrets using Wrangler (never commit real values):

```sh
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put SESSION_SECRET
```

Set `APP_ORIGIN` as a Worker environment variable to the exact deployed Mini
App origin. Local development can use `.dev.vars`, copied from
`.dev.vars.example`.

## D1

Create a dedicated development D1 database, update the placeholder database ID
in `wrangler.jsonc`, then apply migrations locally before remote development:

```sh
npx wrangler d1 migrations apply tonbyt-dev --local
npx wrangler d1 migrations apply tonbyt-dev --remote
```

Do not run remote commands until the intended development database is verified.

## Authentication contract

- `POST /api/auth/telegram` accepts Telegram Web App `initData`.
- The Worker validates Telegram's HMAC signature and auth timestamp using the
  bot token; the client is never trusted to assert a Telegram user identity.
- A user record is created or updated in D1.
- The response includes a seven-day signed bearer token and the public user
  profile. The token is held in sessionStorage by the Mini App.
- `GET /api/me` returns the authenticated user's profile.

The session signing secret must be a long, random secret. Rotate it to revoke
all issued sessions. Add rate limiting and operational monitoring before
production launch.
