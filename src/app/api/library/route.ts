import {NextRequest, NextResponse} from "next/server";
import {jsonError, premiumNow, signedInUser} from "@/lib/drm/manager";
import {createServiceRoleClient} from "@/utils/supabase/admin";
import {ensureLibrary, presentLibrary} from "@/lib/drm/library";

export async function GET() {
  const user = await signedInUser();
  if (!user) return jsonError(401, "unauthorized", "Authentication required");
  const data = await presentLibrary(user.id);
  if (!data) return jsonError(500, "server_error", "Could not read the library");
  return NextResponse.json({success: true, data});
}

export async function PUT(request: NextRequest) {
  const user = await signedInUser();
  if (!user) return jsonError(401, "unauthorized", "Authentication required");
  const body = (await request.json().catch(() => null)) as {title?: unknown; isPublic?: unknown} | null;
  if (!body) return jsonError(400, "validation_error", "Library details are required");
  const library = await ensureLibrary(user.id);
  if (!library) return jsonError(500, "server_error", "Could not read the library");
  const premium = await premiumNow(user.id);
  const turningOn = body.isPublic === true;
  const changingTitle = typeof body.title === "string";
  if ((turningOn || changingTitle) && !premium) return jsonError(403, "premium_required", "Premium is required");
  if (body.isPublic === false && library.is_public && !premium) {
    // Switching off stays allowed after premium ends.
  } else if (body.isPublic !== undefined && typeof body.isPublic !== "boolean") {
    return jsonError(400, "validation_error", "isPublic must be true or false");
  } else if (!premium && body.isPublic !== false) {
    return jsonError(403, "premium_required", "Premium is required");
  }
  const update: Record<string, unknown> = {updated_at: new Date().toISOString()};
  if (typeof body.title === "string") {
    if (body.title.length > 120) return jsonError(400, "validation_error", "Title is too long");
    update.title = body.title;
  }
  if (typeof body.isPublic === "boolean") update.is_public = body.isPublic;
  const svc = createServiceRoleClient();
  const saved = await svc.from("drm_libraries").update(update).eq("id", library.id);
  if (saved.error) return jsonError(500, "server_error", "Could not save the library");
  const data = await presentLibrary(user.id);
  return NextResponse.json({success: true, data});
}
