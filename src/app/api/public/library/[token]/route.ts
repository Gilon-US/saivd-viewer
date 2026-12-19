import {NextRequest} from "next/server";
import {createServiceRoleClient} from "@/utils/supabase/admin";
import {tokenHash} from "@/lib/drm/link-token";
import {requireLinkSecret} from "@/lib/drm/secret";
import {publicJson, publicOptions, publicRefusal} from "@/lib/drm/public-response";

export async function OPTIONS() {
  return publicOptions();
}

export async function GET(_request: NextRequest, context: {params: Promise<{token: string}>}) {
  try {
    requireLinkSecret();
  } catch {
    return publicRefusal("not_found");
  }
  const {token} = await context.params;
  const svc = createServiceRoleClient();
  const library = await svc.from("drm_libraries").select("id, title, is_public").eq("token_hash", tokenHash(token)).maybeSingle();
  if (!library.data || !library.data.is_public) return publicRefusal("not_found");
  const items = await svc.from("drm_library_items").select("id, video_id, image_id").eq("library_id", library.data.id).order("created_at");
  const listed = [];
  for (const item of items.data || []) {
    if (item.video_id) {
      const video = await svc.from("videos").select("title, description, filename, preview_thumbnail_data, original_thumbnail_url").eq("id", item.video_id).maybeSingle();
      listed.push({
        id: item.id,
        title: video.data?.title || video.data?.filename || "",
        description: video.data?.description || "",
        type: "video",
        preview: video.data?.preview_thumbnail_data || video.data?.original_thumbnail_url || null,
      });
    } else if (item.image_id) {
      const image = await svc.from("images").select("title, description, filename").eq("id", item.image_id).maybeSingle();
      listed.push({
        id: item.id,
        title: image.data?.title || image.data?.filename || "",
        description: image.data?.description || "",
        type: "image",
        preview: null,
      });
    }
  }
  return publicJson({success: true, data: {title: library.data.title, items: listed}});
}
