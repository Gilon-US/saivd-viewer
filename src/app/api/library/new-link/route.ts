import {NextResponse} from "next/server";
import {jsonError, premiumNow, signedInUser} from "@/lib/drm/manager";
import {createServiceRoleClient} from "@/utils/supabase/admin";
import {ensureLibrary, presentLibrary} from "@/lib/drm/library";
import {libraryTokenHash} from "@/lib/drm/library-token";

export async function POST() {
  const user = await signedInUser();
  if (!user) return jsonError(401, "unauthorized", "Authentication required");
  if (!(await premiumNow(user.id))) return jsonError(403, "premium_required", "Premium is required");
  const library = await ensureLibrary(user.id);
  if (!library) return jsonError(500, "server_error", "Could not read the library");
  const version = Number(library.link_version) + 1;
  const svc = createServiceRoleClient();
  const saved = await svc
    .from("drm_libraries")
    .update({link_version: version, token_hash: libraryTokenHash(library.id, version), updated_at: new Date().toISOString()})
    .eq("id", library.id);
  if (saved.error) return jsonError(500, "server_error", "Could not make a new link");
  const data = await presentLibrary(user.id);
  return NextResponse.json({success: true, data});
}
