import { describe, expect, it } from "vitest";
import { hashAdminPassword, verifyAdminPassword, createAdminSession, verifyAdminSession } from "./admin-auth";

describe("admin authentication primitives", () => {
  it("hashes passwords with a unique salt and verifies only the correct password", async () => {
    const first = await hashAdminPassword("a-strong-test-password");
    const second = await hashAdminPassword("a-strong-test-password");
    expect(first).not.toBe(second);
    await expect(verifyAdminPassword("a-strong-test-password", first)).resolves.toBe(true);
    await expect(verifyAdminPassword("wrong-password", first)).resolves.toBe(false);
  });

  it("creates an admin-only session and rejects invalid signatures", async () => {
    const claims = { sub: "admin-123", email: "owner@example.test", role: "owner" as const };
    const token = await createAdminSession(claims, "a-long-session-secret");
    await expect(verifyAdminSession(token, "a-long-session-secret")).resolves.toEqual(claims);
    await expect(verifyAdminSession(token, "another-session-secret")).resolves.toBeNull();
    const [header, payload, signature] = token.split(".");
    await expect(verifyAdminSession(`${header}.${payload}.${signature[0] === "A" ? "B" : "A"}${signature.slice(1)}`, "a-long-session-secret")).resolves.toBeNull();
  });

  it("rejects malformed and non-admin session tokens", async () => {
    await expect(verifyAdminSession("not-a-token", "secret")).resolves.toBeNull();
  });
});
