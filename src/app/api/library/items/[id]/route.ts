import {NextRequest, NextResponse} from "next/server";
import {jsonError, premiumNow, signedInUser} from "@/lib/drm/manager";
import {createServiceRoleClient} from "@/utils/supabase/admin";

export async function DELETE(_request: NextRequest, context: {params: Promise<{id: string}>}) {
  const user = await signedInUser();
  if (!user) return jsonError(401, "unauthorized", "Authentication required");
  if (!(await premiumNow(user.id))) return jsonError(403, "premium_required", "Premium is required");
  const {id} = await context.params;
  const svc = createServiceRoleClient();
  const item = await svc.from("drm_library_items").select("id, library_id").eq("id", id).maybeSingle();
  if (!item.data) return jsonError(404, "not_found", "Library item not found");
  const library = await svc.from("drm_libraries").select("owner_id").eq("id", item.data.library_id).maybeSingle();
  if (!library.data || library.data.owner_id !== user.id) return jsonError(404, "not_found", "Library item not found");
  const removed = await svc.from("drm_library_items").delete().eq("id", id);
  if (removed.error) return jsonError(500, "server_error", "Could not remove the work");
  return NextResponse.json({success: true, data: {id}});
}
