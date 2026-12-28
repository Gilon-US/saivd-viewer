import {createServiceRoleClient} from "@/utils/supabase/admin";
import {tokenHash} from "@/lib/drm/link-token";
import {displayFileName} from "@/lib/display-file-name";

export async function licensePageInfo(token: string) {
  const svc = createServiceRoleClient();
  const {data: license} = await svc.from("drm_licenses").select("video_id, image_id").eq("token_hash", tokenHash(token)).maybeSingle();
  if (!license) return null;
  if (license.video_id) {
    const {data: video} = await svc
      .from("videos")
      .select("title, description, filename, source_display_aspect")
      .eq("id", license.video_id)
      .maybeSingle();
    if (!video) return null;
    return {
      kind: "video" as const,
      videoId: license.video_id as string,
      title: displayFileName(video.title || video.filename) || "Video",
      description: video.description || "",
      displayAspect: typeof video.source_display_aspect === "number" ? video.source_display_aspect : null,
    };
  }
  const {data: image} = await svc.from("images").select("title, description, filename").eq("id", license.image_id).maybeSingle();
  if (!image) return null;
  return {
    kind: "image" as const,
    title: displayFileName(image.title || image.filename) || "Image",
    description: image.description || "",
    displayAspect: null,
  };
}
