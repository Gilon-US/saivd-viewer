/**
 * VideoUploader Component Tests
 *
 * This file contains tests for the VideoUploader component.
 * Run these tests with: npm test VideoUploader
 */

import React from "react";
import {render, screen, waitFor} from "@testing-library/react";
import {VideoUploader} from "../VideoUploader";
import FileUploader from "@/components/FileUploader";
import {openSaivdFile} from "@/lib/open-saivd-file";

jest.mock("@/lib/open-saivd-file", () => ({
  isSaivdFile: (file: File) => file.name.toLowerCase().endsWith(".saivd"),
  isImageFile: (file: File) => file.type.startsWith("image/"),
  openSaivdFile: jest.fn(),
}));

jest.mock("@/hooks/useVideoUpload", () => ({
  useVideoUpload: () => ({
    uploadVideo: jest.fn(),
    cancelUpload: jest.fn(),
    uploads: {},
  }),
}));

jest.mock("@/components/FileUploader", () => ({
  __esModule: true,
  default: jest.fn(),
}));

const mockCreateObjectURL = jest.fn();
const mockRevokeObjectURL = jest.fn();

Object.defineProperty(window.URL, "createObjectURL", {
  writable: true,
  value: mockCreateObjectURL,
});

Object.defineProperty(window.URL, "revokeObjectURL", {
  writable: true,
  value: mockRevokeObjectURL,
});

describe("VideoUploader Component", () => {
  const mockOnUploadComplete = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();

    (FileUploader as unknown as jest.Mock).mockImplementation(
      ({onFilesSelected}: {onFilesSelected: (files: File[]) => void}) => (
        <div data-testid="file-uploader">
          <button
            data-testid="mock-select-file"
            onClick={() => {
              const mockFile = new File(["file content"], "test-video.saivd", {type: "application/octet-stream"});
              onFilesSelected([mockFile]);
            }}
          >
            Select File
          </button>
        </div>
      ),
    );

    mockCreateObjectURL.mockReturnValue("blob:mock-url");
    (openSaivdFile as jest.Mock).mockResolvedValue(new File(["video"], "test-video.mp4", {type: "video/mp4"}));
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({success: true, data: {videos: []}}),
    });
  });

  it("renders the FileUploader component", () => {
    render(<VideoUploader onUploadComplete={mockOnUploadComplete} />);

    expect(screen.getByTestId("file-uploader")).toBeInTheDocument();
  });

  it("passes the correct props to FileUploader", () => {
    render(<VideoUploader onUploadComplete={mockOnUploadComplete} maxSize={1000} />);

    expect(FileUploader).toHaveBeenCalledWith(
      expect.objectContaining({
        accept: {
          "application/octet-stream": [".saivd"],
        },
        maxSize: 1000,
        invalidTypeMessage: "Please upload a .saivd file.",
      }),
      undefined,
    );
  });

  it("creates a video preview when a file is selected", async () => {
    render(<VideoUploader onUploadComplete={mockOnUploadComplete} />);

    screen.getByTestId("mock-select-file").click();

    await waitFor(() => {
      expect(openSaivdFile).toHaveBeenCalled();
      expect(mockCreateObjectURL).toHaveBeenCalled();
      expect(screen.getByText("Video Preview")).toBeInTheDocument();
    });
  });

  it("cleans up object URLs when unmounting", async () => {
    const {unmount} = render(<VideoUploader onUploadComplete={mockOnUploadComplete} />);

    screen.getByTestId("mock-select-file").click();

    await waitFor(() => {
      expect(mockCreateObjectURL).toHaveBeenCalled();
    });

    unmount();

    expect(mockRevokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
  });

  it("cleans up previous object URL when selecting a new file", async () => {
    render(<VideoUploader onUploadComplete={mockOnUploadComplete} />);

    screen.getByTestId("mock-select-file").click();

    await waitFor(() => {
      expect(mockCreateObjectURL).toHaveBeenCalledTimes(1);
    });

    mockCreateObjectURL.mockReturnValue("blob:mock-url-2");
    (openSaivdFile as jest.Mock).mockResolvedValueOnce(new File(["video-2"], "second-video.mp4", {type: "video/mp4"}));
    screen.getByTestId("mock-select-file").click();

    await waitFor(() => {
      expect(mockCreateObjectURL).toHaveBeenCalledTimes(2);
      expect(mockRevokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
    });
  });

  it("handles empty file selection", async () => {
    (FileUploader as unknown as jest.Mock).mockImplementation(
      ({onFilesSelected}: {onFilesSelected: (files: File[]) => void}) => (
        <div data-testid="file-uploader">
          <button data-testid="mock-select-empty" onClick={() => onFilesSelected([])}>
            Select Empty
          </button>
        </div>
      ),
    );

    render(<VideoUploader onUploadComplete={mockOnUploadComplete} />);

    screen.getByTestId("mock-select-empty").click();

    await waitFor(() => {
      expect(mockCreateObjectURL).not.toHaveBeenCalled();
      expect(screen.queryByText("Video Preview")).not.toBeInTheDocument();
    });
  });
});
