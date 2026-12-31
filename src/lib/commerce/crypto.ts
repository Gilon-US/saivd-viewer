import {createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomUUID} from "node:crypto";

export function commerceSecret(): string {
  const secret = process.env.LICENSE_COMMERCE_SECRET || process.env.DRM_LINK_SECRET || "";
  if (secret.length < 32) throw new Error("LICENSE_COMMERCE_SECRET or DRM_LINK_SECRET must be at least 32 characters");
  return secret;
}

export function offerToken(offerId: string): string {
  return createHmac("sha256", commerceSecret()).update(`offer:${offerId}`).digest("base64url");
}

export function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function keyBytes(): Buffer {
  return createHash("sha256").update(commerceSecret()).digest();
}

export function encryptText(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyBytes(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${enc.toString("base64url")}`;
}

export function decryptText(payload: string): string {
  const [ivRaw, tagRaw, dataRaw] = payload.split(".");
  if (!ivRaw || !tagRaw || !dataRaw) throw new Error("Invalid encrypted payload");
  const decipher = createDecipheriv("aes-256-gcm", keyBytes(), Buffer.from(ivRaw, "base64url"));
  decipher.setAuthTag(Buffer.from(tagRaw, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(dataRaw, "base64url")), decipher.final()]).toString("utf8");
}

export function newId(): string {
  return randomUUID();
}
