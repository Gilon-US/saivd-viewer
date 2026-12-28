import {licenseCommerceEnabled} from "@/lib/commerce/flag";
import {isLicenseTier} from "@/lib/commerce/defaults";
import {formatUsd, inversionWarning, paidOfferAllowed} from "@/lib/commerce/money";
import {newId, offerToken, tokenHash} from "@/lib/commerce/crypto";
import {resolveOfferTerms} from "@/lib/commerce/catalog";
import {commerceDb, loadSettings} from "@/lib/commerce/store";
import {licenseBillingNow} from "@/lib/drm/manager";
import {hasAcceptedLicensingAgreement} from "@/lib/commerce/agreement-acceptance";
import {requirePayoutBank} from "@/lib/commerce/payout-ready";

export type OfferSnapshot = {
  tier: string;
  label: string;
  mediaCategory: string;
  maxViews: number | null;
  validityHours: number | null;
  priceCents: number;
  billingInterval: "one_time" | "year";
  countryMode: string | null;
  countries: string[];
  workTitle: string;
  twoYearTotalCents: number | null;
};

function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.PUBLIC_APP_URL || "").replace(/\/$/, "");
}

export async function createOffer(ownerId: string, body: Record<string, unknown>) {
  if (!licenseCommerceEnabled()) throw new Error("License commerce is off");
  if (!(await licenseBillingNow(ownerId))) throw new Error("Premium is required to create or change a license");
  if (!(await hasAcceptedLicensingAgreement(ownerId))) {
    const err = new Error("View and accept the licensing and billing agreement first") as Error & {code?: string};
    err.code = "agreement_required";
    throw err;
  }
  await requirePayoutBank(ownerId);
  if (!isLicenseTier(body.tier)) throw new Error("Unknown license tier");
  const videoId = typeof body.videoId === "string" ? body.videoId : null;
  const imageId = typeof body.imageId === "string" ? body.imageId : null;
  const {work, category, item, peers} = await resolveOfferTerms(ownerId, videoId, imageId, body.tier);
  const settings = await loadSettings();
  const priceCents = body.priceCents == null ? item.priceCents : Number(body.priceCents);
  let maxViews = body.maxViews === undefined ? item.maxViews : body.maxViews == null ? null : Number(body.maxViews);
  let validityHours = body.validityHours === undefined ? item.validityHours : body.validityHours == null ? null : Number(body.validityHours);
  if (priceCents === 0 && work.kind === "video") {
    maxViews = Math.min(maxViews ?? settings.free_video_max_views, settings.free_video_max_views);
    validityHours = Math.min(validityHours ?? settings.free_video_max_days * 24, settings.free_video_max_days * 24);
  }
  if (!paidOfferAllowed(priceCents, settings.paid_floor_cents)) {
    throw new Error(`Paid offers must be at least ${formatUsd(settings.paid_floor_cents)}, or Free`);
  }
  const warning = inversionWarning({
    priceCents,
    maxViews,
    validityHours,
    others: peers.map((row) => ({priceCents: row.priceCents, maxViews: row.maxViews, validityHours: row.validityHours, label: row.label})),
  });
  if (warning && body.confirmInversion !== true) {
    const err = new Error(warning) as Error & {code?: string};
    err.code = "inversion_warning";
    throw err;
  }
  const snapshot: OfferSnapshot = {
    tier: item.tier,
    label: item.label,
    mediaCategory: category,
    maxViews,
    validityHours,
    priceCents,
    billingInterval: item.billingInterval,
    countryMode: item.countryMode,
    countries: item.countries,
    workTitle: work.title,
    twoYearTotalCents: item.billingInterval === "year" ? priceCents * 2 : null,
  };
  const id = newId();
  const token = offerToken(id);
  const {error} = await commerceDb().from("license_offers").insert({
    id,
    owner_id: ownerId,
    video_id: videoId,
    image_id: imageId,
    token_hash: tokenHash(token),
    tier: item.tier,
    media_category: category,
    snapshot,
    price_cents: priceCents,
    inversion_confirmed: Boolean(warning),
  });
  if (error) throw new Error(error.message);
  return {id, token, link: `${appUrl()}/buy/${token}`, snapshot, warning};
}

export async function listOffers(ownerId: string) {
  const {data} = await commerceDb().from("license_offers").select("*").eq("owner_id", ownerId).order("created_at", {ascending: false});
  return (data || []).map((row) => ({
    ...row,
    link: `${appUrl()}/buy/${offerToken(row.id)}`,
  }));
}

export async function expireOffer(ownerId: string, offerId: string) {
  const {error} = await commerceDb()
    .from("license_offers")
    .update({status: "expired", expired_at: new Date().toISOString()})
    .eq("id", offerId)
    .eq("owner_id", ownerId)
    .eq("status", "live");
  if (error) throw new Error(error.message);
}

export async function staleOffersAfterPriceChange(ownerId: string, tier: string, mediaCategory: string, priceCents: number) {
  const {data} = await commerceDb()
    .from("license_offers")
    .select("id, price_cents, status, snapshot")
    .eq("owner_id", ownerId)
    .eq("tier", tier)
    .eq("media_category", mediaCategory)
    .eq("status", "live");
  return (data || [])
    .filter((row) => row.price_cents !== priceCents)
    .map((row) => ({id: row.id, priceCents: row.price_cents, link: `${appUrl()}/buy/${offerToken(row.id)}`}));
}

export async function offerByToken(token: string) {
  const {data} = await commerceDb().from("license_offers").select("*").eq("token_hash", tokenHash(token)).maybeSingle();
  return data;
}
