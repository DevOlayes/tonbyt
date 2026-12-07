import { describe, expect, it } from "vitest";
import { validateTelegramInitData } from "./telegram-auth";

const encoder = new TextEncoder();
function toArrayBuffer(value: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(value.byteLength);
  new Uint8Array(buffer).set(value);
  return buffer;
}
async function hmac(key: Uint8Array, value: string): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey("raw", toArrayBuffer(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", cryptoKey, toArrayBuffer(encoder.encode(value)));
}
function hex(value: ArrayBuffer): string {
  return [...new Uint8Array(value)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function signedInitData(token: string, authDate = Math.floor(Date.now() / 1000)): Promise<string> {
  const params = new URLSearchParams({
    auth_date: String(authDate),
    query_id: "test-query",
    user: JSON.stringify({ id: 123456, first_name: "Test", username: "tester" }),
  });
  const entries: string[] = [];
  params.forEach((value, key) => entries.push(`${key}=${value}`));
  entries.sort((a, b) => a.localeCompare(b));
  const secret = new Uint8Array(await hmac(encoder.encode("WebAppData"), token));
  params.set("hash", hex(await hmac(secret, entries.join("\n"))));
  return params.toString();
}

describe("validateTelegramInitData", () => {
  it("accepts valid, recent data signed with the bot token", async () => {
    const initData = await signedInitData("test-bot-token");
    const user = await validateTelegramInitData(initData, "test-bot-token");
    expect(user?.id).toBe(123456);
    expect(user?.first_name).toBe("Test");
  });

  it("rejects a signature made with a different bot token", async () => {
    const initData = await signedInitData("test-bot-token");
    await expect(validateTelegramInitData(initData, "wrong-token")).resolves.toBeNull();
  });

  it("rejects stale and future-dated authentication data", async () => {
    const now = Math.floor(Date.now() / 1000);
    const stale = await signedInitData("test-bot-token", now - 86_401);
    const future = await signedInitData("test-bot-token", now + 120);
    await expect(validateTelegramInitData(stale, "test-bot-token")).resolves.toBeNull();
    await expect(validateTelegramInitData(future, "test-bot-token")).resolves.toBeNull();
  });

  it("rejects duplicate security-sensitive parameters, including duplicate hashes", async () => {
    const valid = await signedInitData("test-bot-token");
    const hash = new URLSearchParams(valid).get("hash");
    await expect(validateTelegramInitData(`${valid}&hash=${hash}`, "test-bot-token")).resolves.toBeNull();
    await expect(validateTelegramInitData(`${valid}&user=%7B%22id%22%3A999%2C%22first_name%22%3A%22Other%22%7D`, "test-bot-token")).resolves.toBeNull();
  });

  it("rejects missing and malformed init data", async () => {
    await expect(validateTelegramInitData("", "test-bot-token")).resolves.toBeNull();
    await expect(validateTelegramInitData("hash=bad", "test-bot-token")).resolves.toBeNull();
  });
});
