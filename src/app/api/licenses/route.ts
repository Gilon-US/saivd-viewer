import {NextRequest, NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {
  createServiceRoleClient,
  dbMessage,
  jsonError,
  ownedWork,
  premiumNow,
  licenseDisplayAspect,
  presentLicense,
  presentLicenses,
  readRules,
  requireLinkSecret,
  signedInUser,
} from "@/lib/drm/manager";
import {linkToken, tokenHash} from "@/lib/drm/link-token";
import {revalidatePath} from "next/cache";

const COLUMNS =
  "id, video_id, image_id, label, starts_at, ends_at, max_views, views_used, country_mode, countries, revoked_at, created_at";

export async function GET(request: NextRequest) {
  const user = await signedInUser();
  if (!user) return jsonError(401, "unauthorized", "Authentication required");
  const videoId = request.nextUrl.searchParams.get("videoId");
  const imageId = request.nextUrl.searchParams.get("imageId");
  if (videoId && imageId) return jsonError(400, "validation_error", "Give one video or one image");
  if (videoId || imageId) {
    const work = await ownedWork(user.id, videoId, imageId);
    if (!work) return jsonError(404, "not_found", "Work not found");
  }
  try {
    requireLinkSecret();
  } catch {
    return jsonError(403, "drm_unavailable", "License links are not configured");
  }
  const svc = createServiceRoleClient();
  let query = svc.from("drm_licenses").select(COLUMNS).eq("owner_id", user.id).order("created_at", {ascending: false});
  if (videoId) query = query.eq("video_id", videoId);
  else if (imageId) query = query.eq("image_id", imageId);
  const {data, error} = await query;
  if (error) return jsonError(500, "server_error", "Could not list licenses");
  return NextResponse.json({success: true, data: await presentLicenses(data || [])});
}

export async function POST(request: NextRequest) {
  const user = await signedInUser();
  if (!user) return jsonError(401, "unauthorized", "Authentication required");
  if (!(await premiumNow(user.id))) return jsonError(403, "premium_required", "Premium is required to create or change a license");
  try {
    requireLinkSecret();
  } catch {
    return jsonError(403, "drm_unavailable", "License links are not configured");
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return jsonError(400, "validation_error", "License details are required");
  const videoId = typeof body.videoId === "string" ? body.videoId : null;
  const imageId = typeof body.imageId === "string" ? body.imageId : null;
  if ((!videoId && !imageId) || (videoId && imageId)) return jsonError(400, "validation_error", "Give one video or one image");
  const work = await ownedWork(user.id, videoId, imageId);
  if (!work) return jsonError(404, "not_found", "Work not found");
  const parsed = readRules(body, false);
  if (parsed.error) return parsed.error;
  const id = randomUUID();
  const token = linkToken(id);
  const svc = createServiceRoleClient();
  const {data, error} = await svc
    .from("drm_licenses")
    .insert({
      id,
      owner_id: user.id,
      video_id: work.videoId,
      image_id: work.imageId,
      token_hash: tokenHash(token),
      label: parsed.rules?.label ?? null,
      starts_at: parsed.rules?.startsAt ?? null,
      ends_at: parsed.rules?.endsAt ?? null,
      max_views: parsed.rules?.maxViews ?? null,
      country_mode: parsed.rules?.countryMode ?? null,
      countries: parsed.rules?.countries ?? [],
    })
    .select(COLUMNS)
    .single();
  if (error || !data) {
    const mapped = dbMessage(error?.message);
    return jsonError(mapped.status, mapped.code, mapped.message);
  }
  if (work.videoId) {
    revalidatePath(`/v/${work.videoId}`);
    revalidatePath(`/embed/${work.videoId}`);
  }
  if (work.imageId) {
    revalidatePath(`/i/${work.imageId}`);
    revalidatePath(`/embed/i/${work.imageId}`);
  }
  return NextResponse.json({success: true, data: presentLicense(data, await licenseDisplayAspect(data.video_id))}, {status: 201});
}
