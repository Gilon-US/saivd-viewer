export type SplitResult = {
  licenseCents: number;
  stripeFeeCents: number;
  netCents: number;
  saivdFeeBps: number;
  saivdCents: number;
  sellerCents: number;
  reserveCents: number;
};

/** Half-up rounding for a non-negative cents share. */
export function roundHalfUp(value: number): number {
  return Math.floor(value + 0.5);
}

export function splitAfterStripe(opts: {
  licenseCents: number;
  stripeFeeCents: number;
  saivdFeeBps: number;
  reserveBps?: number;
}): SplitResult {
  const licenseCents = Math.max(0, Math.trunc(opts.licenseCents));
  const stripeFeeCents = Math.max(0, Math.trunc(opts.stripeFeeCents));
  const saivdFeeBps = Math.min(10000, Math.max(0, Math.trunc(opts.saivdFeeBps)));
  const reserveBps = Math.min(5000, Math.max(0, Math.trunc(opts.reserveBps ?? 0)));
  const netCents = licenseCents - stripeFeeCents;
  if (netCents <= 0) {
    return {licenseCents, stripeFeeCents, netCents, saivdFeeBps, saivdCents: Math.max(0, netCents), sellerCents: 0, reserveCents: 0};
  }
  const saivdCents = roundHalfUp((netCents * saivdFeeBps) / 10000);
  const sellerCents = netCents - saivdCents;
  const reserveCents = roundHalfUp((sellerCents * reserveBps) / 10000);
  return {licenseCents, stripeFeeCents, netCents, saivdFeeBps, saivdCents, sellerCents, reserveCents};
}

export function paidOfferAllowed(priceCents: number, paidFloorCents: number): boolean {
  if (priceCents === 0) return true;
  return priceCents >= paidFloorCents;
}

export function formatUsd(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
}

export function formatGroupedNumber(value: number): string {
  return value.toLocaleString("en-US");
}

export function parseGroupedNumber(raw: string): number | null {
  const cleaned = raw.replace(/,/g, "").trim();
  if (!cleaned) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

export function parseUsdToCents(raw: string): number {
  const dollars = parseGroupedNumber(raw);
  return dollars == null ? 0 : Math.round(dollars * 100);
}

export function inversionWarning(opts: {
  priceCents: number;
  maxViews: number | null;
  validityHours: number | null;
  others: Array<{priceCents: number; maxViews: number | null; validityHours: number | null; label: string}>;
}): string | null {
  for (const other of opts.others) {
    const broaderViews = opts.maxViews == null || (other.maxViews != null && opts.maxViews >= other.maxViews);
    const broaderTime = opts.validityHours == null || (other.validityHours != null && opts.validityHours >= other.validityHours);
    if (broaderViews && broaderTime && opts.priceCents < other.priceCents) {
      return `This offer gives equal or broader rights than ${other.label} at a lower price.`;
    }
  }
  return null;
}
