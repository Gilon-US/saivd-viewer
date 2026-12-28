import {formatGroupedNumber, formatUsd, inversionWarning, paidOfferAllowed, parseGroupedNumber, parseUsdToCents, splitAfterStripe} from "@/lib/commerce/money";

describe("license commerce money", () => {
  it("splits a $2.99 sale after a 39 cent Stripe fee at 20%", () => {
    const split = splitAfterStripe({licenseCents: 299, stripeFeeCents: 39, saivdFeeBps: 2000, reserveBps: 1000});
    expect(split.netCents).toBe(260);
    expect(split.saivdCents).toBe(52);
    expect(split.sellerCents).toBe(208);
    expect(split.reserveCents).toBe(21);
  });

  it("gives the seller nothing when Stripe fees consume the license price", () => {
    const split = splitAfterStripe({licenseCents: 99, stripeFeeCents: 99, saivdFeeBps: 2000});
    expect(split.sellerCents).toBe(0);
    expect(split.netCents).toBe(0);
  });

  it("allows Free and blocks paid prices under the floor", () => {
    expect(paidOfferAllowed(0, 99)).toBe(true);
    expect(paidOfferAllowed(98, 99)).toBe(false);
    expect(paidOfferAllowed(99, 99)).toBe(true);
  });

  it("formats and parses thousand separators", () => {
    expect(formatUsd(149900)).toBe("$1,499.00");
    expect(formatGroupedNumber(100000)).toBe("100,000");
    expect(parseGroupedNumber("1,000")).toBe(1000);
    expect(parseUsdToCents("1,499.00")).toBe(149900);
  });

  it("warns when broader rights cost less", () => {
    const warning = inversionWarning({
      priceCents: 5900,
      maxViews: null,
      validityHours: null,
      others: [{priceCents: 7900, maxViews: 100000, validityHours: 8760, label: "Professional Distribution"}],
    });
    expect(warning).toMatch(/Professional Distribution/);
  });
});
