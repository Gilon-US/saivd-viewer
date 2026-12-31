import {PutObjectCommand} from "@aws-sdk/client-s3";
import {v4 as uuidv4} from "uuid";
import {createClient} from "@/utils/supabase/server";
import {createServiceRoleClient} from "@/utils/supabase/admin";
import {getCreatorApiOrigin} from "@/lib/creator-api-origin";
import {galleryTransferAuthHeader, galleryTransferSecret} from "@/lib/gallery-transfer";
import {sameLibraryImage, sameLibraryVideo} from "@/lib/library-duplicates";
import {wasabiClient, WASABI_BUCKET} from "@/lib/wasabi";
import {storedObjectBytes} from "@/lib/billing/stored-object";

export type IncomingItem = {
  id: string;
  kind: "video" | "image";
  filename: string;
  filesize: number;
  content_type: string;
  status: string;
  error: string | null;
  source_display_aspect?: number | null;
  title?: string | null;
  description?: string | null;
};

export type IncomingBatch = {
  id: string;
  status: string;
  items: IncomingItem[];
};

export async function linkedCreatorIdForUser(userId: string): Promise<string | null> {
  const svc = createServiceRoleClient();
  const {data} = await svc.from("creator_links").select("creator_id").eq("user_id", userId).maybeSingle();
  return data?.creator_id ?? null;
}

async function creatorInternal(path: string, init?: RequestInit) {
  if (!galleryTransferSecret()) {
    throw new Error("Gallery transfer is not configured");
  }
  const response = await fetch(`${getCreatorApiOrigin()}${path}`, {
    ...init,
    headers: {
      ...galleryTransferAuthHeader(),
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });
  const body = await response.json().catch(() => ({}));
  return {response, body};
}

export async function fetchIncomingBatch(creatorId: string): Promise<IncomingBatch | null> {
  const {response, body} = await creatorInternal(`/api/internal/gallery-transfers?creatorId=${encodeURIComponent(creatorId)}`);
  if (!response.ok || !body?.success) {
    throw new Error(body?.error?.message || "Could not read waiting gallery media");
  }
  return body.data?.batch ?? null;
}

export async function postCreatorAction(payload: Record<string, unknown>) {
  const {response, body} = await creatorInternal("/api/internal/gallery-transfers", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return {response, body};
}

function extensionFor(filename: string, contentType: string, kind: "video" | "image"): string {
  const fromName = filename.includes(".") ? filename.split(".").pop() : "";
  if (fromName) return fromName.toLowerCase();
  if (kind === "video") return "mp4";
  if (contentType.includes("png")) return "png";
  if (contentType.includes("webp")) return "webp";
  return "jpg";
}

export async function copyIncomingItem(userId: string, creatorId: string, batchId: string, item: IncomingItem) {
  const supabase = await createClient();
  if (item.kind === "video") {
    const {data: existing} = await supabase.from("videos").select("filename").eq("user_id", userId).limit(10000);
    if (sameLibraryVideo(item.filename, existing ?? [])) {
      await postCreatorAction({creatorId, action: "skipped", batchId, itemId: item.id});
      return {status: "skipped" as const};
    }
  } else {
    const {data: existing} = await supabase.from("images").select("filename").eq("user_id", userId).limit(10000);
    if (sameLibraryImage(item.filename, existing ?? [])) {
      await postCreatorAction({creatorId, action: "skipped", batchId, itemId: item.id});
      return {status: "skipped" as const};
    }
  }

  const download = await postCreatorAction({creatorId, action: "download", batchId, itemId: item.id});
  const downloadUrl = download.body?.data?.download_url as string | undefined;
  const meta = (download.body?.data?.item ?? item) as IncomingItem;
  if (!download.response.ok || !downloadUrl) {
    throw new Error(download.body?.error?.message || "Could not download the watermarked file");
  }

  const fileRes = await fetch(downloadUrl, {cache: "no-store"});
  if (!fileRes.ok) throw new Error(`Download failed (${fileRes.status})`);
  const bytes = Buffer.from(await fileRes.arrayBuffer());
  const ext = extensionFor(meta.filename, meta.content_type, meta.kind);
  const key =
    meta.kind === "video"
      ? `uploads/${userId}/${Date.now()}-${uuidv4()}.${ext}`
      : `images/${userId}/${Date.now()}-${uuidv4()}.${ext}`;

  await wasabiClient.send(
    new PutObjectCommand({
      Bucket: WASABI_BUCKET,
      Key: key,
      Body: bytes,
      ContentType: meta.content_type,
    }),
  );

  const storedBytes = (await storedObjectBytes(key)) ?? bytes.length;
  if (meta.kind === "video") {
    const {error} = await supabase.from("videos").insert({
      user_id: userId,
      filename: meta.filename,
      filesize: storedBytes,
      content_type: meta.content_type,
      original_url: key,
      source_display_aspect: meta.source_display_aspect ?? null,
      title: meta.title ?? null,
      description: meta.description ?? null,
      status: "uploaded",
      upload_date: new Date().toISOString(),
    });
    if (error) throw new Error("Failed to store the copied video");
  } else {
    const {error} = await supabase.from("images").insert({
      user_id: userId,
      filename: meta.filename,
      file_size: storedBytes,
      content_type: meta.content_type,
      original_url: key,
      title: meta.title ?? null,
      description: meta.description ?? null,
      status: "uploaded",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error("Failed to store the copied image");
  }

  await postCreatorAction({creatorId, action: "copied", batchId, itemId: item.id});
  return {status: "copied" as const};
}
