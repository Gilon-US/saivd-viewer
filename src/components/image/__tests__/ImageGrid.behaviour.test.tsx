import {fireEvent, render, screen, waitFor} from "@testing-library/react";
import "@testing-library/jest-dom";
import {ImageGrid} from "../ImageGrid";
import type {ImageRecord} from "@/hooks/useImages";

// eslint-disable-next-line no-var
var toastFn: jest.Mock;
jest.mock("@/hooks/useToast", () => {
  toastFn = jest.fn();
  return {useToast: () => ({toast: toastFn})};
});
jest.mock("../ImageLightbox", () => ({
  ImageLightbox: ({imageId}: {imageId: string}) => <div data-testid="lightbox">{imageId}</div>,
}));
jest.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({children}: {children: React.ReactNode}) => <div>{children}</div>,
  DropdownMenuTrigger: ({children}: {children: React.ReactNode}) => <div>{children}</div>,
  DropdownMenuContent: ({children}: {children: React.ReactNode}) => <div>{children}</div>,
  DropdownMenuItem: ({children, onClick}: {children: React.ReactNode; onClick?: () => void}) => (
    <button onClick={onClick}>{children}</button>
  ),
}));

const image = {
  id: "i1",
  filename: "photo.png",
  original_url: "https://img.example/photo.png",
  created_at: "2026-12-01T00:00:00Z",
} as ImageRecord;

describe("ImageGrid behaviour", () => {
  const onRefresh = jest.fn();
  const onDelete = jest.fn();
  const writeText = jest.fn();
  const setup = () =>
    render(
      <ImageGrid
        images={[image]}
        isLoading={false}
        error={null}
        onRefresh={onRefresh}
        onOpenUploadModal={jest.fn()}
        onDelete={onDelete}
      />,
    );

  beforeEach(() => {
    jest.clearAllMocks();
    writeText.mockResolvedValue(undefined);
    onDelete.mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {value: {writeText}, configurable: true});
  });

  it("opens the lightbox for the clicked image", async () => {
    setup();
    fireEvent.click(screen.getByAltText("photo.png"));
    expect(await screen.findByTestId("lightbox")).toHaveTextContent("i1");
  });

  it("copies the share link and the embed code", async () => {
    setup();
    fireEvent.click(screen.getByText("Copy share link"));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/i/i1`));
    fireEvent.click(screen.getByText("Copy embed code"));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(2));
    expect(writeText.mock.calls[1][0]).toContain(`src="${window.location.origin}/embed/i/i1"`);
    expect(writeText.mock.calls[1][0]).toContain("aspect-ratio:1/1");
  });

  it("deletes after confirmation and refreshes", async () => {
    setup();
    fireEvent.click(screen.getByTitle('Delete "photo.png"'));
    fireEvent.click(await screen.findByRole("button", {name: "Delete Image"}));
    await waitFor(() => expect(onRefresh).toHaveBeenCalledTimes(1));
    expect(onDelete).toHaveBeenCalledWith("i1");
  });

  it("reports a failed delete and does not refresh", async () => {
    onDelete.mockRejectedValue(new Error("nope"));
    setup();
    fireEvent.click(screen.getByTitle('Delete "photo.png"'));
    fireEvent.click(await screen.findByRole("button", {name: "Delete Image"}));
    await waitFor(() =>
      expect(toastFn).toHaveBeenCalledWith(expect.objectContaining({title: "Delete failed", description: "nope"})),
    );
    expect(onRefresh).not.toHaveBeenCalled();
  });
});
