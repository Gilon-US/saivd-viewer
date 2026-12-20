import {NextRequest, NextResponse} from "next/server";
import {
  createServiceRoleClient,
  dbMessage,
  jsonError,
  premiumNow,
  licenseDisplayAspect,
  presentLicense,
  readRules,
  requireLinkSecret,
  signedInUser,
} from "@/lib/drm/manager";

const COLUMNS =
  "id, owner_id, video_id, image_id, label, starts_at, ends_at, max_views, views_used, country_mode, countries, revoked_at, created_at";

export async function PATCH(request: NextRequest, context: {params: Promise<{id: string}>}) {
  const user = await signedInUser();
  if (!user) return jsonError(401, "unauthorized", "Authentication required");
  const {id} = await context.params;
  const svc = createServiceRoleClient();
  const {data: existing} = await svc.from("drm_licenses").select(COLUMNS).eq("id", id).maybeSingle();
  if (!existing || existing.owner_id !== user.id) return jsonError(404, "not_found", "License not found");
  if (!(await premiumNow(user.id))) return jsonError(403, "premium_required", "Premium is required to create or change a license");
  try {
    requireLinkSecret();
  } catch {
    return jsonError(403, "drm_unavailable", "License links are not configured");
  }
  if (existing.revoked_at) return jsonError(409, "license_is_revoked", "A revoked license cannot be changed");
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return jsonError(400, "validation_error", "License details are required");
  if ("revokedAt" in body || "revoked_at" in body) return jsonError(409, "license_is_revoked", "A revoked license cannot be changed");
  const parsed = readRules(body, true);
  if (parsed.error) return parsed.error;
  const rules = parsed.rules || {};
  if (rules.maxViews != null && rules.maxViews < Number(existing.views_used || 0)) {
    return jsonError(400, "validation_error", "Views cannot be below the number already used");
  }
  const patch: Record<string, unknown> = {};
  if ("label" in body) patch.label = rules.label ?? null;
  if ("startsAt" in body) patch.starts_at = rules.startsAt ?? null;
  if ("endsAt" in body) patch.ends_at = rules.endsAt ?? null;
  if ("maxViews" in body) patch.max_views = rules.maxViews ?? null;
  if ("countryMode" in body || "countries" in body) {
    patch.country_mode = rules.countryMode ?? null;
    patch.countries = rules.countries ?? [];
  }
  const {data, error} = await svc.from("drm_licenses").update(patch).eq("id", id).eq("owner_id", user.id).select(COLUMNS).single();
  if (error || !data) {
    const mapped = dbMessage(error?.message);
    return jsonError(mapped.status, mapped.code, mapped.message);
  }
  return NextResponse.json({success: true, data: presentLicense(data, await licenseDisplayAspect(data.video_id))});
}
