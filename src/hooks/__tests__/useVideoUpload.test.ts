/**
 * useVideoUpload Hook Tests
 *
 * This file contains tests for the useVideoUpload hook.
 * Run these tests with: npm test useVideoUpload
 */

import {renderHook, act} from "@testing-library/react";
import {useVideoUpload, type UploadResult} from "../useVideoUpload";
import {useToast} from "../useToast";

jest.mock("../useToast", () => ({
  useToast: jest.fn(),
}));

jest.mock("@/utils/videoThumbnail", () => ({
  generateVideoThumbnail: jest.fn().mockResolvedValue(null),
}));

jest.mock("@/lib/video-display-aspect", () => ({
  probeDisplayAspectFromFile: jest.fn().mockResolvedValue(null),
}));

jest.mock("@/lib/open-saivd-file", () => ({
  saivdFileMeta: jest.fn(() => undefined),
}));

global.fetch = jest.fn();

const xhrMock: {
  open: jest.Mock;
  send: jest.Mock;
  setRequestHeader: jest.Mock;
  abort: jest.Mock;
  status: number;
  upload: {addEventListener: jest.Mock};
  addEventListener: jest.Mock;
} = {
  open: jest.fn(),
  send: jest.fn(),
  setRequestHeader: jest.fn(),
  abort: jest.fn(),
  status: 200,
  upload: {
    addEventListener: jest.fn(),
  },
  addEventListener: jest.fn(),
};

window.XMLHttpRequest = jest.fn(() => xhrMock) as unknown as typeof XMLHttpRequest;

URL.createObjectURL = jest.fn(() => "blob:mock-url");
URL.revokeObjectURL = jest.fn();

describe("useVideoUpload Hook", () => {
  const mockToast = {toast: jest.fn()};
  const mockFile = new File(["test"], "test-video.mp4", {type: "video/mp4"});
  const originalCreateElement = document.createElement.bind(document);

  beforeEach(() => {
    jest.clearAllMocks();
    xhrMock.status = 200;

    (useToast as jest.Mock).mockReturnValue(mockToast);

    jest.spyOn(document, "createElement").mockImplementation((tagName: string, options?: ElementCreationOptions) => {
      const element = originalCreateElement(tagName, options);
      if (tagName === "video") {
        Object.defineProperty(element, "duration", {configurable: true, value: 1});
        Object.defineProperty(element, "src", {
          configurable: true,
          set() {
            queueMicrotask(() => {
              (element as HTMLVideoElement).onloadedmetadata?.(new Event("loadedmetadata"));
            });
          },
          get() {
            return "blob:mock-url";
          },
        });
      }
      return element;
    });

    (global.fetch as jest.Mock).mockImplementation((url: string) => {
      if (url === "/api/videos/upload") {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              success: true,
              data: {
                uploadUrl: "https://test-bucket.wasabisys.com",
                fields: {key: "test-key"},
                key: "uploads/user-id/test-key",
              },
            }),
        });
      } else if (url === "/api/videos/confirm") {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              success: true,
              data: {
                key: "uploads/user-id/test-key",
                filename: "test-video.mp4",
                originalUrl: "https://test-bucket.wasabisys.com/uploads/user-id/test-key",
                thumbnailUrl: "/placeholder-thumbnail.jpg",
              },
            }),
        });
      }
      return Promise.reject(new Error("Unknown URL"));
    });

    xhrMock.addEventListener.mockImplementation((event: string, callback: () => void) => {
      if (event === "load") {
        setTimeout(() => {
          xhrMock.status = 200;
          callback();
        }, 10);
      }
    });

    xhrMock.upload.addEventListener.mockImplementation((event: string, callback: (ev: {lengthComputable: boolean; loaded: number; total: number}) => void) => {
      if (event === "progress") {
        setTimeout(() => {
          callback({lengthComputable: true, loaded: 50, total: 100});
        }, 5);
        setTimeout(() => {
          callback({lengthComputable: true, loaded: 100, total: 100});
        }, 10);
      }
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("should initialize with empty uploads state", () => {
    const {result} = renderHook(() => useVideoUpload());

    expect(result.current.uploads).toEqual({});
  });

  it("should upload a video successfully", async () => {
    const {result} = renderHook(() => useVideoUpload());

    let uploadResult: UploadResult | undefined;
    await act(async () => {
      uploadResult = await result.current.uploadVideo(mockFile);
    });

    expect(global.fetch).toHaveBeenCalledWith("/api/videos/upload", expect.anything());
    expect(global.fetch).toHaveBeenCalledWith("/api/videos/confirm", expect.anything());

    expect(xhrMock.open).toHaveBeenCalledWith("POST", "https://test-bucket.wasabisys.com");
    expect(xhrMock.send).toHaveBeenCalled();

    const uploadId = Object.keys(result.current.uploads)[0];
    expect(result.current.uploads[uploadId]).toBeDefined();
    expect(result.current.uploads[uploadId].progress).toBe(100);
    expect(result.current.uploads[uploadId].uploading).toBe(false);

    expect(mockToast.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Video upload successful",
        variant: "success",
      }),
    );

    expect(uploadResult).toEqual({
      key: "uploads/user-id/test-key",
      filename: "test-video.mp4",
      originalUrl: "https://test-bucket.wasabisys.com/uploads/user-id/test-key",
      thumbnailUrl: "/placeholder-thumbnail.jpg",
    });
  });

  it("should handle upload errors", async () => {
    (global.fetch as jest.Mock).mockImplementationOnce(() =>
      Promise.resolve({
        ok: false,
        status: 400,
        statusText: "Bad Request",
        json: () =>
          Promise.resolve({
            success: false,
            error: {message: "Invalid file type. Supported types: video/mp4"},
          }),
      }),
    );

    const {result} = renderHook(() => useVideoUpload());

    let error: unknown;
    await act(async () => {
      try {
        await result.current.uploadVideo(mockFile);
      } catch (err: unknown) {
        error = err;
      }
    });

    expect(error).toBeDefined();
    expect((error as unknown as Error).message).toBe("Invalid file type. Supported types: video/mp4 (400)");

    expect(mockToast.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Upload failed",
        variant: "error",
        description: "Invalid file type. Supported types: video/mp4 (400)",
      }),
    );
  });

  it("should cancel an upload", async () => {
    xhrMock.addEventListener.mockImplementation(() => {
      // Leave the Wasabi upload pending so cancel can abort it.
    });

    const {result} = renderHook(() => useVideoUpload());

    await act(async () => {
      void result.current.uploadVideo(mockFile);
      await Promise.resolve();
    });

    const uploadId = Object.keys(result.current.uploads)[0];
    expect(uploadId).toBeDefined();

    const abortSpy = jest.spyOn(AbortController.prototype, "abort");

    await act(async () => {
      result.current.cancelUpload(uploadId);
    });

    expect(abortSpy).toHaveBeenCalled();
    expect(result.current.uploads[uploadId].uploading).toBe(false);
    expect(result.current.uploads[uploadId].error).toBeDefined();

    expect(mockToast.toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Upload cancelled",
        variant: "info",
      }),
    );
  });

  it("should clear an upload from state", async () => {
    const {result} = renderHook(() => useVideoUpload());

    await act(async () => {
      await result.current.uploadVideo(mockFile);
    });

    const uploadId = Object.keys(result.current.uploads)[0];
    expect(uploadId).toBeDefined();

    await act(async () => {
      result.current.clearUpload(uploadId);
    });

    expect(result.current.uploads[uploadId]).toBeUndefined();
  });
});
