import {linkToken, tokenHash} from "../link-token";
import {issueViewTicket, verifyViewTicket} from "../view-ticket";

const SECRET = "local-drm-test-secret-value-32chars";

describe("drm link token and view ticket", () => {
  const previous = process.env.DRM_LINK_SECRET;
  beforeEach(() => {
    process.env.DRM_LINK_SECRET = SECRET;
  });
  afterEach(() => {
    process.env.DRM_LINK_SECRET = previous;
  });

  it("recomputes the same link token and hashes it", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const token = linkToken(id);
    expect(linkToken(id)).toBe(token);
    expect(tokenHash(token)).toHaveLength(64);
    expect(tokenHash(token)).not.toContain(token);
  });

  it("rejects altered, expired and other-license tickets", () => {
    const a = "11111111-1111-4111-8111-111111111111";
    const b = "22222222-2222-4222-8222-222222222222";
    const ticket = issueViewTicket(a, new Date());
    expect(verifyViewTicket(ticket, a)).toBe(true);
    expect(verifyViewTicket(ticket.slice(0, -1) + "x", a)).toBe(false);
    expect(verifyViewTicket(issueViewTicket(a, new Date(Date.now() - 31 * 60 * 1000)), a)).toBe(false);
    expect(verifyViewTicket(ticket, b)).toBe(false);
  });

  it("refuses a short secret", () => {
    process.env.DRM_LINK_SECRET = "short";
    expect(() => linkToken("11111111-1111-4111-8111-111111111111")).toThrow(/DRM_LINK_SECRET/);
  });
});
