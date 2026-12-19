import {createHmac} from "node:crypto";
import {requireLinkSecret} from "@/lib/drm/secret";
import {tokenHash} from "@/lib/drm/service";

export function libraryToken(libraryId: string, version: number): string {
  return createHmac("sha256", requireLinkSecret()).update(`library:${libraryId}:${version}`).digest("base64url");
}

export function libraryTokenHash(libraryId: string, version: number): string {
  return tokenHash(libraryToken(libraryId, version));
}

export function libraryLink(libraryId: string, version: number): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");
  if (!base) throw new Error("Viewer address is not configured");
  return `${base}/g/${libraryToken(libraryId, version)}`;
}
