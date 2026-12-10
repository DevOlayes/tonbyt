import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "./index";
import { createSessionToken } from "./session";
import { createAdminSession } from "./admin-auth";

const secret = "test-session-secret-that-is-long-enough";
const telegramId = "123456";
const session = () => createSessionToken(telegramId, secret);

function createDatabase() {
  const supportInserts: unknown[][] = [];
  const supportReads: unknown[][] = [];
  const admin: {id:string;is_active:number;role:"owner"|"admin"|"support"|"viewer";email:string} = {id:"admin-1",is_active:1,role:"viewer",email:"viewer@example.test"};
  let platformPaused = false;
  const user: Record<string, unknown> = {
    id: "user-1",
    telegram_id: "2768409",
    first_name: "Taylor",
    last_name: null,
    username: "taylor",
    language_code: "en",
    photo_url: null,
    display_name: null,
    onboarding_completed_at: null,
    created_at: "2026-12-01 10:00:00",
  };
  return {
    user,
    supportInserts,
    supportReads,
    admin,
    set platformPaused(value:boolean) { platformPaused=value; },
    async batch(statements: Array<{ run: () => Promise<{ meta: { changes: number } }> }>) {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      return results;
    },
    prepare(sql: string) {
      let values: unknown[] = [];
      return {
        bind(...args: unknown[]) { values = args; return this; },
        async all() { if(sql.includes("admin_platform_controls"))return {results:[{control_key:"platform_paused",enabled:platformPaused?1:0},{control_key:"core_enabled",enabled:1},{control_key:"notifications_enabled",enabled:1}]}; if(sql.includes("FROM admin_support_cases WHERE user_id=?"))supportReads.push(values); return { results: [] }; },
        async run() {
          if (sql.startsWith("INSERT INTO admin_support_cases")) supportInserts.push(values);
          if (sql.startsWith("UPDATE users SET display_name=")) {
            user.display_name = values[0];
            if (sql.includes("onboarding_completed_at=CURRENT_TIMESTAMP")) {
              user.onboarding_completed_at = "2026-12-04 12:00:00";
            }
            return { meta: { changes: 1 } };
          }
          return { meta: { changes: 1 } };
        },
        async first() {
          if (sql.includes("SELECT hex(media_blob) AS media_hex")) return {media_hex:"FFD8FFE000",content_type:"image/jpeg"};
          if (sql.includes("SELECT id FROM admin_users WHERE email=?")) return null;
          if (sql.includes("SELECT id FROM users WHERE telegram_id=?")) return {id:values[0]==="654321"?"user-2":"user-1"};
          if (sql.includes("SELECT is_active,role,email FROM admin_users")) return { ...admin };
          if (sql.includes("identity_results")) return null;
          if (sql.includes("SELECT currency,balance")) return null;
          return { ...user };
        },
      };
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("authenticated profile endpoints", () => {
  let db: ReturnType<typeof createDatabase>;
  let env: Record<string, unknown>;

  beforeEach(() => {
    db = createDatabase();
    env = { DB: db, SESSION_SECRET: secret, TELEGRAM_BOT_TOKEN: "test-bot-token" };
  });

  it("falls back to the Telegram Mini App photo_url when Bot API photo lookup fails", async () => {
    const token = await session();
    db.user.photo_url = "https://t.me/i/userpic/320/test-photo.jpg";
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("getUserProfilePhotos")) throw new Error("Telegram Bot API temporarily unavailable");
      return new Response(new Uint8Array([0xff,0xd8,0xff,0xd9]), {
        status: 200,
        headers: { "Content-Type": "image/jpeg", "Content-Length": "4" },
      });
    }));
    const response = await app.fetch(new Request("https://tonbyt.test/api/me/avatar", {
      headers: { Authorization: `Bearer ${token}` },
    }), env as never);
    expect(response.status).toBe(200);
    const body = await response.json() as { dataUrl: string };
    expect(body.dataUrl).toBe("data:image/jpeg;base64,/9j/2Q==");
  });

  it("sets baseline browser security headers on API responses", async () => {
    const response = await app.fetch(new Request("https://tonbyt.test/api/profile", { method: "PATCH" }), env as never);
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(response.headers.get("Permissions-Policy")).toBe("camera=(), microphone=(), geolocation=()");
    expect(response.headers.get("Cross-Origin-Resource-Policy")).toBe("same-origin");
    expect(response.headers.get("Strict-Transport-Security")).toContain("max-age=31536000");
  });

  it("requires a valid Telegram session", async () => {
    const response = await app.fetch(new Request("https://tonbyt.test/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: "Taylor" }),
    }), env as never);
    expect(response.status).toBe(401);
  });

  it("rejects a previously issued token after the member session version is incremented", async () => {
    const token = await session();
    db.user.session_version = 1;
    const response = await app.fetch(new Request("https://tonbyt.test/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ displayName: "Taylor" }),
    }), env as never);
    expect(response.status).toBe(401);
  });

  it("marks onboarding complete only through the onboarding endpoint", async () => {
    const token = await session();
    const response = await app.fetch(new Request("https://tonbyt.test/api/onboarding/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ displayName: "Taylor Member" }),
    }), env as never);
    expect(response.status).toBe(200);
    const body = await response.json() as { user: { display_name: string; onboarding_completed_at: string } };
    expect(body.user.display_name).toBe("Taylor Member");
    expect(body.user.onboarding_completed_at).toBeTruthy();
  });

  it("allows profile edits without silently completing onboarding", async () => {
    const token = await session();
    const response = await app.fetch(new Request("https://tonbyt.test/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ displayName: "Taylor Updated" }),
    }), env as never);
    expect(response.status).toBe(200);
    const body = await response.json() as { user: { display_name: string; onboarding_completed_at: string | null } };
    expect(body.user.display_name).toBe("Taylor Updated");
    expect(body.user.onboarding_completed_at).toBeNull();
  });

  it("validates analytics date ranges and returns the selected window", async () => {
    db.admin.role="owner";db.admin.email="owner@example.test";
    const token=await createAdminSession({sub:"admin-1",email:"owner@example.test",role:"owner"},secret);
    const headers={Authorization:`Bearer ${token}`};
    const invalid=await app.fetch(new Request("https://tonbyt.test/api/admin/analytics?from=2026-12-08&to=2026-12-01",{headers}),env as never);
    expect(invalid.status).toBe(400);
    const valid=await app.fetch(new Request("https://tonbyt.test/api/admin/analytics?from=2026-12-01&to=2026-12-07",{headers}),env as never);
    expect(valid.status).toBe(200);
    const body=await valid.json() as {range:{from:string;to:string}};
    expect(body.range).toEqual({from:"2026-12-01",to:"2026-12-07"});
  });

  it("denies viewer access to notification authoring, dispatch and risk scans", async () => {
    const token=await createAdminSession({sub:"admin-1",email:"viewer@example.test",role:"viewer"},secret);
    const headers={"Content-Type":"application/json",Authorization:`Bearer ${token}`};
    const campaign=await app.fetch(new Request("https://tonbyt.test/api/admin/notification-campaigns",{method:"POST",headers,body:JSON.stringify({title:"Test notice",message:"This is an operational test notice."})}),env as never);
    expect(campaign.status).toBe(403);
    const dispatch=await app.fetch(new Request("https://tonbyt.test/api/admin/notification-campaigns/campaign-1/dispatch",{method:"POST",headers}),env as never);
    expect(dispatch.status).toBe(403);
    const scan=await app.fetch(new Request("https://tonbyt.test/api/admin/risk-signals/scan",{method:"POST",headers}),env as never);
    expect(scan.status).toBe(403);
  });

  it("records a human review outcome for an automated risk signal", async () => {
    db.admin.role="support";db.admin.email="support@example.test";
    const token=await createAdminSession({sub:"admin-1",email:"support@example.test",role:"support"},secret);
    const response=await app.fetch(new Request("https://tonbyt.test/api/admin/risk-signals/signal-1",{
      method:"PATCH",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},
      body:JSON.stringify({status:"reviewed",notes:"Reviewed evidence; no further action required."}),
    }),env as never);
    expect(response.status).toBe(200);
  });

  it("blocks owner notification dispatch while the platform is paused", async () => {
    db.admin.role="owner";db.admin.email="owner@example.test";db.platformPaused=true;
    const token=await createAdminSession({sub:"admin-1",email:"owner@example.test",role:"owner"},secret);
    const response=await app.fetch(new Request("https://tonbyt.test/api/admin/notification-campaigns/campaign-1/dispatch",{
      method:"POST",headers:{Authorization:`Bearer ${token}`},
    }),env as never);
    expect(response.status).toBe(423);
  });

  it("enforces the emergency platform pause on reward-bearing member actions", async () => {
    db.platformPaused=true;
    const token=await session();
    const response=await app.fetch(new Request("https://tonbyt.test/api/core/collect",{
      method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:"{}",
    }),env as never);
    expect(response.status).toBe(503);
    const body=await response.json() as {code:string};
    expect(body.code).toBe("PLATFORM_PAUSED");
  });

  it("denies viewer access to owner-only administrator and export operations", async () => {
    const token = await createAdminSession({sub:"admin-1",email:"viewer@example.test",role:"viewer"},secret);
    const create = await app.fetch(new Request("https://tonbyt.test/api/admin/admins", {
      method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},
      body:JSON.stringify({email:"new@example.test",password:"long-test-password",role:"support"}),
    }),env as never);
    expect(create.status).toBe(403);
    const exportResponse = await app.fetch(new Request("https://tonbyt.test/api/admin/users/export.csv", {
      headers:{Authorization:`Bearer ${token}`},
    }),env as never);
    expect(exportResponse.status).toBe(403);
  });

  it("prevents an owner from deactivating their own administrator account", async () => {
    db.admin.id="admin-1";db.admin.role="owner";db.admin.email="owner@example.test";
    const token = await createAdminSession({sub:"admin-1",email:"owner@example.test",role:"owner"},secret);
    const response = await app.fetch(new Request("https://tonbyt.test/api/admin/admins/admin-1", {
      method:"PATCH",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},
      body:JSON.stringify({active:false}),
    }),env as never);
    expect(response.status).toBe(400);
  });

  it("scopes support case history to the authenticated member", async () => {
    const firstToken=await session();
    const secondToken=await createSessionToken("654321",secret);
    const first=await app.fetch(new Request("https://tonbyt.test/api/support/cases",{headers:{Authorization:`Bearer ${firstToken}`}}),env as never);
    const second=await app.fetch(new Request("https://tonbyt.test/api/support/cases",{headers:{Authorization:`Bearer ${secondToken}`}}),env as never);
    expect(first.status).toBe(200);expect(second.status).toBe(200);
    expect(db.supportReads.map(values=>values[0])).toEqual(["user-1","user-2"]);
  });

  it("supports owner-controlled administrator creation, role changes and deactivation", async () => {
    db.admin.role="owner";db.admin.email="owner@example.test";
    const token=await createAdminSession({sub:"admin-1",email:"owner@example.test",role:"owner"},secret);
    const headers={"Content-Type":"application/json",Authorization:`Bearer ${token}`};
    const created=await app.fetch(new Request("https://tonbyt.test/api/admin/admins",{method:"POST",headers,body:JSON.stringify({email:"support@example.test",password:"a-strong-test-password",role:"support"})}),env as never);
    expect(created.status).toBe(201);
    const invalidOwner=await app.fetch(new Request("https://tonbyt.test/api/admin/admins",{method:"POST",headers,body:JSON.stringify({email:"owner2@example.test",password:"a-strong-test-password",role:"owner"})}),env as never);
    expect(invalidOwner.status).toBe(400);
    const role=await app.fetch(new Request("https://tonbyt.test/api/admin/admins/admin-2",{method:"PATCH",headers,body:JSON.stringify({active:true,role:"viewer"})}),env as never);
    expect(role.status).toBe(200);
    const deactivated=await app.fetch(new Request("https://tonbyt.test/api/admin/admins/admin-2",{method:"PATCH",headers,body:JSON.stringify({active:false})}),env as never);
    expect(deactivated.status).toBe(200);
  });

  it("allows only the owner to record administrator access reviews", async () => {
    const viewerToken=await createAdminSession({sub:"admin-1",email:"viewer@example.test",role:"viewer"},secret);
    const denied=await app.fetch(new Request("https://tonbyt.test/api/admin/admins/admin-2/access-review",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${viewerToken}`},body:JSON.stringify({decision:"retained",notes:"Quarterly access review complete."})}),env as never);
    expect(denied.status).toBe(403);
    db.admin.role="owner";db.admin.email="owner@example.test";
    const ownerToken=await createAdminSession({sub:"admin-1",email:"owner@example.test",role:"owner"},secret);
    const allowed=await app.fetch(new Request("https://tonbyt.test/api/admin/admins/admin-2/access-review",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${ownerToken}`},body:JSON.stringify({decision:"retained",notes:"Quarterly access review complete."})}),env as never);
    expect(allowed.status).toBe(200);
  });

  it("requires authentication before accepting a support case", async () => {
    const response = await app.fetch(new Request("https://tonbyt.test/api/support/cases", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category: "other", subject: "Help please", description: "I need help with my account." }),
    }), env as never);
    expect(response.status).toBe(401);
    expect(db.supportInserts).toHaveLength(0);
  });

  it("validates and stores a support case against the authenticated member", async () => {
    const token = await session();
    const invalid = await app.fetch(new Request("https://tonbyt.test/api/support/cases", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ category: "other", subject: "No", description: "Short" }),
    }), env as never);
    expect(invalid.status).toBe(400);
    expect(db.supportInserts).toHaveLength(0);

    const response = await app.fetch(new Request("https://tonbyt.test/api/support/cases", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ category: "reward", subject: "Missing reward", description: "My approved task reward is not showing in my balance." }),
    }), env as never);
    expect(response.status).toBe(201);
    expect(db.supportInserts).toHaveLength(1);
    expect(db.supportInserts[0][1]).toBe("user-1");
    expect(db.supportInserts[0][2]).toBe("reward");
  });

  it("rejects display names outside the supported length", async () => {
    const token = await session();
    const response = await app.fetch(new Request("https://tonbyt.test/api/onboarding/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ displayName: "A" }),
    }), env as never);
    expect(response.status).toBe(400);
  });
  it("serves Story media from the stable D1 hex representation as JPEG bytes", async () => {
    const token = "a".repeat(64);
    const response = await app.fetch(new Request(`https://tonbyt.test/api/share/media/${token}`), env as never);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/jpeg");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([0xff,0xd8,0xff,0xe0,0x00]));
  });

});
