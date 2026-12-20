import {libraryToken} from "../library-token";

describe("library token", () => {
  const previous = process.env.DRM_LINK_SECRET;
  beforeEach(() => {
    process.env.DRM_LINK_SECRET = "local-drm-test-secret-value-32chars";
  });
  afterEach(() => {
    process.env.DRM_LINK_SECRET = previous;
  });

  it("changes when the link version changes", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    expect(libraryToken(id, 1)).not.toBe(libraryToken(id, 2));
    expect(libraryToken(id, 1)).toBe(libraryToken(id, 1));
  });
});
