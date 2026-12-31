import {createLicense} from "@/lib/drm/service";
import {commerceDb} from "@/lib/commerce/store";
import type {OfferSnapshot} from "@/lib/commerce/offers";

function endsAtFromHours(hours: number | null): string | null {
  if (hours == null) return null;
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

export async function activateSale(saleId: string) {
  const svc = commerceDb();
  const {data: sale} = await svc.from("license_sales").select("*").eq("id", saleId).maybeSingle();
  if (!sale) throw new Error("Sale not found");
  if (sale.drm_license_id && sale.license_token) return sale;
  if (sale.status !== "paid" && sale.status !== "free") throw new Error("Sale is not payable");
  const {data: offer} = await svc.from("license_offers").select("*").eq("id", sale.offer_id).maybeSingle();
  if (!offer) throw new Error("Offer not found");
  const snapshot = sale.snapshot as OfferSnapshot;
  const created = await createLicense({
    ownerId: sale.owner_id,
    videoId: offer.video_id ?? undefined,
    imageId: offer.image_id ?? undefined,
    label: snapshot.label,
    startsAt: new Date().toISOString(),
    endsAt: snapshot.billingInterval === "year" ? new Date(Date.now() + 366 * 24 * 60 * 60 * 1000).toISOString() : endsAtFromHours(snapshot.validityHours),
    maxViews: snapshot.maxViews,
    countryMode: snapshot.countryMode,
    countries: snapshot.countries,
  });
  await svc.from("drm_licenses").update({sale_id: saleId}).eq("id", created.id);
  const {data: updated} = await svc
    .from("license_sales")
    .update({drm_license_id: created.id, license_token: created.token})
    .eq("id", saleId)
    .select("*")
    .single();
  return updated;
}

export async function extendSaleLicenseYear(saleId: string) {
  const svc = commerceDb();
  const {data: sale} = await svc.from("license_sales").select("drm_license_id").eq("id", saleId).maybeSingle();
  if (!sale?.drm_license_id) return;
  const {data: license} = await svc.from("drm_licenses").select("ends_at").eq("id", sale.drm_license_id).maybeSingle();
  const current = license?.ends_at ? new Date(license.ends_at).getTime() : Date.now();
  const base = Math.max(current, Date.now());
  await svc
    .from("drm_licenses")
    .update({ends_at: new Date(base + 366 * 24 * 60 * 60 * 1000).toISOString()})
    .eq("id", sale.drm_license_id);
}
