import {findLibraryByToken} from "../library";
import {libraryPublicToken, libraryToken} from "../library-token";
import {tokenHash} from "../service";

const maybeSingle = jest.fn();
const eq = jest.fn(() => ({maybeSingle}));

jest.mock("@/utils/supabase/admin", () => ({
  createServiceRoleClient: () => ({
    from: () => ({
      select: () => ({eq}),
    }),
  }),
}));

describe("findLibraryByToken", () => {
  const previous = process.env.DRM_LINK_SECRET;
  const library = {id: "11111111-1111-4111-8111-111111111111", title: "Gallery", is_public: true, link_version: 1};

  beforeEach(() => {
    process.env.DRM_LINK_SECRET = "local-drm-test-secret-value-32chars";
    maybeSingle.mockReset();
    eq.mockClear();
  });

  afterEach(() => {
    process.env.DRM_LINK_SECRET = previous;
  });

  it("returns the hash match for an existing library token", async () => {
    maybeSingle.mockResolvedValue({data: library});
    const token = libraryToken(library.id, library.link_version);
    await expect(findLibraryByToken(token)).resolves.toEqual(library);
    expect(eq).toHaveBeenCalledWith("token_hash", tokenHash(token));
  });

  it("accepts a current id-bound token even when the stored hash belongs to another environment", async () => {
    maybeSingle.mockResolvedValue({data: library});
    const token = libraryPublicToken(library.id, library.link_version);
    await expect(findLibraryByToken(token)).resolves.toEqual(library);
    expect(eq).toHaveBeenCalledWith("id", library.id);
  });

  it("rejects an id-bound token from an old link version", async () => {
    maybeSingle.mockResolvedValue({data: {...library, link_version: 2}});
    const token = libraryPublicToken(library.id, 1);
    await expect(findLibraryByToken(token)).resolves.toBeNull();
  });

  it("returns null when neither the stored hash nor this server minted the token", async () => {
    maybeSingle.mockResolvedValue({data: null});
    await expect(findLibraryByToken("not-a-library-token")).resolves.toBeNull();
  });
});
