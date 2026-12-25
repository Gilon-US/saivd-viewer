import {createHmac, timingSafeEqual} from "node:crypto";
import {requireLinkSecret} from "@/lib/drm/secret";

export const LIBRARY_SESSION_COOKIE = "drm_library_session";
export const LIBRARY_SESSION_MAX_AGE_SECONDS = 12 * 60 * 60;

export type LibrarySession = {
  libraryId: string;
  version: number;
  exp: number;
};

function sign(payload: string): string {
  return createHmac("sha256", requireLinkSecret()).update(payload).digest("base64url");
}

export function sealLibrarySession(session: LibrarySession): string {
  const payload = Buffer.from(JSON.stringify(session), "utf8").toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function openLibrarySession(value: string | undefined, now = Date.now()): LibrarySession | null {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  const expected = sign(payload);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as LibrarySession;
    if (!session.libraryId || !Number.isFinite(session.version) || !Number.isFinite(session.exp)) return null;
    if (session.exp <= now) return null;
    return session;
  } catch {
    return null;
  }
}

export function librarySessionCookie(secure: boolean) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: LIBRARY_SESSION_MAX_AGE_SECONDS,
    secure,
  };
}
