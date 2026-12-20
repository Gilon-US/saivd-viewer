import {normalizeCountries} from "../countries";
import {readRules} from "../rules";

describe("license rules", () => {
  it("rejects an unknown country and accepts a known one", () => {
    expect(normalizeCountries(["Israel"])).toBeNull();
    expect(normalizeCountries(["us"])).toEqual(["US"]);
  });

  it("rejects zero views and an end before the start", () => {
    expect(readRules({maxViews: 0}, false).message).toBeTruthy();
    const start = new Date(Date.now() + 864e5).toISOString();
    const end = new Date(Date.now() + 3600e3).toISOString();
    expect(readRules({startsAt: start, endsAt: end}, false).message).toBeTruthy();
  });
});
