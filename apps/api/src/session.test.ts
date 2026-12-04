import { describe, expect, it } from "vitest";
import { createSessionToken, verifySessionToken } from "./session";

describe("session tokens", () => {
  it("round-trips a signed Telegram user identifier", async () => {
    const token = await createSessionToken("123456", "a-long-test-session-secret");
    await expect(verifySessionToken(token, "a-long-test-session-secret")).resolves.toBe("123456");
  });

  it("rejects tampered tokens and incorrect secrets", async () => {
    const token = await createSessionToken("123456", "a-long-test-session-secret");
    const [header, payload, signature] = token.split(".");
    const tampered = `${header}.${payload}.${signature.slice(0, -1)}x`;
    await expect(verifySessionToken(tampered, "a-long-test-session-secret")).resolves.toBeNull();
    await expect(verifySessionToken(token, "wrong-secret")).resolves.toBeNull();
  });

  it("rejects malformed tokens", async () => {
    await expect(verifySessionToken("not-a-token", "secret")).resolves.toBeNull();
  });
});
