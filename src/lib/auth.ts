export const SESSION_COOKIE_NAME = "kk_session";

function getConfiguredPin(): string {
  return (process.env.APP_PIN ?? "").trim();
}

export function isPinEnabled(): boolean {
  return getConfiguredPin().length > 0;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function signPayload(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function verifyPinInput(pin: string): boolean {
  const expected = getConfiguredPin();
  if (!expected) return true;
  return constantTimeEqual(pin.trim(), expected);
}

export async function createSessionToken(): Promise<string> {
  const pin = getConfiguredPin();
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 30; // 30 days
  const payload = `kk.${exp}`;
  const sig = await signPayload(payload, `kk-secret:${pin}`);
  return `${payload}.${sig}`;
}

export async function verifySessionToken(token?: string | null): Promise<boolean> {
  if (!isPinEnabled()) return true;
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [prefix, expStr, sig] = parts;
  if (prefix !== "kk") return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expectedSig = await signPayload(
    `${prefix}.${expStr}`,
    `kk-secret:${getConfiguredPin()}`
  );
  return constantTimeEqual(sig, expectedSig);
}
