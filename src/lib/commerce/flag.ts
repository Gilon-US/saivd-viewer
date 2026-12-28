/** Paid licensing stays off unless LICENSE_COMMERCE_ENABLED=1. Unpaid DRM does not use this flag. */
export function licenseCommerceEnabled(): boolean {
  return process.env.LICENSE_COMMERCE_ENABLED === "1";
}

export function licenseStripeTaxEnabled(): boolean {
  return process.env.LICENSE_STRIPE_TAX === "1";
}
