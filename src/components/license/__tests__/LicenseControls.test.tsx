import {fireEvent, render, screen, waitFor} from "@testing-library/react";
import "@testing-library/jest-dom";
import {ProfileContext, type Profile} from "@/contexts/ProfileContext";
import {LicenseControls} from "@/components/license/LicenseButton";

jest.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenuItem: ({children, onSelect}: {children: React.ReactNode; onSelect?: () => void}) => (
    <button onClick={() => onSelect?.()}>{children}</button>
  ),
}));

const json = (body: unknown) => ({ok: true, json: async () => body}) as Response;

const unpaidProfile: Profile = {
  id: "u1",
  email: "user@example.com",
  display_name: "User",
  qr_overlay_position: "bottom-right",
  role: "user",
  plan: "free",
  plan_ends_at: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

function renderControls(profile: Profile) {
  return render(
    <ProfileContext.Provider
      value={{
        profile,
        loading: false,
        error: null,
        initialized: true,
        refreshProfile: async () => undefined,
        updateProfile: async () => undefined,
      }}>
      <LicenseControls kind="video" workId="v1" title="clip.mp4">
        {(item) => item}
      </LicenseControls>
    </ProfileContext.Provider>,
  );
}

describe("LicenseControls", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(navigator, "clipboard", {value: {writeText: jest.fn().mockResolvedValue(undefined)}, configurable: true});
  });

  it("opens the unpaid license form for a non-paying user", async () => {
    (global.fetch as jest.Mock).mockImplementation(async (url: string) => {
      if (url === "/api/commerce/status") return json({success: true, data: {enabled: true, billing: false}});
      if (String(url).startsWith("/api/licenses")) return json({success: true, data: []});
      return json({success: true, data: []});
    });
    renderControls(unpaidProfile);
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith("/api/commerce/status"));
    fireEvent.click(screen.getByText("Licenses"));
    expect(await screen.findByText("Create license")).toBeInTheDocument();
    expect(screen.getByText("Label")).toBeInTheDocument();
    expect(screen.queryByLabelText("License required")).not.toBeInTheDocument();
  });

  it("requires the agreement on the first licenses click for a billing user", async () => {
    (global.fetch as jest.Mock).mockImplementation(async (url: string) => {
      if (url === "/api/commerce/status") {
        return json({success: true, data: {enabled: true, billing: true, agreementAccepted: false, bankReady: false}});
      }
      if (String(url).startsWith("/api/licenses")) return json({success: true, data: []});
      return json({success: true, data: []});
    });
    renderControls({...unpaidProfile, email: "elon@saivd.io", role: "superuser", plan: "premium", plan_ends_at: "2099-01-01T00:00:00Z"});
    expect(await screen.findByText("License pricing")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Licenses"));
    expect(await screen.findByText("View licensing and billing agreement")).toBeInTheDocument();
    expect(screen.getByText("Accept terms")).toBeDisabled();
    expect(screen.queryByLabelText("License required")).not.toBeInTheDocument();
    expect(screen.queryByText("Create license")).not.toBeInTheDocument();
  });

  it("tells a billing user which bank fields are missing and in what format", async () => {
    (global.fetch as jest.Mock).mockImplementation(async (url: string) => {
      if (url === "/api/commerce/status") {
        return json({success: true, data: {enabled: true, billing: true, agreementAccepted: true, bankReady: false}});
      }
      if (String(url).startsWith("/api/licenses")) return json({success: true, data: []});
      if (String(url).startsWith("/api/commerce/rate-card")) {
        return json({
          success: true,
          workCategory: "short_video",
          data: [{tier: "single_view", mediaCategory: "short_video", label: "Single View", priceCents: 199, billingInterval: "one_time"}],
        });
      }
      return json({success: true, data: []});
    });
    renderControls({...unpaidProfile, plan: "premium", plan_ends_at: "2099-01-01T00:00:00Z"});
    fireEvent.click(await screen.findByText("Licenses"));
    expect(await screen.findByText("Format: exactly 9 digits")).toBeInTheDocument();
    expect(screen.getByText("Routing number: exactly 9 digits")).toBeInTheDocument();
    expect(screen.getByText("Copy stays inactive until a bank account is saved in the required format.")).toBeInTheDocument();
    expect(screen.getByRole("button", {name: "Copy"})).toBeDisabled();
  });

  it("opens only the license and share picker for a paying license-billing user", async () => {
    (global.fetch as jest.Mock).mockImplementation(async (url: string) => {
      if (url === "/api/commerce/status") {
        return json({success: true, data: {enabled: true, billing: true, agreementAccepted: true, bankReady: true}});
      }
      if (String(url).startsWith("/api/licenses")) return json({success: true, data: []});
      if (String(url).startsWith("/api/commerce/rate-card")) {
        return json({
          success: true,
          workCategory: "short_video",
          data: [
            {tier: "single_view", mediaCategory: "short_video", label: "Single View", priceCents: 199, billingInterval: "one_time"},
            {tier: "unlimited", mediaCategory: "short_video", label: "Unlimited", priceCents: 39900, billingInterval: "year"},
            {tier: "single_view", mediaCategory: "film", label: "Single View", priceCents: 399, billingInterval: "one_time"},
          ],
        });
      }
      return json({success: true, data: []});
    });
    renderControls({...unpaidProfile, plan: "premium", plan_ends_at: "2099-01-01T00:00:00Z"});
    expect(await screen.findByText("License pricing")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Licenses"));
    expect(await screen.findByLabelText("License required")).toBeInTheDocument();
    expect(screen.getByLabelText("Link")).toBeInTheDocument();
    expect(screen.getByLabelText("Embedded code")).toBeInTheDocument();
    expect(screen.queryByText("Create license")).not.toBeInTheDocument();
    expect(screen.queryByText("Label")).not.toBeInTheDocument();
    await waitFor(() => {
      const options = screen.getByLabelText("License required").querySelectorAll("option");
      expect([...options].map((option) => option.textContent)).toEqual(["Single View · $1.99", "Unlimited · $399.00 / year"]);
    });
  });
});
