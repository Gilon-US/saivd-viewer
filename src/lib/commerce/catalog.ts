import {compareLicenseTiers, isLicenseTier, mediaCategoryForWork, type LicenseTier, type MediaCategory} from "@/lib/commerce/defaults";
import {commerceDb, loadRateDefaults, workForOwner} from "@/lib/commerce/store";

export type RateItem = {
  tier: LicenseTier;
  mediaCategory: MediaCategory;
  label: string;
  maxViews: number | null;
  validityHours: number | null;
  priceCents: number;
  billingInterval: "one_time" | "year";
  countryMode: string | null;
  countries: string[];
  videoId: string | null;
  imageId: string | null;
};

function asItem(row: Record<string, unknown>, fallbackLabel: string): RateItem {
  return {
    tier: row.tier as LicenseTier,
    mediaCategory: row.media_category as MediaCategory,
    label: typeof row.label === "string" ? row.label : fallbackLabel,
    maxViews: row.max_views == null ? null : Number(row.max_views),
    validityHours: row.validity_hours == null ? null : Number(row.validity_hours),
    priceCents: Number(row.price_cents) || 0,
    billingInterval: row.tier === "unlimited" || row.billing_interval === "year" ? "year" : "one_time",
    countryMode: typeof row.country_mode === "string" ? row.country_mode : null,
    countries: Array.isArray(row.countries) ? (row.countries as string[]) : [],
    videoId: typeof row.video_id === "string" ? row.video_id : null,
    imageId: typeof row.image_id === "string" ? row.image_id : null,
  };
}

export async function ensureSellerCard(ownerId: string) {
  const svc = commerceDb();
  await svc.from("seller_rate_cards").upsert({owner_id: ownerId, updated_at: new Date().toISOString()});
  const {data: existing} = await svc.from("seller_rate_card_items").select("tier").eq("owner_id", ownerId).is("video_id", null).is("image_id", null).limit(1);
  if (existing?.length) return;
  const defaults = await loadRateDefaults();
  await svc.from("seller_rate_card_items").insert(
    defaults.map((row) => ({
      owner_id: ownerId,
      tier: row.tier,
      media_category: row.media_category,
      price_cents: row.price_cents,
      max_views: row.max_views,
      validity_hours: row.validity_hours,
    })),
  );
}

export async function listSellerCard(ownerId: string, videoId?: string | null, imageId?: string | null): Promise<RateItem[]> {
  await ensureSellerCard(ownerId);
  const defaults = await loadRateDefaults();
  const labels = new Map(defaults.map((row) => [`${row.tier}:${row.media_category}`, row]));
  const svc = commerceDb();
  let query = svc.from("seller_rate_card_items").select("*").eq("owner_id", ownerId);
  if (videoId) query = query.eq("video_id", videoId);
  else if (imageId) query = query.eq("image_id", imageId);
  else query = query.is("video_id", null).is("image_id", null);
  const {data} = await query;
  const rows = (data || []).map((row) => {
    const key = `${row.tier}:${row.media_category}`;
    const fallback = labels.get(key);
    return asItem(row as Record<string, unknown>, fallback?.label || String(row.tier));
  });
  if (rows.length) {
    return rows.sort((a, b) => compareLicenseTiers(a.tier, b.tier) || a.mediaCategory.localeCompare(b.mediaCategory));
  }
  if (videoId || imageId) return listSellerCard(ownerId);
  return defaults
    .map((row) => ({
      tier: row.tier,
      mediaCategory: row.media_category,
      label: row.label,
      maxViews: row.max_views,
      validityHours: row.validity_hours,
      priceCents: row.price_cents,
      billingInterval: row.billing_interval,
      countryMode: null,
      countries: [],
      videoId: null,
      imageId: null,
    }))
    .sort((a, b) => compareLicenseTiers(a.tier, b.tier) || a.mediaCategory.localeCompare(b.mediaCategory));
}

export async function saveSellerItem(ownerId: string, body: Record<string, unknown>) {
  if (!isLicenseTier(body.tier)) throw new Error("Unknown license tier");
  const videoId = typeof body.videoId === "string" ? body.videoId : null;
  const imageId = typeof body.imageId === "string" ? body.imageId : null;
  if (videoId || imageId) {
    const work = await workForOwner(ownerId, videoId, imageId);
    if (!work) throw new Error("Work not found");
  }
  const mediaCategory = (body.mediaCategory as MediaCategory) || "image";
  const priceCents = Number(body.priceCents);
  if (!Number.isInteger(priceCents) || priceCents < 0) throw new Error("Price must be a whole number of cents");
  await ensureSellerCard(ownerId);
  const svc = commerceDb();
  const payload = {
    owner_id: ownerId,
    video_id: videoId,
    image_id: imageId,
    tier: body.tier,
    media_category: mediaCategory,
    price_cents: priceCents,
    max_views: body.maxViews == null || body.maxViews === "" ? null : Number(body.maxViews),
    validity_hours: body.validityHours == null || body.validityHours === "" ? null : Number(body.validityHours),
    country_mode: body.countryMode === "allow" || body.countryMode === "block" ? body.countryMode : null,
    countries: Array.isArray(body.countries) ? body.countries : [],
    updated_at: new Date().toISOString(),
  };
  let existingQuery = svc.from("seller_rate_card_items").select("owner_id").eq("owner_id", ownerId).eq("tier", body.tier);
  if (videoId) existingQuery = existingQuery.eq("video_id", videoId);
  else if (imageId) existingQuery = existingQuery.eq("image_id", imageId);
  else existingQuery = existingQuery.is("video_id", null).is("image_id", null).eq("media_category", mediaCategory);
  const {data: existing} = await existingQuery.maybeSingle();
  if (existing) {
    let update = svc.from("seller_rate_card_items").update(payload).eq("owner_id", ownerId).eq("tier", body.tier);
    if (videoId) update = update.eq("video_id", videoId);
    else if (imageId) update = update.eq("image_id", imageId);
    else update = update.is("video_id", null).is("image_id", null).eq("media_category", mediaCategory);
    const {error} = await update;
    if (error) throw new Error(error.message);
  } else {
    const {error} = await svc.from("seller_rate_card_items").insert(payload);
    if (error) throw new Error(error.message);
  }
}

export async function resetSellerCard(ownerId: string) {
  const svc = commerceDb();
  await svc.from("seller_rate_card_items").delete().eq("owner_id", ownerId).is("video_id", null).is("image_id", null);
  await ensureSellerCard(ownerId);
}

export async function resolveOfferTerms(ownerId: string, videoId: string | null, imageId: string | null, tier: LicenseTier) {
  const work = await workForOwner(ownerId, videoId, imageId);
  if (!work) throw new Error("Work not found");
  const category = mediaCategoryForWork(work.kind, work.duration);
  const scoped = await listSellerCard(ownerId, videoId, imageId);
  const account = await listSellerCard(ownerId);
  const match =
    scoped.find((row) => row.tier === tier && row.mediaCategory === category && (row.videoId || row.imageId)) ||
    account.find((row) => row.tier === tier && row.mediaCategory === category);
  if (!match) throw new Error("Rate card item not found");
  return {work, category, item: match, peers: account.filter((row) => row.mediaCategory === category && row.tier !== tier)};
}
