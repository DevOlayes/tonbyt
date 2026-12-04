import { Hono } from "hono";
import { cors } from "hono/cors";
import { validateTelegramInitData } from "./telegram-auth";
import { createSessionToken, verifySessionToken } from "./session";

type Bindings = {
  DB: D1Database;
  TELEGRAM_BOT_TOKEN: string;
  SESSION_SECRET: string;
  APP_ORIGIN?: string;
};

type UserRow = {
  id: string;
  telegram_id: string;
  first_name: string;
  last_name: string | null;
  username: string | null;
  language_code: string | null;
  photo_url: string | null;
  created_at: string;
};

const app = new Hono<{ Bindings: Bindings }>();

app.use("/api/*", async (c, next) => cors({
  origin: c.env.APP_ORIGIN ?? "http://localhost:5173",
  allowMethods: ["GET", "POST", "OPTIONS"],
  allowHeaders: ["Content-Type", "Authorization"],
  maxAge: 600,
})(c, next));

app.get("/health", (c) => c.json({ service: "tonbyt-api", status: "ok" }));

app.post("/api/auth/telegram", async (c) => {
  if (!c.env.TELEGRAM_BOT_TOKEN || !c.env.SESSION_SECRET) {
    return c.json({ error: "Authentication is not configured" }, 503);
  }

  const body = await c.req.json<{ initData?: string }>().catch(() => null);
  if (!body || typeof body.initData !== "string") {
    return c.json({ error: "Telegram initData is required" }, 400);
  }

  const telegramUser = await validateTelegramInitData(body.initData, c.env.TELEGRAM_BOT_TOKEN);
  if (!telegramUser) return c.json({ error: "Invalid or expired Telegram authentication" }, 401);

  const telegramId = String(telegramUser.id);
  await c.env.DB.prepare(
    `INSERT INTO users (telegram_id, first_name, last_name, username, language_code, photo_url, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(telegram_id) DO UPDATE SET
       first_name = excluded.first_name,
       last_name = excluded.last_name,
       username = excluded.username,
       language_code = excluded.language_code,
       photo_url = excluded.photo_url,
       updated_at = CURRENT_TIMESTAMP`,
  ).bind(
    telegramId,
    telegramUser.first_name,
    telegramUser.last_name ?? null,
    telegramUser.username ?? null,
    telegramUser.language_code ?? null,
    telegramUser.photo_url ?? null,
  ).run();

  const user = await c.env.DB.prepare(
    "SELECT id, telegram_id, first_name, last_name, username, language_code, photo_url, created_at FROM users WHERE telegram_id = ?",
  ).bind(telegramId).first<UserRow>();

  if (!user) return c.json({ error: "Unable to load user profile" }, 500);
  const token = await createSessionToken(telegramId, c.env.SESSION_SECRET);
  return c.json({ token, user }, 200, { "Cache-Control": "no-store" });
});

app.get("/api/me", async (c) => {
  if (!c.env.SESSION_SECRET) return c.json({ error: "Authentication is not configured" }, 503);
  const authorization = c.req.header("Authorization") ?? "";
  const match = /^Bearer ([A-Za-z0-9._-]+)$/.exec(authorization);
  if (!match) return c.json({ error: "Unauthorized" }, 401);

  const telegramId = await verifySessionToken(match[1], c.env.SESSION_SECRET);
  if (!telegramId) return c.json({ error: "Unauthorized" }, 401);

  const user = await c.env.DB.prepare(
    "SELECT id, telegram_id, first_name, last_name, username, language_code, photo_url, created_at FROM users WHERE telegram_id = ?",
  ).bind(telegramId).first<UserRow>();

  if (!user) return c.json({ error: "User not found" }, 404);
  return c.json({ user }, 200, { "Cache-Control": "no-store" });
});

export default app;
