import {FALLBACK_RATE_DEFAULTS, LICENSE_TIERS, compareLicenseTiers, mediaCategoryForWork} from "@/lib/commerce/defaults";

describe("license commerce defaults", () => {
  it("seeds seven tiers for each media category", () => {
    expect(FALLBACK_RATE_DEFAULTS).toHaveLength(21);
    expect(FALLBACK_RATE_DEFAULTS.filter((row) => row.tier === "unlimited").every((row) => row.billing_interval === "year")).toBe(true);
  });

  it("keeps paid default prices at or above the $0.99 floor", () => {
    expect(FALLBACK_RATE_DEFAULTS.every((row) => row.price_cents === 0 || row.price_cents >= 99)).toBe(true);
    expect(FALLBACK_RATE_DEFAULTS.find((row) => row.tier === "single_view" && row.media_category === "image")?.price_cents).toBe(99);
    expect(FALLBACK_RATE_DEFAULTS.find((row) => row.tier === "single_view" && row.media_category === "short_video")?.price_cents).toBe(199);
  });

  it("maps works onto image, short video, and film", () => {
    expect(mediaCategoryForWork("image", null)).toBe("image");
    expect(mediaCategoryForWork("video", 120)).toBe("short_video");
    expect(mediaCategoryForWork("video", 1801)).toBe("film");
    expect(mediaCategoryForWork("video", null)).toBe("film");
  });

  it("orders tiers from the most limited view to Unlimited", () => {
    const alphabetical = [...LICENSE_TIERS].sort((a, b) => a.localeCompare(b));
    expect(alphabetical[0]).toBe("basic_distribution");
    expect([...LICENSE_TIERS].sort(compareLicenseTiers)).toEqual([...LICENSE_TIERS]);
    for (const category of ["image", "short_video", "film"] as const) {
      const rows = FALLBACK_RATE_DEFAULTS.filter((row) => row.media_category === category)
        .slice()
        .sort((a, b) => compareLicenseTiers(a.tier, b.tier));
      expect(rows.map((row) => row.tier)).toEqual([...LICENSE_TIERS]);
      expect(rows[0]?.max_views).toBe(1);
      expect(rows.at(-1)?.tier).toBe("unlimited");
    }
  });
});
