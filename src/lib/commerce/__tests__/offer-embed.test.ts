import {offerEmbedSnippet} from "@/lib/commerce/offer-embed";

describe("offerEmbedSnippet", () => {
  it("points the iframe at the framable buy embed", () => {
    const snippet = offerEmbedSnippet("https://viewer.saivd.io/buy/abc123");
    expect(snippet).toContain('src="https://viewer.saivd.io/embed/buy/abc123"');
    expect(snippet).toContain("min-height:520px");
    expect(snippet).not.toContain('src="https://viewer.saivd.io/buy/abc123"');
  });
});
