import {createServiceRoleClient} from "@/utils/supabase/admin";
import {mediaLifetimeSeconds} from "@/lib/drm/service";
import {generatePresignedVideoUrl} from "@/lib/wasabi-urls";
import {resolveWatermarkedStorageKey} from "@/lib/video-playback-url";
import {displayFileName} from "@/lib/display-file-name";

type PublicLibrary = {id: string; title: string | null; is_public: boolean; link_version: number};

export async function listPublicLibrary(library: PublicLibrary) {
  const svc = createServiceRoleClient();
  const items = await svc.from("drm_library_items").select("id, video_id, image_id").eq("library_id", library.id).order("created_at");
  const listed = [];
  for (const item of items.data || []) {
    if (item.video_id) {
      const video = await svc.from("videos").select("title, description, filename, preview_thumbnail_data, original_thumbnail_url, source_display_aspect").eq("id", item.video_id).maybeSingle();
      const displayAspect = typeof video.data?.source_display_aspect === "number" && video.data.source_display_aspect > 0 ? video.data.source_display_aspect : null;
      listed.push({
        id: item.id,
        title: displayFileName(video.data?.title || video.data?.filename || ""),
        description: video.data?.description || "",
        type: "video",
        preview: video.data?.preview_thumbnail_data || video.data?.original_thumbnail_url || null,
        displayAspect,
      });
    } else if (item.image_id) {
      const image = await svc.from("images").select("title, description, filename, original_url, processed_url").eq("id", item.image_id).maybeSingle();
      let preview: string | null = null;
      const key = resolveWatermarkedStorageKey({original_url: image.data?.original_url ?? null, processed_url: image.data?.processed_url ?? null});
      if (key) {
        try {
          preview = await generatePresignedVideoUrl(key, mediaLifetimeSeconds("image", null));
        } catch {
          preview = null;
        }
      }
      listed.push({
        id: item.id,
        title: displayFileName(image.data?.title || image.data?.filename || ""),
        description: image.data?.description || "",
        type: "image",
        preview,
      });
    }
  }
  return {title: library.title, items: listed};
}

export async function openPublicLibraryItem(library: PublicLibrary, itemId: string) {
  const svc = createServiceRoleClient();
  const item = await svc.from("drm_library_items").select("id, video_id, image_id").eq("id", itemId).eq("library_id", library.id).maybeSingle();
  if (!item.data) return null;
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
  if (!key) return null;
  const lifetime = mediaLifetimeSeconds(kind, duration);
  const mediaUrl = await generatePresignedVideoUrl(key, lifetime);
  return {
    mediaUrl,
    videoId: item.data.video_id ?? null,
    imageId: item.data.image_id ?? null,
    displayAspect,
    mediaUrlExpiresAt: new Date(Date.now() + lifetime * 1000).toISOString(),
  };
}
