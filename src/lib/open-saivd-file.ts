import {decryptEnvelope, readEnvelopeId, videoTypeForFilename, type EnvelopeVersion} from "@/lib/saivd-envelope";

function bytesFromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function isSaivdFile(file: File): boolean {
  return file.name.toLowerCase().endsWith(".saivd");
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
  const body = plain.buffer.slice(plain.byteOffset, plain.byteOffset + plain.byteLength) as ArrayBuffer;
  return new File([body], filename, {type: videoTypeForFilename(filename)});
}
