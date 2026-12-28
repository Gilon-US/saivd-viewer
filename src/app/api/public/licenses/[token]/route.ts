import {NextRequest} from "next/server";
import {createServiceRoleClient} from "@/utils/supabase/admin";
import {tokenHash} from "@/lib/drm/link-token";
import {requireLinkSecret} from "@/lib/drm/secret";
import {publicJson, publicOptions, publicRefusal} from "@/lib/drm/public-response";
import {displayFileName} from "@/lib/display-file-name";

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
  const {data: license} = await svc.from("drm_licenses").select("video_id, image_id").eq("token_hash", tokenHash(token)).maybeSingle();
  if (!license) return publicRefusal("not_found");
  if (license.video_id) {
    const {data: video} = await svc.from("videos").select("title, description, filename, source_display_aspect").eq("id", license.video_id).maybeSingle();
    if (!video) return publicRefusal("not_found");
    return publicJson({
      kind: "video",
      title: displayFileName(video.title || video.filename),
      description: video.description || "",
      displayAspect: video.source_display_aspect ?? null,
    });
  }
  const {data: image} = await svc.from("images").select("title, description, filename").eq("id", license.image_id).maybeSingle();
  if (!image) return publicRefusal("not_found");
  return publicJson({
    kind: "image",
    title: displayFileName(image.title || image.filename),
    description: image.description || "",
    displayAspect: null,
  });
}
