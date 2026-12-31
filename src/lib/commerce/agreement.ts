import {readFile} from "node:fs/promises";
import path from "node:path";
import {GetObjectCommand, PutObjectCommand} from "@aws-sdk/client-s3";
import {createServiceRoleClient} from "@/utils/supabase/admin";
import {wasabiClient, WASABI_BUCKET} from "@/lib/wasabi";

export const AGREEMENT_SETTING_KEY = "licensing_agreement_pdf_key";
export const AGREEMENT_OBJECT_KEY = "legal/licensing-billing-agreement.pdf";
export const DRAFT_AGREEMENT_FILE = "licensing-billing-agreement-draft.pdf";

export async function currentAgreementKey(): Promise<string | null> {
  try {
    const {data} = await createServiceRoleClient()
      .from("app_settings")
      .select("value")
      .eq("key", AGREEMENT_SETTING_KEY)
      .maybeSingle();
    const value = typeof data?.value === "string" ? data.value.trim() : "";
    return value || null;
  } catch {
    return null;
  }
}

export async function readDraftAgreement(): Promise<Buffer> {
  const file = path.join(process.cwd(), "public", "legal", DRAFT_AGREEMENT_FILE);
  return readFile(file);
}

export async function readCurrentAgreement(): Promise<{bytes: Buffer; source: "custom" | "draft"}> {
  const key = await currentAgreementKey();
  if (key) {
    try {
      const object = await wasabiClient.send(new GetObjectCommand({Bucket: WASABI_BUCKET, Key: key}));
      const bytes = Buffer.from(await object.Body!.transformToByteArray());
      if (bytes.length) return {bytes, source: "custom"};
    } catch {
      /* fall back to the draft */
    }
  }
  return {bytes: await readDraftAgreement(), source: "draft"};
}

export async function storeAgreementPdf(bytes: Buffer, userId: string) {
  await wasabiClient.send(
    new PutObjectCommand({
      Bucket: WASABI_BUCKET,
      Key: AGREEMENT_OBJECT_KEY,
      Body: bytes,
      ContentType: "application/pdf",
    }),
  );
  const svc = createServiceRoleClient();
  const {error} = await svc.from("app_settings").upsert({
    key: AGREEMENT_SETTING_KEY,
    value: AGREEMENT_OBJECT_KEY,
    description: "Wasabi object key for the current licensing and billing agreement PDF",
    updated_at: new Date().toISOString(),
    updated_by: userId,
  });
  if (error) throw new Error(error.message);
}
