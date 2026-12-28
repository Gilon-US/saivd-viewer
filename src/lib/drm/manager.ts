import {NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {createServiceRoleClient} from "@/utils/supabase/admin";
import {isPremiumActive} from "@/lib/plan";
import {isBootstrapSuperuserEmail} from "@/lib/bootstrap-superuser";
import {linkToken} from "@/lib/drm/link-token";
import {requireLinkSecret} from "@/lib/drm/secret";
import {readRules as readLicenseRules, type LicenseRules} from "@/lib/drm/rules";

export function jsonError(status: number, code: string, message: string) {
  return NextResponse.json({success: false, error: {code, message}}, {status});
}

export async function signedInUser() {
  const supabase = await createClient();
  const {
    data: {user},
  } = await supabase.auth.getUser();
  return user;
}

function appUrl() {
  const base = (process.env.NEXT_PUBLIC_APP_URL || process.env.PUBLIC_APP_URL || "").replace(/\/$/, "");
  if (!base) throw new Error("Viewer address is not configured");
  return base;
}

function embedSnippet(kind: "video" | "image", url: string, displayAspect?: number | null) {
  const ratio =
    kind === "image"
      ? "1/1"
      : typeof displayAspect === "number" && Number.isFinite(displayAspect) && displayAspect > 0
        ? String(displayAspect)
        : "16/9";
  return (
    `<div style="width:100%;max-width:100%;margin:0 auto;">\n` +
    `  <iframe src="${url}"\n` +
    `          style="width:100%;aspect-ratio:${ratio};border:0;display:block;"\n` +
    `          allow="autoplay; fullscreen; picture-in-picture"\n` +
    `          allowfullscreen loading="lazy"\n` +
    `          referrerpolicy="strict-origin-when-cross-origin"\n` +
    `          title="SAIVD license"></iframe>\n` +
    `</div>`
  );
}

function aspectValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

export async function licenseDisplayAspect(videoId: unknown): Promise<number | null> {
  if (typeof videoId !== "string" || !videoId) return null;
  const svc = createServiceRoleClient();
  const {data} = await svc.from("videos").select("source_display_aspect").eq("id", videoId).maybeSingle();
  return aspectValue(data?.source_display_aspect);
}

export async function presentLicenses(rows: Record<string, unknown>[]) {
  const ids = [...new Set(rows.map((row) => row.video_id).filter((id): id is string => typeof id === "string" && id.length > 0))];
  const aspects = new Map<string, number>();
  if (ids.length > 0) {
    const svc = createServiceRoleClient();
    const {data} = await svc.from("videos").select("id, source_display_aspect").in("id", ids);
    for (const video of data || []) {
      const aspect = aspectValue(video.source_display_aspect);
      if (aspect && typeof video.id === "string") aspects.set(video.id, aspect);
    }
  }
  return rows.map((row) => presentLicense(row, typeof row.video_id === "string" ? aspects.get(row.video_id) ?? null : null));
}

export function presentLicense(row: Record<string, unknown>, displayAspect?: number | null) {
  const token = linkToken(String(row.id));
  const link = `${appUrl()}/l/${token}`;
  const revoked = row.revoked_at != null;
  const ends = row.ends_at ? new Date(String(row.ends_at)).getTime() : null;
  const starts = row.starts_at ? new Date(String(row.starts_at)).getTime() : null;
  const now = Date.now();
  let state = "active";
  if (revoked) state = "revoked";
  else if (ends != null && ends <= now) state = "expired";
  else if (starts != null && starts > now) state = "not_started";
  const kind = row.image_id ? "image" : "video";
  return {
    id: row.id,
    videoId: row.video_id ?? null,
    imageId: row.image_id ?? null,
    label: row.label ?? null,
    startsAt: row.starts_at ?? null,
    endsAt: row.ends_at ?? null,
    maxViews: row.max_views ?? null,
    viewsUsed: row.views_used ?? 0,
    countryMode: row.country_mode ?? null,
    countries: row.countries ?? [],
    state,
    link,
    embed: embedSnippet(kind, `${appUrl()}/embed/l/${token}`, displayAspect),
  };
}

export function dbMessage(message: string | undefined): {status: number; code: string; message: string} {
  const text = message || "";
  if (text.includes("premium_required")) return {status: 403, code: "premium_required", message: "Premium is required to create or change a license"};
  if (text.includes("work_not_owned")) return {status: 404, code: "not_found", message: "Work not found"};
  if (text.includes("license_is_revoked")) return {status: 409, code: "license_is_revoked", message: "A revoked license cannot be changed"};
  if (text.includes("drm_licenses_dates") || text.includes("ends_at")) return {status: 400, code: "validation_error", message: "The end date must be after the start date"};
  if (text.includes("drm_licenses_views") || text.includes("max_views")) return {status: 400, code: "validation_error", message: "Views must be at least the number already used"};
  if (text.includes("countries")) return {status: 400, code: "validation_error", message: "Unknown country"};
  return {status: 400, code: "validation_error", message: "The license could not be saved"};
}

export function readRules(body: Record<string, unknown>, partial: boolean): {rules?: LicenseRules; error?: NextResponse} {
  const parsed = readLicenseRules(body, partial);
  if (parsed.message) return {error: jsonError(400, "validation_error", parsed.message)};
  return {rules: parsed.rules};
}

export async function ownedWork(userId: string, videoId: string | null, imageId: string | null) {
  const svc = createServiceRoleClient();
  if (videoId) {
    const {data} = await svc.from("videos").select("id, user_id").eq("id", videoId).maybeSingle();
    if (!data || data.user_id !== userId) return null;
    return {videoId, imageId: null};
  }
  if (imageId) {
    const {data} = await svc.from("images").select("id, user_id").eq("id", imageId).maybeSingle();
    if (!data || data.user_id !== userId) return null;
    return {videoId: null, imageId};
  }
  return null;
}

export async function premiumNow(userId: string) {
  const svc = createServiceRoleClient();
  const {data, error} = await svc.from("profiles").select("plan, plan_ends_at").eq("id", userId).maybeSingle();
  if (error) return false;
  return isPremiumActive(data, new Date());
}

/** Paying license-billing access: active Premium, or the bootstrap superuser. */
export async function licenseBillingNow(userId: string) {
  if (await premiumNow(userId)) return true;
  const svc = createServiceRoleClient();
  const auth = await svc.auth.admin.getUserById(userId);
  if (isBootstrapSuperuserEmail(auth.data.user?.email)) return true;
  const {data} = await svc.from("profiles").select("role, email").eq("id", userId).maybeSingle();
  return data?.role === "superuser" || isBootstrapSuperuserEmail(data?.email);
}

export {createServiceRoleClient, requireLinkSecret};
