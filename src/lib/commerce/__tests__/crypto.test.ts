import {decryptText, encryptText, offerToken, tokenHash} from "@/lib/commerce/crypto";

describe("license commerce crypto", () => {
  const previous = process.env.DRM_LINK_SECRET;

  beforeEach(() => {
    process.env.DRM_LINK_SECRET = "local-drm-test-secret-value-32chars";
  });
  afterEach(() => {
    process.env.DRM_LINK_SECRET = previous;
  });

  it("makes a stable offer token that can be hashed", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const token = offerToken(id);
    expect(offerToken(id)).toBe(token);
    expect(tokenHash(token)).toHaveLength(64);
  });

  it("round-trips encrypted bank details", () => {
    const payload = encryptText(JSON.stringify({accountNumber: "123456789"}));
    expect(payload).not.toContain("123456789");
    expect(JSON.parse(decryptText(payload)).accountNumber).toBe("123456789");
  });
});
