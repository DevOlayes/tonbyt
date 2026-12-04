import { webcrypto } from "node:crypto";
const password = process.env.ADMIN_PASSWORD;
if (!password || password.length < 12) {
  console.error("Set ADMIN_PASSWORD to a password of at least 12 characters (read it securely; do not commit it).");
  process.exit(1);
}
const encoder = new TextEncoder();
const salt = webcrypto.getRandomValues(new Uint8Array(16));
const key = await webcrypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
const bits = await webcrypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 310000 }, key, 256);
const b64u = (bytes) => Buffer.from(bytes).toString("base64url");
console.log(["pbkdf2", "310000", b64u(salt), b64u(new Uint8Array(bits))].join("$"));
