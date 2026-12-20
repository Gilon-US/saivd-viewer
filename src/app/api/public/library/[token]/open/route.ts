import {NextRequest} from "next/server";
import {createServiceRoleClient} from "@/utils/supabase/admin";
import {tokenHash} from "@/lib/drm/link-token";
import {requireLinkSecret} from "@/lib/drm/secret";
import {mediaLifetimeSeconds} from "@/lib/drm/service";
import {publicJson, publicOptions, publicRefusal} from "@/lib/drm/public-response";
import {generatePresignedVideoUrl} from "@/lib/wasabi-urls";
import {resolveWatermarkedStorageKey} from "@/lib/video-playback-url";

export async function OPTIONS() {
  return publicOptions();
}

export async function POST(request: NextRequest, context: {params: Promise<{token: string}>}) {
  try {
    requireLinkSecret();
  } catch {
    return publicRefusal("not_found");
  }
  const {token} = await context.params;
  const body = (await request.json().catch(() => ({}))) as {itemId?: unknown};
  const itemId = typeof body.itemId === "string" ? body.itemId : "";
  if (!itemId) return publicRefusal("not_found");
  const svc = createServiceRoleClient();
  const library = await svc.from("drm_libraries").select("id, is_public").eq("token_hash", tokenHash(token)).maybeSingle();
  if (!library.data || !library.data.is_public) return publicRefusal("not_found");
  const item = await svc.from("drm_library_items").select("id, video_id, image_id").eq("id", itemId).eq("library_id", library.data.id).maybeSingle();
  if (!item.data) return publicRefusal("not_found");
  let key: string | null = null;
  let kind = "video";
  let duration: number | null = null;
  let displayAspect: number | null = null;
  if (item.data.video_id) {
    const video = await svc.from("videos").select("original_url, processed_url, duration, source_display_aspect").eq("id", item.data.video_id).maybeSingle();
    key = resolveWatermarkedStorageKey({original_url: video.data?.original_url ?? null, processed_url: video.data?.processed_url ?? null});
    duration = video.data?.duration == null ? null : Number(video.data.duration);
    displayAspect = typeof video.data?.source_display_aspect === "number" && video.data.source_display_aspect > 0 ? video.data.source_display_aspect : null;
  } else if (item.data.image_id) {
    kind = "image";
    const image = await svc.from("images").select("original_url, processed_url").eq("id", item.data.image_id).maybeSingle();
    key = resolveWatermarkedStorageKey({original_url: image.data?.original_url ?? null, processed_url: image.data?.processed_url ?? null});
  }
  if (!key) return publicRefusal("not_found");
  const lifetime = mediaLifetimeSeconds(kind, duration);
  try {
    const mediaUrl = await generatePresignedVideoUrl(key, lifetime);
    return publicJson({
      success: true,
      mediaUrl,
      videoId: item.data.video_id ?? null,
      imageId: item.data.image_id ?? null,
      displayAspect,
      mediaUrlExpiresAt: new Date(Date.now() + lifetime * 1000).toISOString(),
      data: {mediaUrl, videoId: item.data.video_id ?? null, imageId: item.data.image_id ?? null, displayAspect},
    });
  } catch {
    return publicRefusal("not_found");
  }
}
