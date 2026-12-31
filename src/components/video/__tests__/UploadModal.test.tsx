import {render, screen, fireEvent} from "@testing-library/react";
import {UploadModal} from "../UploadModal";

jest.mock("@/components/media/LibraryUploader", () => ({
  LibraryUploader: ({
    onUploadComplete,
  }: {
    onUploadComplete: (data: {kind: "video"; filename: string}) => void;
  }) => (
    <button onClick={() => onUploadComplete({kind: "video", filename: "test.mp4"})}>Mock LibraryUploader</button>
  ),
}));

describe("UploadModal", () => {
  const mockProps = {
    isOpen: true,
    onClose: jest.fn(),
    onUploadComplete: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      json: async () => null,
    });
  });

  it("renders when isOpen is true", () => {
    render(<UploadModal {...mockProps} />);

    expect(screen.getByText("Upload Media")).toBeInTheDocument();
    expect(screen.getByText("Mock LibraryUploader")).toBeInTheDocument();
  });

  it("does not render when isOpen is false", () => {
    render(<UploadModal {...mockProps} isOpen={false} />);

    expect(screen.queryByText("Upload Media")).not.toBeInTheDocument();
  });

  it("calls onClose when close button is clicked", () => {
    render(<UploadModal {...mockProps} />);

    fireEvent.click(screen.getByRole("button", {name: ""})); // Close button has no text
    expect(mockProps.onClose).toHaveBeenCalled();
  });

  it("shows success state after upload completes", () => {
    render(<UploadModal {...mockProps} />);

    fireEvent.click(screen.getByText("Mock LibraryUploader"));

    expect(screen.getByText("Upload Complete!")).toBeInTheDocument();
    expect(mockProps.onUploadComplete).toHaveBeenCalledWith({
      kind: "video",
      filename: "test.mp4",
    });
  });

  it("allows uploading another video after completion", () => {
    render(<UploadModal {...mockProps} />);

    fireEvent.click(screen.getByText("Mock LibraryUploader"));

    fireEvent.click(screen.getByText("Upload another file"));

    expect(screen.getByText("Mock LibraryUploader")).toBeInTheDocument();
    expect(screen.queryByText("Upload Complete!")).not.toBeInTheDocument();
  });

  it("closes the modal after completion when close button is clicked", () => {
    render(<UploadModal {...mockProps} />);

    fireEvent.click(screen.getByText("Mock LibraryUploader"));

    fireEvent.click(screen.getByText("Close"));

    expect(mockProps.onClose).toHaveBeenCalled();
  });
});
