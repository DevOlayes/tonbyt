import { afterEach, describe, expect, it, vi } from "vitest";
import app from "./index";
import { createAdminSession } from "./admin-auth";

const sessionSecret = "test-admin-session-secret-that-is-long-enough";
const env = {
  SESSION_SECRET: sessionSecret,
  TELEGRAM_BOT_TOKEN: "test-bot-token",
  TELEGRAM_WEBHOOK_SECRET: "test-webhook-secret",
  MINI_APP_URL: "https://tonbyt.example/",
  DB: {
    prepare: vi.fn(() => {
      const state: { args: unknown[] } = { args: [] };
      return {
        bind(...args: unknown[]) { state.args = args; return this; },
        async first() {
          const id = state.args[0];
          return { is_active: 1, role: id === "admin-1" ? "admin" : "owner", email: id === "admin-1" ? "admin@example.test" : "owner@example.test" };
        },
        async run() { return { success: true }; },
      };
    }),
  },
};
afterEach(() => vi.unstubAllGlobals());

describe("owner Telegram webhook administration", () => {
  it("requires an authenticated admin for webhook status", async () => {
    const response = await app.request("/api/admin/telegram/webhook", {}, env as never);
    expect(response.status).toBe(401);
  });

  it("does not allow a regular admin to configure the webhook", async () => {
    const token = await createAdminSession({ sub: "admin-1", email: "admin@example.test", role: "admin" }, sessionSecret);
    const response = await app.request("/api/admin/telegram/webhook", {
      headers: { Authorization: "Bearer " + token },
    }, env as never);
    expect(response.status).toBe(403);
  });

  it("registers the HTTPS Telegram webhook for the owner and audits the action", async () => {
    const token = await createAdminSession({ sub: "owner-1", email: "owner@example.test", role: "owner" }, sessionSecret);
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true, result: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await app.request("/api/admin/telegram/webhook/register", {
      method: "POST",
      headers: { Authorization: "Bearer " + token },
    }, env as never);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, url: "https://tonbyt.example/api/telegram/webhook" });
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    const payload = JSON.parse(String(request.body));
    expect(payload.url).toBe("https://tonbyt.example/api/telegram/webhook");
    expect(payload.secret_token).toBe("test-webhook-secret");
    expect(payload.allowed_updates).toEqual(["message", "channel_post", "my_chat_member", "chat_member"]);
    expect(env.DB.prepare).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO admin_audit_log"));
  });

  it("reports Telegram API registration failures without exposing the bot token", async () => {
    const token = await createAdminSession({ sub: "owner-1", email: "owner@example.test", role: "owner" }, sessionSecret);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: false, description: "Bad webhook URL" }), { status: 200 })));
    const response = await app.request("/api/admin/telegram/webhook/register", {
      method: "POST",
      headers: { Authorization: "Bearer " + token },
    }, env as never);
    expect(response.status).toBe(502);
    const body = await response.text();
    expect(body).toContain("Bad webhook URL");
    expect(body).not.toContain("test-bot-token");
  });
});
