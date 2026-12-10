import {getCreatorApiOrigin} from "@/lib/creator-api-origin";

describe("creator-api-origin", () => {
  const original = process.env.NEXT_PUBLIC_SAIVD_API_URL;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.NEXT_PUBLIC_SAIVD_API_URL;
    } else {
      process.env.NEXT_PUBLIC_SAIVD_API_URL = original;
    }
  });

  it("strips trailing slashes from env URL", () => {
    process.env.NEXT_PUBLIC_SAIVD_API_URL = "https://creator.example.com///";
    expect(getCreatorApiOrigin()).toBe("https://creator.example.com");
  });

  it("defaults to saivd.netlify.app", () => {
    delete process.env.NEXT_PUBLIC_SAIVD_API_URL;
    expect(getCreatorApiOrigin()).toBe("https://saivd.netlify.app");
  });
});
