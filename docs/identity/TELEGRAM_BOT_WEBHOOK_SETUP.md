# TONBYT Telegram Bot Webhook

## Implemented

The Worker exposes `POST /api/telegram/webhook` and handles private-chat `/start` and `/help` commands. It sends a TONBYT introduction with an HTTPS Mini App button. Group messages and unrelated commands are ignored. The handler checks Telegram's `X-Telegram-Bot-Api-Secret-Token` header and rejects requests when the webhook secret is absent or invalid.

The Mini App remains responsible for Telegram init-data authentication and the minimum-three-month account-age check. A bot command never marks onboarding complete and cannot bypass eligibility.

## Required Worker configuration

- `TELEGRAM_BOT_TOKEN`: existing bot token secret.
- `TELEGRAM_WEBHOOK_SECRET`: new high-entropy secret, 1–256 characters from Telegram's allowed `A-Z a-z 0-9 _ -` character set.
- `MINI_APP_URL`: optional HTTPS URL for the deployed Mini App. Defaults to the current TONBYT development Worker root.

Do not put either secret in source control, public issue comments, or client code.

## Register the webhook

After the Worker version containing the webhook route is deployed and `TELEGRAM_WEBHOOK_SECRET` is configured, register this URL with Telegram's Bot API:

`https://tonbyt-api-dev.kyledicks2002.workers.dev/api/telegram/webhook`

Call Telegram's `setWebhook` method using the existing bot token and pass the same secret as `secret_token`. Also set `allowed_updates=["message"]`. The webhook secret must match the Worker secret exactly. Use a protected terminal or secret manager; never paste the bot token or secret into ChatGPT.

Telegram Bot API reference: https://core.telegram.org/bots/api#setwebhook

## Verification

1. Call `getWebhookInfo` and confirm the configured URL and no recent delivery error.
2. Send `/start` to the bot in a private chat and confirm the welcome text and Open TONBYT button arrive.
3. Open the Mini App from the button and confirm Telegram init-data authentication succeeds.
4. Confirm users estimated below three months remain blocked from onboarding completion.
5. Confirm users estimated at least three months can complete onboarding.
6. Confirm invalid webhook-secret requests receive HTTP 401.

The code and automated tests are committed. Live webhook registration and delivery are not claimed until the Worker is deployed, the secret is configured, and the checks above pass.
