const encoder = new TextEncoder();

function toArrayBuffer(value: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(value.byteLength);
  new Uint8Array(buffer).set(value);
  return buffer;
}

function toHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((value) => value.toString(16).padStart(2, "0")).join("");
}

async function hmac(key: Uint8Array, value: string): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    toArrayBuffer(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return crypto.subtle.sign("HMAC", cryptoKey, toArrayBuffer(encoder.encode(value)));
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let i = 0; i < left.length; i += 1) mismatch |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return mismatch === 0;
}

export type TelegramUser = {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  photo_url?: string;
};

export async function validateTelegramInitData(
  rawInitData: string,
  botToken: string,
  maxAgeSeconds = 86_400,
): Promise<TelegramUser | null> {
  if (!rawInitData || rawInitData.length > 16_384) return null;

  const params = new URLSearchParams(rawInitData);
  const seenKeys = new Set<string>();
  for (const key of params.keys()) {
    if (seenKeys.has(key)) return null;
    seenKeys.add(key);
  }
  const suppliedHash = params.get("hash");
  const authDate = Number(params.get("auth_date"));
  if (!suppliedHash || !/^[a-f0-9]{64}$/i.test(suppliedHash)) return null;
  if (!Number.isInteger(authDate)) return null;

  const now = Math.floor(Date.now() / 1000);
  if (authDate > now + 60 || now - authDate > maxAgeSeconds) return null;

  const pairs: string[] = [];
  params.forEach((value, key) => {
    if (key !== "hash") pairs.push(`${key}=${value}`);
  });
  pairs.sort();
  const dataCheckString = pairs.join("\n");

  const secretKey = new Uint8Array(await hmac(encoder.encode("WebAppData"), botToken));
  const calculatedHash = toHex(await hmac(secretKey, dataCheckString));
  if (!constantTimeEqual(calculatedHash, suppliedHash.toLowerCase())) return null;

  const userValue = params.get("user");
  if (!userValue) return null;
  try {
    const user = JSON.parse(userValue) as TelegramUser;
    if (!Number.isSafeInteger(user.id) || user.id <= 0 || typeof user.first_name !== "string") return null;
    return user;
  } catch {
    return null;
  }
}
