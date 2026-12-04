import { describe, expect, it, vi } from "vitest";
import app from "./index";

const secret = "test-session-secret-that-is-long-enough";

function createDb() {
  const batch = vi.fn().mockResolvedValue([]);
  return {
    batch,
    prepare(sql: string) {
      return {
        bind() { return this; },
        async first() {
          if (sql.includes("FROM identity_share_links l JOIN identity_share_consents")) {
            return {
              id: "share-1",
              card_type: "full",
              identity_result_id: "identity-1",
              seniority_category: "Telegram Veteran",
              activity_category: "Telegram Powerhouse",
              combined_title: "The Telegram Powerhouse Veteran",
            };
          }
          return null;
        },
        async all() { return { results: [] }; },
        async run() { return { meta: { changes: 1 } }; },
      };
    },
  };
}

describe("identity history and sharing routes", () => {
  it("protects identity history and consent endpoints with a Telegram session", async () => {
    const db = createDb();
    const history = await app.fetch(new Request("https://tonbyt.test/api/identity/history"), {
      DB: db, SESSION_SECRET: secret,
    } as never);
    const consent = await app.fetch(new Request("https://tonbyt.test/api/identity/share-consent", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accepted: true }),
    }), { DB: db, SESSION_SECRET: secret } as never);
    expect(history.status).toBe(401);
    expect(consent.status).toBe(401);
  });

  it("rejects malformed public share tokens without database access", async () => {
    const db = createDb();
    const response = await app.fetch(new Request("https://tonbyt.test/api/identity/shares/preview", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: "not-a-token" }),
    }), { DB: db, SESSION_SECRET: secret } as never);
    expect(response.status).toBe(404);
    expect(db.batch).not.toHaveBeenCalled();
  });

  it("returns a title teaser and records a click without exposing percentiles", async () => {
    const db = createDb();
    const token = "a".repeat(64);
    const response = await app.fetch(new Request("https://tonbyt.test/api/identity/shares/preview", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }),
    }), { DB: db, SESSION_SECRET: secret } as never);
    expect(response.status).toBe(200);
    const body = await response.json() as { preview: Record<string, unknown> };
    expect(body.preview.combinedTitle).toBe("The Telegram Powerhouse Veteran");
    expect(body.preview.percentiles).toBe("hidden_until_identity_discovery");
    expect(body.preview).not.toHaveProperty("seniorityPercentile");
    expect(body.preview).not.toHaveProperty("activityPercentile");
    expect(db.batch).toHaveBeenCalledOnce();
  });
});
