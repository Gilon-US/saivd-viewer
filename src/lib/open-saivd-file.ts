import {
  decryptEnvelope,
  imageTypeForFilename,
  readEnvelopeId,
  sniffImageType,
  videoTypeForFilename,
  type EnvelopeVersion,
} from "@/lib/saivd-envelope";

function bytesFromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function isSaivdFile(file: File): boolean {
  return file.name.toLowerCase().endsWith(".saivd");
}

const openedMeta = new WeakMap<File, {title: string | null; description: string | null}>();

export function saivdFileMeta(file: File): {title: string | null; description: string | null} | undefined {
  return openedMeta.get(file);
}

export async function openSaivdFile(file: File): Promise<File> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const envelopeId = readEnvelopeId(bytes);
  const response = await fetch(`/api/envelopes/${envelopeId}`, {credentials: "include"});
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.success) {
    throw new Error(payload.error?.message || "Could not open this protected file");
  }
  const version = payload.data?.version;
  if (version !== "upload" && version !== "watermarked") {
    throw new Error("Could not open this protected file");
  }
  const filename = typeof payload.data.filename === "string" && payload.data.filename.trim()
    ? payload.data.filename
    : "video.mp4";
  const plain = await decryptEnvelope(bytes, bytesFromBase64(payload.data.contentKey), {
    assetId: String(payload.data.assetId),
    version: version as EnvelopeVersion,
    filename,
  });
  const declared = payload.data?.assetType === "image" ? "image" : payload.data?.assetType === "video" ? "video" : null;
  const sniffed = sniffImageType(plain);
  const assetType = declared ?? (sniffed ? "image" : "video");
  const type = assetType === "image" ? sniffed ?? imageTypeForFilename(filename) : videoTypeForFilename(filename);
  const recoveredName = assetType === "image" ? filenameForImageType(filename, type) : filename;
  const body = plain.buffer.slice(plain.byteOffset, plain.byteOffset + plain.byteLength) as ArrayBuffer;
  const opened = new File([body], recoveredName, {type});
  openedMeta.set(opened, {
    title: typeof payload.data?.title === "string" ? payload.data.title : null,
    description: typeof payload.data?.description === "string" ? payload.data.description : null,
  });
  return opened;
}

function filenameForImageType(filename: string, type: string): string {
  const ext = type === "image/jpeg" ? "jpg" : type === "image/webp" ? "webp" : type === "image/gif" ? "gif" : "png";
  const stem = filename.replace(/\.[^/.]+$/, "") || "image";
  return `${stem}.${ext}`;
}

export function isImageFile(file: File): boolean {
  return file.type.startsWith("image/");
}
