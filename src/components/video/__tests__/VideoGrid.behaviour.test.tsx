import {fireEvent, render, screen, waitFor} from "@testing-library/react";
import "@testing-library/jest-dom";
import {VideoGrid, type Video} from "../VideoGrid";

// eslint-disable-next-line no-var
var toastFn: jest.Mock;
jest.mock("@/hooks/useToast", () => {
  toastFn = jest.fn();
  return {useToast: () => ({toast: toastFn})};
});
// eslint-disable-next-line no-var
var playerProps: Record<string, unknown> | null;
jest.mock("../VideoPlayer", () => ({
  VideoPlayer: (props: Record<string, unknown>) => {
    playerProps = props;
    return <div data-testid="player" />;
  },
}));
// Radix menus need pointer events jsdom lacks; render the items inline.
jest.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({children}: {children: React.ReactNode}) => <div>{children}</div>,
  DropdownMenuTrigger: ({children}: {children: React.ReactNode}) => <div>{children}</div>,
  DropdownMenuContent: ({children}: {children: React.ReactNode}) => <div>{children}</div>,
  DropdownMenuItem: ({children, onClick}: {children: React.ReactNode; onClick?: () => void}) => (
    <button onClick={onClick}>{children}</button>
  ),
}));

const video: Video = {
  id: "v1",
  filename: "clip.mp4",
  original_url: "k",
  playback_url: "https://list.example/clip.mp4",
  original_thumbnail_url: "",
  preview_thumbnail_data: "data:image/png;base64,AAAA",
  processed_url: null,
  processed_thumbnail_url: null,
  status: "processed",
  upload_date: "2026-12-01T00:00:00Z",
  source_display_aspect: 1.5,
};
const json = (body: unknown, ok = true) => ({ok, json: async () => body}) as Response;

describe("VideoGrid behaviour", () => {
  const onRefresh = jest.fn();
  const writeText = jest.fn().mockResolvedValue(undefined);
  const setup = () =>
    render(
      <VideoGrid videos={[video]} isLoading={false} error={null} onRefresh={onRefresh} onOpenUploadModal={jest.fn()} />,
    );

  beforeEach(() => {
    jest.clearAllMocks();
    playerProps = null;
    writeText.mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {value: {writeText}, configurable: true});
  });

  it("plays the URL returned by the play endpoint, with verification on", async () => {
    (global.fetch as jest.Mock).mockResolvedValue(
      json({success: true, data: {playbackUrl: "https://play.example/x.mp4", sourceDisplayAspect: 0.5625}}),
    );
    setup();
    fireEvent.click(screen.getByAltText("clip.mp4 - Preview"));
    await screen.findByTestId("player");
    expect(global.fetch).toHaveBeenCalledWith("/api/videos/v1/play?variant=original");
    expect(playerProps).toMatchObject({
      videoUrl: "https://play.example/x.mp4",
      videoId: "v1",
      enableFrameAnalysis: true,
      verificationStatus: "verifying",
      displayAspectRatio: 0.5625,
      playbackContext: "dashboard",
    });
  });

  it("falls back to the list URL when the play endpoint fails", async () => {
    (global.fetch as jest.Mock).mockRejectedValue(new Error("down"));
    setup();
    fireEvent.click(screen.getByAltText("clip.mp4 - Preview"));
    await screen.findByTestId("player");
    expect(playerProps).toMatchObject({videoUrl: "https://list.example/clip.mp4", displayAspectRatio: 1.5});
  });

  it("copies the share link and the embed code", async () => {
    setup();
    fireEvent.click(screen.getByText("Copy share link"));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/v/v1`));
    fireEvent.click(screen.getByText("Copy embed code"));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(2));
    expect(writeText.mock.calls[1][0]).toContain(`src="${window.location.origin}/embed/v1"`);
    expect(writeText.mock.calls[1][0]).toContain("aspect-ratio:16/9");
    expect(toastFn).toHaveBeenCalledWith(expect.objectContaining({title: "Embed code copied", variant: "success"}));
  });

  it("deletes after confirmation and refreshes", async () => {
    (global.fetch as jest.Mock).mockResolvedValue(json({success: true}));
    setup();
    fireEvent.click(screen.getByTitle('Delete "clip.mp4"'));
    fireEvent.click(await screen.findByRole("button", {name: "Delete Video"}));
    await waitFor(() => expect(onRefresh).toHaveBeenCalledTimes(1));
    expect(global.fetch).toHaveBeenCalledWith("/api/videos/v1", {method: "DELETE"});
  });

  it("reports a failed delete and does not refresh", async () => {
    (global.fetch as jest.Mock).mockResolvedValue(json({success: false, error: {message: "nope"}}, false));
    jest.spyOn(console, "error").mockImplementation(() => {});
    setup();
    fireEvent.click(screen.getByTitle('Delete "clip.mp4"'));
    fireEvent.click(await screen.findByRole("button", {name: "Delete Video"}));
    await waitFor(() =>
      expect(toastFn).toHaveBeenCalledWith(expect.objectContaining({title: "Delete failed", description: "nope"})),
    );
    expect(onRefresh).not.toHaveBeenCalled();
  });
});
