import {licenseCommerceEnabled, licenseStripeTaxEnabled} from "@/lib/commerce/flag";

describe("license commerce flag", () => {
  const previousCommerce = process.env.LICENSE_COMMERCE_ENABLED;
  const previousTax = process.env.LICENSE_STRIPE_TAX;

  afterEach(() => {
    process.env.LICENSE_COMMERCE_ENABLED = previousCommerce;
    process.env.LICENSE_STRIPE_TAX = previousTax;
  });

  it("stays off unless the flag is exactly 1", () => {
    delete process.env.LICENSE_COMMERCE_ENABLED;
    expect(licenseCommerceEnabled()).toBe(false);
    process.env.LICENSE_COMMERCE_ENABLED = "true";
    expect(licenseCommerceEnabled()).toBe(false);
    process.env.LICENSE_COMMERCE_ENABLED = "1";
    expect(licenseCommerceEnabled()).toBe(true);
  });

  it("keeps Stripe Tax off unless LICENSE_STRIPE_TAX=1", () => {
    delete process.env.LICENSE_STRIPE_TAX;
    expect(licenseStripeTaxEnabled()).toBe(false);
    process.env.LICENSE_STRIPE_TAX = "1";
    expect(licenseStripeTaxEnabled()).toBe(true);
  });
});
