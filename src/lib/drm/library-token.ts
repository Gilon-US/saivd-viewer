import {createHmac, timingSafeEqual} from "node:crypto";
import {requireLinkSecret} from "./secret";
import {tokenHash} from "./service";

const LIBRARY_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function libraryToken(libraryId: string, version: number): string {
  return createHmac("sha256", requireLinkSecret()).update(`library:${libraryId}:${version}`).digest("base64url");
}

/** Public gallery token. Includes the library id so any environment can verify the HMAC without scanning. */
export function libraryPublicToken(libraryId: string, version: number): string {
  return `${libraryId}.${libraryToken(libraryId, version)}`;
}

export function parseLibraryPublicToken(token: string): {libraryId: string; mac: string} | null {
  const separator = token.indexOf(".");
  if (separator <= 0) return null;
  const libraryId = token.slice(0, separator);
  const mac = token.slice(separator + 1);
  if (!LIBRARY_ID.test(libraryId) || !mac) return null;
  return {libraryId, mac};
}

export function libraryMacMatches(libraryId: string, version: number, mac: string): boolean {
  const expected = libraryToken(libraryId, version);
  const left = Buffer.from(mac);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function libraryTokenHash(libraryId: string, version: number): string {
  return tokenHash(libraryPublicToken(libraryId, version));
}

export function libraryLink(libraryId: string, version: number): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");
  if (!base) throw new Error("Viewer address is not configured");
  return `${base}/g/${libraryPublicToken(libraryId, version)}`;
}
