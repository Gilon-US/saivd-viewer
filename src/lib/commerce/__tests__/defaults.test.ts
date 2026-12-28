import {FALLBACK_RATE_DEFAULTS, mediaCategoryForWork} from "@/lib/commerce/defaults";

describe("license commerce defaults", () => {
  it("seeds seven tiers for each media category", () => {
    expect(FALLBACK_RATE_DEFAULTS).toHaveLength(21);
    expect(FALLBACK_RATE_DEFAULTS.filter((row) => row.tier === "unlimited").every((row) => row.billing_interval === "year")).toBe(true);
  });

  it("keeps paid default prices at or above the $2.99 floor", () => {
    expect(FALLBACK_RATE_DEFAULTS.every((row) => row.price_cents === 0 || row.price_cents >= 299)).toBe(true);
  });

  it("maps works onto image, short video, and film", () => {
    expect(mediaCategoryForWork("image", null)).toBe("image");
    expect(mediaCategoryForWork("video", 120)).toBe("short_video");
    expect(mediaCategoryForWork("video", 1801)).toBe("film");
    expect(mediaCategoryForWork("video", null)).toBe("film");
  });
});
