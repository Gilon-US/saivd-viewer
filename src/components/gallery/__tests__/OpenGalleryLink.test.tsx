import {render, screen, waitFor} from "@testing-library/react";
import {OpenGalleryLink} from "../OpenGalleryLink";

describe("OpenGalleryLink", () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: {link: "http://localhost:3001/g/library-token"},
      }),
    }) as unknown as typeof fetch;
  });

  it("opens the public library in a new tab", async () => {
    render(<OpenGalleryLink />);
    const link = await waitFor(() => screen.getByRole("link", {name: "Open public gallery"}));
    expect(link).toHaveAttribute("href", "/g/library-token");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
});
