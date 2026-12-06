import sodium from "libsodium-wrappers";

export const ENVELOPE_MAGIC = new TextEncoder().encode("SAIVDENV");
export const ENVELOPE_VERSION = 1;
export const SECRETSTREAM_HEADER_BYTES = 24;
export const ENVELOPE_ID_BYTES = 16;
export const CLEAR_HEADER_BYTES = ENVELOPE_MAGIC.length + 1 + ENVELOPE_ID_BYTES + SECRETSTREAM_HEADER_BYTES;

export type EnvelopeVersion = "upload" | "watermarked";

export type EnvelopeMeta = {
  assetId: string;
  version: EnvelopeVersion;
  filename: string;
};

async function readySodium() {
  await sodium.ready;
  return sodium;
}

function asSodiumBytes(value: Uint8Array): Uint8Array {
  const out = new Uint8Array(value.byteLength);
  out.set(value);
  return out;
}

function lengthPrefixedUtf8(value: string): Uint8Array {
  const body = new TextEncoder().encode(value);
  const out = new Uint8Array(4 + body.length);
  new DataView(out.buffer).setUint32(0, body.length, false);
  out.set(body, 4);
  return out;
}

export function envelopeAdditionalData(meta: EnvelopeMeta): Uint8Array {
  const parts = [lengthPrefixedUtf8(meta.assetId), lengthPrefixedUtf8(meta.version), lengthPrefixedUtf8(meta.filename)];
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export function readEnvelopeId(file: Uint8Array): string {
  if (file.length < CLEAR_HEADER_BYTES) throw new Error("Envelope is truncated");
  const magic = file.subarray(0, ENVELOPE_MAGIC.length);
  if (!magic.every((byte, index) => byte === ENVELOPE_MAGIC[index]) || file[ENVELOPE_MAGIC.length] !== ENVELOPE_VERSION) {
    throw new Error("Unsupported envelope");
  }
  const id = file.subarray(ENVELOPE_MAGIC.length + 1, ENVELOPE_MAGIC.length + 1 + ENVELOPE_ID_BYTES);
  const hex = Array.from(id, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function readUint32(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(offset, false);
}

async function sha256(parts: Uint8Array[]): Promise<Uint8Array> {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    combined.set(part, offset);
    offset += part.length;
  }
  const digest = await crypto.subtle.digest("SHA-256", combined);
  return new Uint8Array(digest);
}

export async function decryptEnvelope(file: Uint8Array, contentKey: Uint8Array, meta: EnvelopeMeta): Promise<Uint8Array> {
  const s = await readySodium();
  const header = file.subarray(CLEAR_HEADER_BYTES - SECRETSTREAM_HEADER_BYTES, CLEAR_HEADER_BYTES);
  readEnvelopeId(file);
  const state = s.crypto_secretstream_xchacha20poly1305_init_pull(header, contentKey);
  const ad = envelopeAdditionalData(meta);
  const plainParts: Uint8Array[] = [];
  let offset = CLEAR_HEADER_BYTES;
  let sawFinal = false;
  while (offset < file.length) {
    if (offset + 4 > file.length) throw new Error("Truncated frame");
    const length = readUint32(file, offset);
    offset += 4;
    if (length <= 0 || offset + length > file.length) throw new Error("Invalid frame");
    const cipher = file.subarray(offset, offset + length);
    offset += length;
    const pulled = s.crypto_secretstream_xchacha20poly1305_pull(state, asSodiumBytes(cipher), asSodiumBytes(ad));
    if (pulled === false) throw new Error("Authentication failed");
    if (sawFinal) throw new Error("Data after final frame");
    if (pulled.tag === s.crypto_secretstream_xchacha20poly1305_TAG_FINAL) {
      sawFinal = true;
      const actual = await sha256(plainParts);
      if (pulled.message.length !== actual.length || !pulled.message.every((byte, index) => byte === actual[index])) {
        throw new Error("SHA-256 mismatch");
      }
    } else {
      plainParts.push(pulled.message);
    }
  }
  if (!sawFinal) throw new Error("Missing final frame");
  const total = plainParts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let write = 0;
  for (const part of plainParts) {
    out.set(part, write);
    write += part.length;
  }
  return out;
}

function frameCiphertext(ciphertext: Uint8Array): Uint8Array {
  const out = new Uint8Array(4 + ciphertext.length);
  new DataView(out.buffer).setUint32(0, ciphertext.length, false);
  out.set(ciphertext, 4);
  return out;
}

function envelopeIdBytes(envelopeId: string): Uint8Array {
  const hex = envelopeId.replace(/-/g, "");
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i++) out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/** Test helper. Packs bytes with the same framing the creator app writes. */
export async function encryptEnvelopeBytes(plain: Uint8Array, meta: EnvelopeMeta): Promise<{file: Uint8Array; contentKey: Uint8Array; envelopeId: string}> {
  const s = await readySodium();
  const contentKey = s.crypto_secretstream_xchacha20poly1305_keygen();
  const opened = s.crypto_secretstream_xchacha20poly1305_init_push(contentKey);
  const envelopeId = crypto.randomUUID();
  const ad = envelopeAdditionalData(meta);
  const clear = new Uint8Array(CLEAR_HEADER_BYTES);
  clear.set(ENVELOPE_MAGIC, 0);
  clear[ENVELOPE_MAGIC.length] = ENVELOPE_VERSION;
  clear.set(envelopeIdBytes(envelopeId), ENVELOPE_MAGIC.length + 1);
  clear.set(opened.header, ENVELOPE_MAGIC.length + 1 + ENVELOPE_ID_BYTES);
  const message = s.crypto_secretstream_xchacha20poly1305_push(
    opened.state,
    asSodiumBytes(plain),
    asSodiumBytes(ad),
    s.crypto_secretstream_xchacha20poly1305_TAG_MESSAGE,
  );
  const sha = await sha256([plain]);
  const final = s.crypto_secretstream_xchacha20poly1305_push(
    opened.state,
    asSodiumBytes(sha),
    asSodiumBytes(ad),
    s.crypto_secretstream_xchacha20poly1305_TAG_FINAL,
  );
  const framedMessage = frameCiphertext(message);
  const framedFinal = frameCiphertext(final);
  const file = new Uint8Array(clear.length + framedMessage.length + framedFinal.length);
  file.set(clear, 0);
  file.set(framedMessage, clear.length);
  file.set(framedFinal, clear.length + framedMessage.length);
  return {file, contentKey, envelopeId};
}

export function videoTypeForFilename(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (ext === "mov") return "video/quicktime";
  if (ext === "avi") return "video/x-msvideo";
  if (ext === "webm") return "video/webm";
  return "video/mp4";
}

export function imageTypeForFilename(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase();
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  return "image/png";
}

export function sniffImageType(bytes: Uint8Array): string | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return "image/gif";
  return null;
}
