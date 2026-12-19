import {createHash} from "crypto";
import {GetObjectCommand, ListObjectsV2Command, PutObjectCommand} from "@aws-sdk/client-s3";
import sodium from "libsodium-wrappers";
import {wasabiClient, WASABI_BUCKET} from "@/lib/wasabi";
import type {EnvelopeMeta, EnvelopeVersion} from "@/lib/saivd-envelope";

export type StoredEnvelope = EnvelopeMeta & {
  envelopeId: string;
  assetType?: "video" | "image";
  title?: string | null;
  description?: string | null;
  sha256: string;
  wrappedKey: string;
  nonce: string;
  kekId: string;
};

function kekFromEnv(kekId: string): Uint8Array {
  if (kekId === "env-v1") {
    const dedicated = process.env.SAIVD_ENVELOPE_KEK?.trim();
    if (!dedicated) throw new Error("Envelope key encryption is not configured");
    const raw = Buffer.from(dedicated, "base64");
    if (raw.length !== 32) throw new Error("SAIVD_ENVELOPE_KEK must be 32 bytes encoded as base64");
    return new Uint8Array(raw);
  }
  if (kekId === "service-role-sha256") {
    const fallback = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!fallback) throw new Error("Envelope key encryption is not configured");
    return new Uint8Array(createHash("sha256").update(fallback).digest());
  }
  throw new Error("Envelope key encryption is not configured");
}

function isMissingObject(error: unknown): boolean {
  if (typeof error !== "object" || !error) return false;
  const name = "name" in error ? String(error.name) : "";
  const status = "$metadata" in error
    ? (error as {$metadata?: {httpStatusCode?: number}}).$metadata?.httpStatusCode
    : undefined;
  return status === 404 || name === "NoSuchKey" || name === "NotFound";
}

async function readObject(bucket: string, key: string): Promise<string> {
  const object = await wasabiClient.send(new GetObjectCommand({Bucket: bucket, Key: key}));
  const body = object.Body;
  if (!body || typeof body.transformToString !== "function") {
    throw new Error("Envelope record is missing");
  }
  return body.transformToString();
}

async function findLegacyKey(bucket: string, envelopeId: string): Promise<string | null> {
  const suffix = `/${envelopeId}.json`;
  let token: string | undefined;
  for (let page = 0; page < 20; page++) {
    const listed = await wasabiClient.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: "envelopes/",
        ContinuationToken: token,
      }),
    );
    const match = listed.Contents?.find((item) => item.Key?.endsWith(suffix) && !item.Key.includes("/by-id/"));
    if (match?.Key) return match.Key;
    if (!listed.IsTruncated || !listed.NextContinuationToken) return null;
    token = listed.NextContinuationToken;
  }
  return null;
}

async function loadFromBucket(bucket: string, envelopeId: string): Promise<string | null> {
  const byIdKey = `envelopes/by-id/${envelopeId}.json`;
  try {
    return await readObject(bucket, byIdKey);
  } catch (error) {
    if (!isMissingObject(error)) throw error;
  }
  const legacyKey = await findLegacyKey(bucket, envelopeId);
  if (!legacyKey) return null;
  const raw = await readObject(bucket, legacyKey);
  await wasabiClient.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: byIdKey,
      Body: raw,
      ContentType: "application/json",
    }),
  );
  return raw;
}

export async function loadEnvelopeRecord(envelopeId: string): Promise<StoredEnvelope> {
  const raw = await loadFromBucket(WASABI_BUCKET, envelopeId);
  if (!raw) throw new Error("Envelope record is missing");
  const parsed = JSON.parse(raw) as StoredEnvelope;
  if (parsed.envelopeId !== envelopeId || (parsed.version !== "upload" && parsed.version !== "watermarked")) {
    throw new Error("Envelope record is invalid");
  }
  return parsed;
}

export async function unwrapContentKey(record: StoredEnvelope): Promise<Uint8Array> {
  await sodium.ready;
  const kek = kekFromEnv(record.kekId);
  const opened = sodium.crypto_secretbox_open_easy(
    Buffer.from(record.wrappedKey, "base64"),
    Buffer.from(record.nonce, "base64"),
    kek,
  );
  if (!opened) throw new Error("Could not unwrap the envelope key");
  return opened;
}

export function envelopeMeta(record: StoredEnvelope): EnvelopeMeta {
  const version: EnvelopeVersion = record.version;
  return {assetId: record.assetId, version, filename: record.filename};
}
