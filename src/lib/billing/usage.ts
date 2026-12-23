import {HeadObjectCommand, ListObjectsV2Command} from "@aws-sdk/client-s3";
import {wasabiClient, WASABI_BUCKET} from "@/lib/wasabi";
import {createServiceRoleClient} from "@/utils/supabase/admin";
import {storageKeyFromRef, viewerStoragePrefixes} from "@/lib/billing/keys";
import {isPlaceholderEmail} from "@/lib/drm/creator-pass";

async function listPrefixBytes(prefix: string): Promise<{bytes: number; keys: Set<string>}> {
  const keys = new Set<string>();
  let bytes = 0;
  let token: string | undefined;
  do {
    const page = await wasabiClient.send(
      new ListObjectsV2Command({
        Bucket: WASABI_BUCKET,
        Prefix: prefix,
        ContinuationToken: token,
      }),
    );
    for (const obj of page.Contents ?? []) {
      if (!obj.Key) continue;
      keys.add(obj.Key);
      bytes += obj.Size ?? 0;
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return {bytes, keys};
}

async function headBytes(key: string): Promise<number> {
  try {
    const head = await wasabiClient.send(new HeadObjectCommand({Bucket: WASABI_BUCKET, Key: key}));
    return head.ContentLength ?? 0;
  } catch {
    return 0;
  }
}

export async function measureLocalStorageBytes(userId: string): Promise<number> {
  const seen = new Set<string>();
  let bytes = 0;
  for (const prefix of viewerStoragePrefixes(userId)) {
    const listed = await listPrefixBytes(prefix);
    bytes += listed.bytes;
    listed.keys.forEach((key) => seen.add(key));
  }

  const svc = createServiceRoleClient();
  const [{data: videos}, {data: images}] = await Promise.all([
    svc.from("videos").select("original_url, processed_url").eq("user_id", userId),
    svc.from("images").select("original_url, processed_url").eq("user_id", userId),
  ]);

  const extraKeys = new Set<string>();
  for (const video of videos ?? []) {
    for (const ref of [video.original_url, video.processed_url]) {
      const key = storageKeyFromRef(ref);
      if (key && !seen.has(key)) extraKeys.add(key);
    }
  }
  for (const image of images ?? []) {
    for (const ref of [image.original_url, image.processed_url]) {
      const key = storageKeyFromRef(ref);
      if (key && !seen.has(key)) extraKeys.add(key);
    }
  }
  for (const key of extraKeys) {
    bytes += await headBytes(key);
  }
  return bytes;
}

export async function measureLinkedViewerBytes(): Promise<number> {
  return 0;
}

export async function measureCreatorTotalBytes(userId: string): Promise<{localBytes: number; viewerBytes: number; totalBytes: number}> {
  const localBytes = await measureLocalStorageBytes(userId);
  return {localBytes, viewerBytes: 0, totalBytes: localBytes};
}

export async function isLinkedGalleryUser(userId: string): Promise<boolean> {
  const svc = createServiceRoleClient();
  const {data} = await svc.from("profiles").select("email").eq("id", userId).maybeSingle();
  if (isPlaceholderEmail(data?.email)) return true;
  const link = await svc.from("creator_links").select("user_id").eq("user_id", userId).maybeSingle();
  return Boolean(link.data?.user_id);
}
