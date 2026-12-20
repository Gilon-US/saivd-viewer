import {NextRequest, NextResponse} from "next/server";
import {jsonError, ownedWork, premiumNow, signedInUser} from "@/lib/drm/manager";
import {createServiceRoleClient} from "@/utils/supabase/admin";
import {ensureLibrary} from "@/lib/drm/library";

export async function POST(request: NextRequest) {
  const user = await signedInUser();
  if (!user) return jsonError(401, "unauthorized", "Authentication required");
  if (!(await premiumNow(user.id))) return jsonError(403, "premium_required", "Premium is required");
  const body = (await request.json().catch(() => null)) as {videoId?: unknown; imageId?: unknown} | null;
  const videoId = typeof body?.videoId === "string" ? body.videoId : null;
  const imageId = typeof body?.imageId === "string" ? body.imageId : null;
  if ((!videoId && !imageId) || (videoId && imageId)) return jsonError(400, "validation_error", "Give one video or one image");
  const work = await ownedWork(user.id, videoId, imageId);
  if (!work) return jsonError(404, "not_found", "Work not found");
  const library = await ensureLibrary(user.id);
  if (!library) return jsonError(500, "server_error", "Could not read the library");
  const svc = createServiceRoleClient();
  const inserted = await svc
    .from("drm_library_items")
    .insert({library_id: library.id, video_id: videoId, image_id: imageId})
    .select("id")
    .maybeSingle();
  if (inserted.error || !inserted.data) return jsonError(409, "already_listed", "That work is already in the library");
  return NextResponse.json({success: true, data: {id: inserted.data.id}});
}
