import {splitAfterStripe} from "@/lib/commerce/money";
import {commerceDb, loadSettings} from "@/lib/commerce/store";

export async function sellerFeeBps(ownerId: string): Promise<number> {
  const settings = await loadSettings();
  const {data} = await commerceDb().from("seller_rate_cards").select("saivd_fee_bps").eq("owner_id", ownerId).maybeSingle();
  return data?.saivd_fee_bps == null ? settings.default_saivd_fee_bps : Number(data.saivd_fee_bps);
}

export async function writeSaleLedger(opts: {
  saleId: string;
  ownerId: string;
  entryType: "sale" | "renewal" | "refund" | "dispute" | "adjustment";
  licenseCents: number;
  taxCents: number;
  stripeFeeCents: number;
}) {
  const settings = await loadSettings();
  const feeBps = await sellerFeeBps(opts.ownerId);
  const split = splitAfterStripe({
    licenseCents: opts.licenseCents,
    stripeFeeCents: opts.stripeFeeCents,
    saivdFeeBps: feeBps,
    reserveBps: settings.dispute_reserve_bps,
  });
  const sign = opts.entryType === "refund" || opts.entryType === "dispute" ? -1 : 1;
  const {error} = await commerceDb().from("license_ledger").insert({
    sale_id: opts.saleId,
    owner_id: opts.ownerId,
    entry_type: opts.entryType,
    license_cents: sign * split.licenseCents,
    tax_cents: sign * opts.taxCents,
    stripe_fee_cents: sign * split.stripeFeeCents,
    net_cents: sign * split.netCents,
    saivd_fee_bps: split.saivdFeeBps,
    saivd_cents: sign * split.saivdCents,
    seller_cents: sign * split.sellerCents,
    reserve_cents: sign * split.reserveCents,
  });
  if (error) throw new Error(error.message);
  return split;
}
