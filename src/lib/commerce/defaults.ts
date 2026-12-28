export const LICENSE_TIERS = [
  "single_view",
  "personal",
  "group",
  "basic_distribution",
  "extended_distribution",
  "professional_distribution",
  "unlimited",
] as const;

export type LicenseTier = (typeof LICENSE_TIERS)[number];
export type MediaCategory = "image" | "short_video" | "film";

export type RateDefault = {
  tier: LicenseTier;
  media_category: MediaCategory;
  label: string;
  max_views: number | null;
  validity_hours: number | null;
  price_cents: number;
  billing_interval: "one_time" | "year";
  sort_order: number;
};

export const FALLBACK_RATE_DEFAULTS: RateDefault[] = [
  {tier: "single_view", media_category: "image", label: "Single View", max_views: 1, validity_hours: 48, price_cents: 299, billing_interval: "one_time", sort_order: 1},
  {tier: "single_view", media_category: "short_video", label: "Single View", max_views: 1, validity_hours: 48, price_cents: 299, billing_interval: "one_time", sort_order: 1},
  {tier: "single_view", media_category: "film", label: "Single View", max_views: 1, validity_hours: 48, price_cents: 399, billing_interval: "one_time", sort_order: 1},
  {tier: "personal", media_category: "image", label: "Personal", max_views: 10, validity_hours: 168, price_cents: 299, billing_interval: "one_time", sort_order: 2},
  {tier: "personal", media_category: "short_video", label: "Personal", max_views: 10, validity_hours: 168, price_cents: 499, billing_interval: "one_time", sort_order: 2},
  {tier: "personal", media_category: "film", label: "Personal", max_views: 10, validity_hours: 168, price_cents: 1499, billing_interval: "one_time", sort_order: 2},
  {tier: "group", media_category: "image", label: "Group", max_views: 100, validity_hours: 720, price_cents: 700, billing_interval: "one_time", sort_order: 3},
  {tier: "group", media_category: "short_video", label: "Group", max_views: 100, validity_hours: 720, price_cents: 2900, billing_interval: "one_time", sort_order: 3},
  {tier: "group", media_category: "film", label: "Group", max_views: 100, validity_hours: 720, price_cents: 9900, billing_interval: "one_time", sort_order: 3},
  {tier: "basic_distribution", media_category: "image", label: "Basic Distribution", max_views: 1000, validity_hours: 720, price_cents: 1500, billing_interval: "one_time", sort_order: 4},
  {tier: "basic_distribution", media_category: "short_video", label: "Basic Distribution", max_views: 1000, validity_hours: 720, price_cents: 7900, billing_interval: "one_time", sort_order: 4},
  {tier: "basic_distribution", media_category: "film", label: "Basic Distribution", max_views: 1000, validity_hours: 720, price_cents: 39900, billing_interval: "one_time", sort_order: 4},
  {tier: "extended_distribution", media_category: "image", label: "Extended Distribution", max_views: 10000, validity_hours: 2160, price_cents: 2900, billing_interval: "one_time", sort_order: 5},
  {tier: "extended_distribution", media_category: "short_video", label: "Extended Distribution", max_views: 10000, validity_hours: 2160, price_cents: 19900, billing_interval: "one_time", sort_order: 5},
  {tier: "extended_distribution", media_category: "film", label: "Extended Distribution", max_views: 10000, validity_hours: 2160, price_cents: 149900, billing_interval: "one_time", sort_order: 5},
  {tier: "professional_distribution", media_category: "image", label: "Professional Distribution", max_views: 100000, validity_hours: 8760, price_cents: 7900, billing_interval: "one_time", sort_order: 6},
  {tier: "professional_distribution", media_category: "short_video", label: "Professional Distribution", max_views: 100000, validity_hours: 8760, price_cents: 49900, billing_interval: "one_time", sort_order: 6},
  {tier: "professional_distribution", media_category: "film", label: "Professional Distribution", max_views: 100000, validity_hours: 8760, price_cents: 499900, billing_interval: "one_time", sort_order: 6},
  {tier: "unlimited", media_category: "image", label: "Unlimited", max_views: null, validity_hours: null, price_cents: 5900, billing_interval: "year", sort_order: 7},
  {tier: "unlimited", media_category: "short_video", label: "Unlimited", max_views: null, validity_hours: null, price_cents: 39900, billing_interval: "year", sort_order: 7},
  {tier: "unlimited", media_category: "film", label: "Unlimited", max_views: null, validity_hours: null, price_cents: 399900, billing_interval: "year", sort_order: 7},
];

export const DEFAULT_SETTINGS = {
  paid_floor_cents: 299,
  delivery_allowance_cents: 10,
  free_video_max_views: 10,
  free_video_max_days: 7,
  dispute_reserve_bps: 1000,
  default_saivd_fee_bps: 2000,
  buyer_country: "US",
  payout_floor_cents: 2500,
  hold_days: 14,
  bank_change_cooloff_hours: 48,
};

export function isLicenseTier(value: unknown): value is LicenseTier {
  return typeof value === "string" && (LICENSE_TIERS as readonly string[]).includes(value);
}

/** Limited single-view first, Unlimited last. Matches the default rate-card ladder. */
export function licenseTierSortOrder(tier: string): number {
  const index = (LICENSE_TIERS as readonly string[]).indexOf(tier);
  return index === -1 ? LICENSE_TIERS.length : index;
}

export function compareLicenseTiers(a: string, b: string): number {
  return licenseTierSortOrder(a) - licenseTierSortOrder(b);
}

export function mediaCategoryForWork(kind: "video" | "image", durationSeconds: number | null | undefined): MediaCategory {
  if (kind === "image") return "image";
  if (durationSeconds == null || !Number.isFinite(durationSeconds) || durationSeconds > 1800) return "film";
  return "short_video";
}
