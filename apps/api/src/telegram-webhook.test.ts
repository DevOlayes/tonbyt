import { afterEach, describe, expect, it, vi } from "vitest";
import app from "./index";
import { createSessionToken } from "./session";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Telegram bot webhook", () => {
  const env = {
    TELEGRAM_BOT_TOKEN: "test-bot-token",
    TELEGRAM_WEBHOOK_SECRET: "test-webhook-secret",
    MINI_APP_URL: "https://tonbyt.example/",
    ASSETS: { fetch: vi.fn().mockImplementation(() => Promise.resolve(new Response(new Blob(["tonbyt-image"], { type: "image/jpeg" })))) },
  };

  it("rejects requests without the configured webhook secret", async () => {
    const response = await app.request("/api/telegram/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ update_id: 1 }),
    }, env as never);
    expect(response.status).toBe(401);
  });

  it("replies to private /start and opens the Mini App", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await app.request("/api/telegram/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Telegram-Bot-Api-Secret-Token": env.TELEGRAM_WEBHOOK_SECRET,
      },
      body: JSON.stringify({
        update_id: 42,
        message: { text: "/start@tonbyt_bot", chat: { id: 12345, type: "private" }, from: { id: 12345 } },
      }),
    }, env as never);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledOnce();
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    expect(fetchMock.mock.calls[0][0]).toContain("/sendAnimation");
    expect(request.headers).toEqual({"Content-Type":"application/json"});
    const payload = JSON.parse(String(request.body));
    expect(payload.chat_id).toBe(12345);
    expect(payload.animation).toBe("https://tonbyt-api-dev.kyledicks2002.workers.dev/welcome.gif");
    expect(payload.caption).toBe("👀 How OG are you on Telegram?\n\nDiscover your identity. Activate your Core. Earn rewards.\n\nYour TONBYT journey starts now. 🚀\n\nTap below to begin 👇");
    expect(payload.reply_markup.inline_keyboard[0][0].web_app.url).toBe(env.MINI_APP_URL);
  });

  it("replies to private /help with the Mini App entry point", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await app.request("/api/telegram/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Telegram-Bot-Api-Secret-Token": env.TELEGRAM_WEBHOOK_SECRET,
      },
      body: JSON.stringify({
        update_id: 45,
        message: { text: "/help@tonbyt_bot", chat: { id: 67890, type: "private" }, from: { id: 67890 } },
      }),
    }, env as never);

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    expect(fetchMock.mock.calls[0][0]).toContain("/sendMessage");
    const payload = JSON.parse(String(request.body));
    expect(payload.chat_id).toBe(67890);
    expect(payload.text).toContain("discover your Telegram identity");
    expect(payload.reply_markup.inline_keyboard[0][0].web_app.url).toBe(env.MINI_APP_URL);
  });

  it("attributes the new Telegram-ID referral deep link to its owner", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const preparedSql: string[] = [];
    const boundQueries: Array<{ sql: string; values: unknown[] }> = [];
    const prepare = vi.fn((sql: string) => {
      preparedSql.push(sql);
      return {
      bind: vi.fn((...values: unknown[]) => {
        boundQueries.push({ sql, values });
        return {
        first: vi.fn(async () => {
          if (sql.includes("FROM referral_share_links l JOIN users u")) {
            return { id: "share-link-2", user_id: "owner-2", telegram_id: "987654321" };
          }
          if (sql.includes("SELECT telegram_id FROM users WHERE id=?")) return { telegram_id: "987654321" };
          if (sql.includes("SELECT created_at FROM users WHERE id=?")) return { created_at: "2026-12-12 06:00:00" };
          if (sql.includes("SELECT created_at FROM referral_share_links WHERE id=?")) return { created_at: "2026-12-11 06:00:00" };
          if (sql.includes("SELECT id FROM users WHERE telegram_id=?")) return { id: "visitor-1" };
          if (sql.includes("INSERT OR IGNORE INTO referral_attributions")) return { id: "attribution-1" };
          if (sql.includes("SELECT id,frequency,tonbyt_reward,byt_points_reward,qualifying_for_core FROM tasks")) {
            return { id: "task-1", frequency: "once", tonbyt_reward: 0, byt_points_reward: 0, qualifying_for_core: 0 };
          }
          return null;
        }),
        run: vi.fn().mockResolvedValue({ meta: { changes: 1 } }),
        all: vi.fn().mockResolvedValue({ results: [] }),
        };
      }),
      };
    });
    const batch = vi.fn().mockResolvedValue([{ meta: { changes: 1 } }]);
    const db = { prepare, batch };

    const response = await app.request("/api/telegram/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Telegram-Bot-Api-Secret-Token": env.TELEGRAM_WEBHOOK_SECRET,
      },
      body: JSON.stringify({
        update_id: 46,
        message: { text: "/start ref_987654321", chat: { id: 123456789, type: "private" }, from: { id: 123456789 } },
      }),
    }, { ...env, DB: db } as never);

    expect(response.status).toBe(200);
    expect(preparedSql.some((sql) => sql.includes("FROM referral_share_links l JOIN users u"))).toBe(true);
    expect(boundQueries).toContainEqual({
      sql: expect.stringContaining("FROM referral_share_links l JOIN users u"),
      values: ["987654321"],
    });
    expect(boundQueries).toContainEqual({
      sql: expect.stringContaining("INSERT OR IGNORE INTO referral_attributions"),
      values: ["owner-2", "123456789", "visitor-1", "share-link-2", "attributed"],
    });
    expect(batch).toHaveBeenCalled();
  });

  it("preserves previously issued referral tokens when returning a Telegram-ID link", async () => {
    const sessionToken = await createSessionToken("987654321", "test-session-secret");
    const preparedSql: string[] = [];
    const prepare = vi.fn((sql: string) => {
      preparedSql.push(sql);
      return {
        bind: vi.fn(() => ({
          first: vi.fn(async () => {
            if (sql.includes("SELECT session_version FROM users WHERE telegram_id=?")) return { session_version: 0 };
            if (sql.includes("SELECT id FROM users WHERE telegram_id=?")) return { id: "owner-2" };
            if (sql.includes("SELECT id FROM referral_share_links WHERE user_id=?")) return { id: "legacy-share-link" };
            return null;
          }),
          all: vi.fn().mockResolvedValue({ results: [] }),
          run: vi.fn().mockResolvedValue({ meta: { changes: 1 } }),
        })),
      };
    });
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      ok: true,
      result: { username: "TONBYTBot" },
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await app.request("/api/referrals/share-link", {
      method: "POST",
      headers: { Authorization: `Bearer ${sessionToken}` },
    }, {
      ...env,
      SESSION_SECRET: "test-session-secret",
      DB: { prepare, batch: vi.fn() },
    } as never);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      referralUrl: "https://t.me/TONBYTBot?start=ref_987654321",
      linkId: "legacy-share-link",
    });
    expect(preparedSql.some((sql) => sql.startsWith("UPDATE referral_share_links SET token_hash"))).toBe(false);
    expect(preparedSql.some((sql) => sql.startsWith("INSERT INTO referral_share_links"))).toBe(false);
  });

  it("does not count the inviter opening their own tracked referral link", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const batch = vi.fn();
    const db = {
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({
          first: vi.fn().mockResolvedValue({ id: "share-link-1", user_id: "owner-1", telegram_id: "12345" }),
        })),
      })),
      batch,
    };

    const response = await app.request("/api/telegram/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Telegram-Bot-Api-Secret-Token": env.TELEGRAM_WEBHOOK_SECRET,
      },
      body: JSON.stringify({
        update_id: 44,
        message: { text: "/start ref_0123456789abcdef0123456789abcdef", chat: { id: 12345, type: "private" }, from: { id: 12345 } },
      }),
    }, { ...env, DB: db } as never);

    expect(response.status).toBe(200);
    expect(db.prepare).toHaveBeenCalledOnce();
    expect(batch).not.toHaveBeenCalled();
  });

  it("ignores non-private messages and unrelated commands", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await app.request("/api/telegram/webhook", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Telegram-Bot-Api-Secret-Token": env.TELEGRAM_WEBHOOK_SECRET,
      },
      body: JSON.stringify({
        update_id: 43,
        message: { text: "/unknown", chat: { id: -100, type: "supergroup" }, from: { id: 12345 } },
      }),
    }, env as never);

    expect(response.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
