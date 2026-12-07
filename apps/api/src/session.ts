const encoder = new TextEncoder();
const decoder = new TextDecoder();
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

// Copy into a standalone ArrayBuffer so Web Crypto accepts it with current
// TypeScript DOM definitions (Uint8Array<ArrayBufferLike> is too broad).
function toArrayBuffer(value: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(value.byteLength);
  new Uint8Array(buffer).set(value);
  return buffer;
}

function base64UrlEncode(value: Uint8Array): string {
  let binary = "";
  value.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function base64UrlDecode(value: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("Invalid base64url value");
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  const decoded = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  // Reject non-canonical encodings: permissive decoders can map altered
  // trailing characters to the same bytes when unused pad bits differ.
  if (base64UrlEncode(decoded) !== value) throw new Error("Non-canonical base64url value");
  return decoded;
}

async function signingKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", toArrayBuffer(encoder.encode(secret)), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function createSessionToken(telegramId: string, secret: string, version = 0): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(encoder.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const payload = base64UrlEncode(encoder.encode(JSON.stringify({ sub: telegramId, iat: now, exp: now + SESSION_TTL_SECONDS, ver: version })));
  const input = `${header}.${payload}`;
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", await signingKey(secret), toArrayBuffer(encoder.encode(input))));
  return `${input}.${base64UrlEncode(signature)}`;
}

export type SessionClaims = { sub: string; exp: number; ver: number };

export async function verifySessionTokenClaims(token: string, secret: string): Promise<SessionClaims | null> {
  if (token.length > 4096) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerPart, payloadPart, signaturePart] = parts;
  try {
    const header = JSON.parse(decoder.decode(base64UrlDecode(headerPart))) as { alg?: string };
    if (header.alg !== "HS256") return null;
    const valid = await crypto.subtle.verify(
      "HMAC",
      await signingKey(secret),
      toArrayBuffer(base64UrlDecode(signaturePart)),
      toArrayBuffer(encoder.encode(`${headerPart}.${payloadPart}`)),
    );
    if (!valid) return null;
    const payload = JSON.parse(decoder.decode(base64UrlDecode(payloadPart))) as { sub?: string; exp?: number; ver?: number };
    if (typeof payload.sub !== "string" || !payload.sub || typeof payload.exp !== "number" || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    // Tokens issued before versioned revocation remain version zero.
    const ver = payload.ver === undefined ? 0 : payload.ver;
    if (!Number.isSafeInteger(ver) || ver < 0) return null;
    return { sub: payload.sub, exp: payload.exp, ver };
  } catch {
    return null;
  }
}

export async function verifySessionToken(token: string, secret: string): Promise<string | null> {
  const claims = await verifySessionTokenClaims(token, secret);
  return claims?.sub ?? null;
}
