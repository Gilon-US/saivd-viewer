/** @jest-environment node */
/**
 * Confirm API Tests
 *
 * This file contains tests for the video upload confirmation API endpoint.
 * Run these tests with: npm test confirm-api
 */

import {NextRequest} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {storedObjectBytes} from "@/lib/billing/stored-object";
import {refuseIfOverQuota} from "@/lib/billing/quota";
import {POST} from "../route";

jest.mock("@/utils/supabase/server", () => ({
  createClient: jest.fn(),
}));

jest.mock("@/lib/billing/stored-object", () => ({
  storedObjectBytes: jest.fn(),
  deleteStoredObject: jest.fn(),
}));

jest.mock("@/lib/billing/quota", () => ({
  refuseIfOverQuota: jest.fn(),
}));

jest.mock("@/lib/wasabi", () => ({
  wasabiClient: {
    send: jest.fn(),
  },
  WASABI_BUCKET: "test-bucket",
}));

type QueryResult = {
  data: unknown;
  error: unknown;
};

function createQuery(getResult: () => QueryResult) {
  const query: Record<string, unknown> = {};
  const chain = () => query;
  query.select = jest.fn(chain);
  query.insert = jest.fn(chain);
  query.eq = jest.fn(chain);
  query.limit = jest.fn(() => Promise.resolve({data: [], error: null}));
  query.single = jest.fn(() => Promise.resolve(getResult()));
  query.then = (resolve: (value: QueryResult) => unknown, reject?: (reason: unknown) => unknown) =>
    Promise.resolve(getResult()).then(resolve, reject);
  return query;
}

describe("Upload Confirmation API", () => {
  const mockUser = {id: "test-user-id"};
  const mockGetUser = jest.fn();
  let queryResult: QueryResult;
  let query: ReturnType<typeof createQuery>;
  const mockFrom = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    queryResult = {
      data: {
        id: "video-1",
        filename: "test-video.mp4",
        original_url: "uploads/test-user-id/test-video.mp4",
        original_thumbnail_url: null,
        upload_date: "2025-09-20T00:00:00Z",
      },
      error: null,
    };
    query = createQuery(() => queryResult);
    mockFrom.mockReturnValue(query);
    mockGetUser.mockResolvedValue({data: {user: mockUser}});
    (createClient as jest.Mock).mockResolvedValue({
      auth: {getUser: mockGetUser},
      from: mockFrom,
    });
    (storedObjectBytes as jest.Mock).mockResolvedValue(1024 * 1024);
    (refuseIfOverQuota as jest.Mock).mockResolvedValue(null);
    jest.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("confirms a successful upload", async () => {
    const request = new NextRequest("https://example.com/api/videos/confirm", {
      method: "POST",
      body: JSON.stringify({
        key: "uploads/test-user-id/test-video.mp4",
        filename: "test-video.mp4",
        filesize: 1024 * 1024,
        contentType: "video/mp4",
      }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(mockGetUser).toHaveBeenCalled();
    expect(storedObjectBytes).toHaveBeenCalledWith("uploads/test-user-id/test-video.mp4");
    expect(query.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "test-user-id",
        filename: "test-video.mp4",
        original_url: "uploads/test-user-id/test-video.mp4",
      }),
    );

    expect(response.status).toBe(200);
    expect(body).toEqual({
      success: true,
      data: expect.objectContaining({
        key: "uploads/test-user-id/test-video.mp4",
        filename: "test-video.mp4",
        originalUrl: "uploads/test-user-id/test-video.mp4",
        thumbnailUrl: null,
      }),
    });
  });

  it("returns 401 when user is not authenticated", async () => {
    mockGetUser.mockResolvedValueOnce({data: {user: null}});

    const request = new NextRequest("https://example.com/api/videos/confirm", {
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
    const request = new NextRequest("https://example.com/api/videos/confirm", {
      method: "POST",
      body: JSON.stringify({
        key: "uploads/test-user-id/test-video.mp4",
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

  it("handles file not found in Wasabi", async () => {
    (storedObjectBytes as jest.Mock).mockResolvedValueOnce(null);

    const request = new NextRequest("https://example.com/api/videos/confirm", {
      method: "POST",
      body: JSON.stringify({
        key: "uploads/test-user-id/test-video.mp4",
        filename: "test-video.mp4",
        filesize: 1024 * 1024,
        contentType: "video/mp4",
      }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body).toEqual({
      success: false,
      error: {code: "not_found", message: "Uploaded file not found or inaccessible"},
    });
  });

  it("handles server errors", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    mockGetUser.mockRejectedValueOnce(new Error("Server error"));

    const request = new NextRequest("https://example.com/api/videos/confirm", {
      method: "POST",
      body: JSON.stringify({
        key: "uploads/test-user-id/test-video.mp4",
        filename: "test-video.mp4",
        filesize: 1024 * 1024,
        contentType: "video/mp4",
      }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({
      success: false,
      error: {code: "server_error", message: "Failed to confirm upload"},
    });
    expect(console.error).toHaveBeenCalled();
  });
});
