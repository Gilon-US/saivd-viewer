import {openLibrarySession, sealLibrarySession} from "../library-session";

describe("library session", () => {
  const previous = process.env.DRM_LINK_SECRET;

  beforeEach(() => {
    process.env.DRM_LINK_SECRET = "local-drm-test-secret-value-32chars";
  });

  afterEach(() => {
    process.env.DRM_LINK_SECRET = previous;
  });

  it("round-trips a signed session", () => {
    const sealed = sealLibrarySession({
      libraryId: "11111111-1111-4111-8111-111111111111",
      version: 1,
      exp: Date.now() + 60_000,
    });
    expect(openLibrarySession(sealed)).toMatchObject({
      libraryId: "11111111-1111-4111-8111-111111111111",
      version: 1,
    });
  });

  it("rejects a tampered or expired session", () => {
    const sealed = sealLibrarySession({
      libraryId: "11111111-1111-4111-8111-111111111111",
      version: 1,
      exp: Date.now() + 60_000,
    });
    expect(openLibrarySession(`${sealed}x`)).toBeNull();
    expect(openLibrarySession(sealLibrarySession({
      libraryId: "11111111-1111-4111-8111-111111111111",
      version: 1,
      exp: Date.now() - 1,
    }))).toBeNull();
  });
});
