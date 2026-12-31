/** @jest-environment node */
/**
 * Upload API Tests
 *
 * This file contains tests for the pre-signed URL generation API endpoint.
 * Run these tests with: npm test upload-api
 */

import {NextRequest} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {createPresignedPost} from "@aws-sdk/s3-presigned-post";
import {wasabiClient, WASABI_BUCKET} from "@/lib/wasabi";
import {getAllowedVideoTypes, getMaxVideoSizeBytes} from "@/lib/app-settings";
import {refuseIfOverQuota} from "@/lib/billing/quota";
import {POST} from "../route";

jest.mock("@/utils/supabase/server", () => ({
  createClient: jest.fn(),
}));

jest.mock("@aws-sdk/s3-presigned-post", () => ({
  createPresignedPost: jest.fn(),
}));

jest.mock("@/lib/wasabi", () => ({
  wasabiClient: {},
  WASABI_BUCKET: "test-bucket",
  MAX_FILE_SIZE: 5000 * 1024 * 1024,
  ALLOWED_VIDEO_TYPES: ["video/mp4", "video/quicktime", "video/x-msvideo", "video/webm"],
  URL_EXPIRATION_SECONDS: 3600,
}));

jest.mock("@/lib/app-settings", () => ({
  getAllowedVideoTypes: jest.fn(),
  getMaxVideoSizeBytes: jest.fn(),
}));

jest.mock("@/lib/billing/quota", () => ({
  refuseIfOverQuota: jest.fn(),
}));

jest.mock("uuid", () => ({
  v4: jest.fn(() => "mocked-uuid"),
}));

describe("Upload API Endpoint", () => {
  const mockUser = {id: "test-user-id"};
  const mockGetUser = jest.fn();
  const mockRefreshSession = jest.fn();

  const mockPresignedPost = {
    url: "https://test-bucket.wasabisys.com",
    fields: {
      key: "uploads/test-user-id/123456-mocked-uuid.mp4",
      "Content-Type": "video/mp4",
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();

    mockGetUser.mockResolvedValue({data: {user: mockUser}});
    mockRefreshSession.mockResolvedValue({data: {session: null, user: null}});
    (createClient as jest.Mock).mockResolvedValue({
      auth: {
        getUser: mockGetUser,
        refreshSession: mockRefreshSession,
      },
    });

    (createPresignedPost as jest.Mock).mockResolvedValue(mockPresignedPost);
    (getAllowedVideoTypes as jest.Mock).mockResolvedValue([
      "video/mp4",
      "video/quicktime",
      "video/x-msvideo",
      "video/webm",
    ]);
    (getMaxVideoSizeBytes as jest.Mock).mockResolvedValue(5000 * 1024 * 1024);
    (refuseIfOverQuota as jest.Mock).mockResolvedValue(null);
    jest.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns a pre-signed URL for valid input", async () => {
    const request = new NextRequest("https://example.com/api/videos/upload", {
      method: "POST",
      body: JSON.stringify({
        filename: "test-video.mp4",
        contentType: "video/mp4",
        filesize: 1024 * 1024,
      }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(mockGetUser).toHaveBeenCalled();
    expect(createPresignedPost).toHaveBeenCalledWith(
      wasabiClient,
      expect.objectContaining({
        Bucket: WASABI_BUCKET,
        Key: expect.stringContaining("uploads/test-user-id/"),
        Fields: expect.objectContaining({
          "Content-Type": "video/mp4",
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(body).toEqual({
      success: true,
      data: {
        uploadUrl: mockPresignedPost.url,
        fields: mockPresignedPost.fields,
        key: expect.stringContaining("uploads/test-user-id/"),
      },
    });
  });

  it("returns 401 when user is not authenticated", async () => {
    mockGetUser.mockResolvedValueOnce({data: {user: null}});

    const request = new NextRequest("https://example.com/api/videos/upload", {
      method: "POST",
      body: JSON.stringify({}),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body).toEqual({
      success: false,
      error: {code: "unauthorized", message: "Authentication required"},
    });
  });

  it("validates required fields", async () => {
    const request = new NextRequest("https://example.com/api/videos/upload", {
      method: "POST",
      body: JSON.stringify({
        filename: "test-video.mp4",
      }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({
      success: false,
      error: {code: "validation_error", message: "Missing required fields"},
    });
  });

  it("validates file type", async () => {
    const request = new NextRequest("https://example.com/api/videos/upload", {
      method: "POST",
      body: JSON.stringify({
        filename: "test-document.pdf",
        contentType: "application/pdf",
        filesize: 1024 * 1024,
      }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("validation_error");
    expect(body.error.message).toEqual(expect.stringContaining("Invalid file type"));
  });

  it("validates file size", async () => {
    const request = new NextRequest("https://example.com/api/videos/upload", {
      method: "POST",
      body: JSON.stringify({
        filename: "large-video.mp4",
        contentType: "video/mp4",
        filesize: 6000 * 1024 * 1024,
      }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("validation_error");
    expect(body.error.message).toEqual(expect.stringContaining("File too large"));
  });

  it("handles errors during URL generation", async () => {
    (createPresignedPost as jest.Mock).mockRejectedValueOnce(new Error("S3 error"));
    jest.spyOn(console, "error").mockImplementation(() => {});

    const request = new NextRequest("https://example.com/api/videos/upload", {
      method: "POST",
      body: JSON.stringify({
        filename: "test-video.mp4",
        contentType: "video/mp4",
        filesize: 1024 * 1024,
      }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({
      success: false,
      error: {code: "server_error", message: "Failed to create upload URL"},
    });
    expect(console.error).toHaveBeenCalled();
  });
});
