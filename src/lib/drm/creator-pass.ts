import {createHmac, createPublicKey, timingSafeEqual, verify} from "node:crypto";

export type CreatorPass = {
  iss: string;
  aud: string;
  sub: string;
  name: string;
  plan: string;
  planEndsAt: string;
  jti: string;
  iat: number;
  exp: number;
};

function pem(value: string) {
  let text = value.trim();
  if (text.startsWith("\"") && text.endsWith("\"")) text = text.slice(1, -1);
  return text.includes("\\n") ? text.replace(/\\n/g, "\n") : text;
}

export function readCreatorPass(pass: string): CreatorPass | null {
  const raw = process.env.DRM_PASS_PUBLIC_KEY?.trim();
  if (!raw) return null;
  const parts = pass.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  try {
    const ok = verify(null, Buffer.from(payload), createPublicKey(pem(raw)), Buffer.from(signature, "base64url"));
    if (!ok) return null;
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as CreatorPass;
    const aud = process.env.NEXT_PUBLIC_APP_URL || "http://127.0.0.1:3101";
    const iss = process.env.NEXT_PUBLIC_SAIVD_API_URL || "http://localhost:3100";
    if (claims.aud !== aud && claims.aud !== "http://127.0.0.1:3101") return null;
    if (claims.iss !== iss && claims.iss !== "http://localhost:3100") return null;
    if (typeof claims.exp !== "number" || claims.exp <= Math.floor(Date.now() / 1000)) return null;
    if (!claims.sub || !claims.jti || !claims.name) return null;
    return claims;
  } catch {
    return null;
  }
}

function cookieSecret() {
  return process.env.DRM_LINK_SECRET || "";
}

export function sealPassCookie(claims: CreatorPass): string {
  const payload = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const mac = createHmac("sha256", cookieSecret()).update(payload).digest("base64url");
  return `${payload}.${mac}`;
}

export function openPassCookie(value: string | undefined): CreatorPass | null {
  if (!value || !cookieSecret()) return null;
  const [payload, mac] = value.split(".");
  if (!payload || !mac) return null;
  const expected = createHmac("sha256", cookieSecret()).update(payload).digest("base64url");
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as CreatorPass;
    if (claims.exp <= Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch {
    return null;
  }
}

export function placeholderEmail(creatorId: string) {
  return `creator-${creatorId}@accounts.saivd.invalid`;
}

export function isPlaceholderEmail(email: string | null | undefined) {
  return Boolean(email && email.endsWith("@accounts.saivd.invalid"));
}
