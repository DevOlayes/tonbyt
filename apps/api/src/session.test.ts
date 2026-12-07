import { describe, expect, it } from "vitest";
import { createSessionToken, verifySessionToken, verifySessionTokenClaims } from "./session";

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

  it("carries a per-user version that can revoke older sessions", async () => {
    const oldToken = await createSessionToken("123456", "a-long-test-session-secret", 0);
    const newToken = await createSessionToken("123456", "a-long-test-session-secret", 1);
    await expect(verifySessionTokenClaims(oldToken, "a-long-test-session-secret")).resolves.toMatchObject({ sub: "123456", ver: 0 });
    await expect(verifySessionTokenClaims(newToken, "a-long-test-session-secret")).resolves.toMatchObject({ sub: "123456", ver: 1 });
  });

  it("treats pre-version tokens as version zero", async () => {
    const token = await createSessionToken("123456", "a-long-test-session-secret", 0);
    await expect(verifySessionTokenClaims(token, "a-long-test-session-secret")).resolves.toMatchObject({ ver: 0 });
  });

  it("rejects malformed tokens", async () => {
    await expect(verifySessionToken("not-a-token", "secret")).resolves.toBeNull();
  });
});
