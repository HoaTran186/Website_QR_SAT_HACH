import crypto from "crypto";

export type SessionRole = "admin" | "user";

export interface SessionInfo {
  role: SessionRole;
  username: string;
  fullName: string;
}

export const SESSION_COOKIE_NAME = "qr_sathach_session";
export const SESSION_MAX_AGE_SEC = 60 * 60 * 12; // 12 hours

function getSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.ADMIN_PASSWORD ||
    "qr-sathach-default-secret"
  );
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = String(stored || "").split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function createSessionToken(info: SessionInfo): string {
  const payload = {
    role: info.role,
    username: info.username,
    fullName: info.fullName,
    iat: Date.now(),
    exp: Date.now() + SESSION_MAX_AGE_SEC * 1000,
    jti: crypto.randomBytes(12).toString("hex"),
  };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined | null
): SessionInfo | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;

  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(data)
    .digest("base64url");

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (
      (payload?.role === "admin" || payload?.role === "user") &&
      typeof payload.exp === "number" &&
      payload.exp > Date.now()
    ) {
      return {
        role: payload.role,
        username: String(payload.username || payload.role),
        fullName: String(payload.fullName || payload.username || payload.role),
      };
    }
    return null;
  } catch {
    return null;
  }
}
