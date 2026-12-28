import {createServiceRoleClient} from "@/utils/supabase/admin";
import {DEFAULT_SETTINGS, FALLBACK_RATE_DEFAULTS, type RateDefault} from "@/lib/commerce/defaults";
import {displayFileName} from "@/lib/display-file-name";

export function commerceDb() {
  return createServiceRoleClient();
}

export async function loadSettings() {
  try {
    const {data} = await commerceDb().from("license_commerce_settings").select("*").eq("id", "default").maybeSingle();
    return {...DEFAULT_SETTINGS, ...(data || {})};
  } catch {
    return {...DEFAULT_SETTINGS};
  }
}

export async function loadRateDefaults(): Promise<RateDefault[]> {
  try {
    const {data} = await commerceDb().from("license_rate_defaults").select("*").order("sort_order");
    if (data?.length) return data as RateDefault[];
  } catch {
    /* use fallback */
  }
  return FALLBACK_RATE_DEFAULTS;
}

export async function workForOwner(ownerId: string, videoId: string | null, imageId: string | null) {
  const svc = commerceDb();
  if (videoId) {
    const {data} = await svc.from("videos").select("id, user_id, duration, title, filename").eq("id", videoId).maybeSingle();
    if (!data || data.user_id !== ownerId) return null;
    return {kind: "video" as const, id: videoId, duration: data.duration == null ? null : Number(data.duration), title: displayFileName(data.title || data.filename) || "Video"};
  }
  if (imageId) {
    const {data} = await svc.from("images").select("id, user_id, title, filename").eq("id", imageId).maybeSingle();
    if (!data || data.user_id !== ownerId) return null;
    return {kind: "image" as const, id: imageId, duration: null, title: displayFileName(data.title || data.filename) || "Image"};
  }
  return null;
}
