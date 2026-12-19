import {normalizeCountries} from "./countries";

export type LicenseRules = {
  label?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  maxViews?: number | null;
  countryMode?: string | null;
  countries?: string[] | null;
};

export function readRules(body: Record<string, unknown>, partial: boolean): {rules?: LicenseRules; message?: string} {
  const rules: LicenseRules = {};
  if (!partial || "label" in body) {
    if (body.label != null && typeof body.label !== "string") return {message: "Label must be text"};
    if (typeof body.label === "string" && body.label.length > 120) return {message: "Label is too long"};
    rules.label = typeof body.label === "string" ? body.label : null;
  }
  if (!partial || "startsAt" in body) rules.startsAt = body.startsAt == null || body.startsAt === "" ? null : String(body.startsAt);
  if (!partial || "endsAt" in body) rules.endsAt = body.endsAt == null || body.endsAt === "" ? null : String(body.endsAt);
  if (rules.startsAt && !Number.isFinite(Date.parse(rules.startsAt))) return {message: "Start date is not valid"};
  if (rules.endsAt && !Number.isFinite(Date.parse(rules.endsAt))) return {message: "End date is not valid"};
  if (rules.startsAt && rules.endsAt && Date.parse(rules.endsAt) <= Date.parse(rules.startsAt)) {
    return {message: "The end date must be after the start date"};
  }
  if (rules.endsAt && Date.parse(rules.endsAt) <= Date.now()) return {message: "The end date must be in the future"};
  if (!partial || "maxViews" in body) {
    if (body.maxViews == null || body.maxViews === "") rules.maxViews = null;
    else if (!Number.isInteger(body.maxViews) || Number(body.maxViews) < 1) return {message: "Views must be at least 1"};
    else rules.maxViews = Number(body.maxViews);
  }
  const mode = body.countryMode;
  const countries = body.countries;
  if (!partial || "countryMode" in body || "countries" in body) {
    if (mode == null && (countries == null || (Array.isArray(countries) && countries.length === 0))) {
      rules.countryMode = null;
      rules.countries = [];
    } else if (mode !== "allow" && mode !== "block") {
      return {message: "Country mode must be allow or block"};
    } else {
      const codes = normalizeCountries(countries);
      if (!codes || codes.length < 1) return {message: "Unknown country"};
      rules.countryMode = mode;
      rules.countries = codes;
    }
  }
  return {rules};
}
