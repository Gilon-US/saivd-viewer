import {NextRequest, NextResponse} from "next/server";
import {createServiceRoleClient, dbMessage, jsonError, licenseDisplayAspect, presentLicense, requireLinkSecret, signedInUser} from "@/lib/drm/manager";

const COLUMNS =
  "id, owner_id, video_id, image_id, label, starts_at, ends_at, max_views, views_used, country_mode, countries, revoked_at, created_at";

export async function POST(_request: NextRequest, context: {params: Promise<{id: string}>}) {
  const user = await signedInUser();
  if (!user) return jsonError(401, "unauthorized", "Authentication required");
  try {
    requireLinkSecret();
  } catch {
    return jsonError(403, "drm_unavailable", "License links are not configured");
  }
  const {id} = await context.params;
  const svc = createServiceRoleClient();
  const {data: existing} = await svc.from("drm_licenses").select(COLUMNS).eq("id", id).maybeSingle();
  if (!existing || existing.owner_id !== user.id) return jsonError(404, "not_found", "License not found");
  if (existing.revoked_at) return NextResponse.json({success: true, data: presentLicense(existing, await licenseDisplayAspect(existing.video_id))});
  const {data, error} = await svc
    .from("drm_licenses")
    .update({revoked_at: new Date().toISOString()})
    .eq("id", id)
    .eq("owner_id", user.id)
    .select(COLUMNS)
    .single();
  if (error || !data) {
    const mapped = dbMessage(error?.message);
    return jsonError(mapped.status, mapped.code, mapped.message);
  }
  return NextResponse.json({success: true, data: presentLicense(data, await licenseDisplayAspect(data.video_id))});
}
