/** @jest-environment node */
/**
 * Videos API Tests
 *
 * This file contains tests for the videos API endpoints.
 * Run these tests with: npm test videos-api
 */

import {NextRequest} from "next/server";
import {GET as getVideos} from "../route";
import {GET as getVideo, DELETE as deleteVideo} from "../[id]/route";
import {POST as confirmUpload} from "../confirm/route";
import {createClient} from "@/utils/supabase/server";
import {wasabiClient} from "@/lib/wasabi";
import {presignWatermarkedPlaybackUrl} from "@/lib/video-playback-presign";
import {storedObjectBytes} from "@/lib/billing/stored-object";
import {refuseIfOverQuota} from "@/lib/billing/quota";

jest.mock("@/utils/supabase/server", () => ({
  createClient: jest.fn(),
}));

jest.mock("@/lib/video-playback-presign", () => ({
  presignWatermarkedPlaybackUrl: jest.fn(),
}));

jest.mock("@/lib/billing/stored-object", () => ({
  storedObjectBytes: jest.fn(),
  deleteStoredObject: jest.fn(),
}));

jest.mock("@/lib/billing/quota", () => ({
  refuseIfOverQuota: jest.fn(),
}));

jest.mock("@aws-sdk/client-s3", () => ({
  HeadObjectCommand: jest.fn(),
  DeleteObjectCommand: jest.fn(),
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
  count?: number | null;
};

function createQuery(getResult: () => QueryResult) {
  const query: Record<string, unknown> = {};
  const chain = () => query;
  query.select = jest.fn(chain);
  query.insert = jest.fn(chain);
  query.update = jest.fn(chain);
  query.delete = jest.fn(chain);
  query.eq = jest.fn(chain);
  query.order = jest.fn(chain);
  query.range = jest.fn(chain);
  query.limit = jest.fn(chain);
  query.single = jest.fn(() => Promise.resolve(getResult()));
  query.then = (resolve: (value: QueryResult) => unknown, reject?: (reason: unknown) => unknown) =>
    Promise.resolve(getResult()).then(resolve, reject);
  return query;
}

describe("Videos API", () => {
  const mockUser = {id: "test-user-id"};
  let queryResult: QueryResult;
  let query: ReturnType<typeof createQuery>;
  const mockGetUser = jest.fn();
  const mockFrom = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    queryResult = {data: null, error: null, count: 0};
    query = createQuery(() => queryResult);
    mockFrom.mockReturnValue(query);
    mockGetUser.mockResolvedValue({data: {user: mockUser}});
    (createClient as jest.Mock).mockResolvedValue({
      auth: {getUser: mockGetUser},
      from: mockFrom,
    });
    (presignWatermarkedPlaybackUrl as jest.Mock).mockResolvedValue("https://playback.example/video");
    (refuseIfOverQuota as jest.Mock).mockResolvedValue(null);
    (storedObjectBytes as jest.Mock).mockResolvedValue(1024 * 1024);
    (wasabiClient.send as jest.Mock).mockResolvedValue({});
  });

  describe("GET /api/videos", () => {
    it("returns videos for authenticated user", async () => {
      queryResult = {
        data: [
          {
            id: "video-1",
            user_id: "test-user-id",
            filename: "test-video.mp4",
            filesize: 1024 * 1024,
            content_type: "video/mp4",
            original_url: "uploads/test-user-id/test-key",
            upload_date: "2025-09-20T00:00:00Z",
          },
        ],
        error: null,
        count: 1,
      };

      const request = new NextRequest("https://example.com/api/videos?page=1&limit=20");
      const response = await getVideos(request);
      const body = await response.json();

      expect(mockFrom).toHaveBeenCalledWith("videos");
      expect(query.select).toHaveBeenCalledWith("*", {count: "exact"});
      expect(query.eq).toHaveBeenCalledWith("user_id", "test-user-id");

      expect(response.status).toBe(200);
      expect(body).toEqual({
        success: true,
        data: {
          videos: expect.any(Array),
          pagination: {
            page: 1,
            limit: 20,
            total: 1,
            totalPages: 1,
          },
        },
      });
    });

    it("returns 401 when user is not authenticated", async () => {
      mockGetUser.mockResolvedValueOnce({data: {user: null}});

      const request = new NextRequest("https://example.com/api/videos");
      const response = await getVideos(request);
      const body = await response.json();

      expect(response.status).toBe(401);
      expect(body).toEqual({
        success: false,
        error: {code: "unauthorized", message: "Authentication required"},
      });
    });
  });

  describe("GET /api/videos/[id]", () => {
    it("returns a specific video for authenticated user", async () => {
      queryResult = {
        data: {
          id: "video-1",
          user_id: "test-user-id",
          filename: "test-video.mp4",
          filesize: 1024 * 1024,
          content_type: "video/mp4",
          original_url: "uploads/test-user-id/test-key",
          upload_date: "2025-09-20T00:00:00Z",
        },
        error: null,
      };

      const request = new NextRequest("https://example.com/api/videos/video-1");
      const response = await getVideo(request, {params: Promise.resolve({id: "video-1"})});
      const body = await response.json();

      expect(mockFrom).toHaveBeenCalledWith("videos");
      expect(query.select).toHaveBeenCalledWith("*");
      expect(query.eq).toHaveBeenCalledWith("id", "video-1");
      expect(query.eq).toHaveBeenCalledWith("user_id", "test-user-id");

      expect(response.status).toBe(200);
      expect(body).toEqual({
        success: true,
        data: expect.objectContaining({
          id: "video-1",
          filename: "test-video.mp4",
        }),
      });
    });

    it("returns 404 when video is not found", async () => {
      queryResult = {
        data: null,
        error: {message: "Not found"},
      };

      const request = new NextRequest("https://example.com/api/videos/non-existent-video");
      const response = await getVideo(request, {params: Promise.resolve({id: "non-existent-video"})});
      const body = await response.json();

      expect(response.status).toBe(404);
      expect(body).toEqual({
        success: false,
        error: {code: "not_found", message: "Video not found"},
      });
    });
  });

  describe("DELETE /api/videos/[id]", () => {
    it("deletes a video and its file", async () => {
      queryResult = {
        data: {
          id: "video-1",
          user_id: "test-user-id",
          filename: "test-video.mp4",
          filesize: 1024 * 1024,
          content_type: "video/mp4",
          original_url: "uploads/test-user-id/test-key",
          upload_date: "2025-09-20T00:00:00Z",
        },
        error: null,
      };

      const request = new NextRequest("https://example.com/api/videos/video-1", {method: "DELETE"});
      const response = await deleteVideo(request, {params: Promise.resolve({id: "video-1"})});
      const body = await response.json();

      expect(mockFrom).toHaveBeenCalledWith("videos");
      expect(query.delete).toHaveBeenCalled();
      expect(query.eq).toHaveBeenCalledWith("id", "video-1");
      expect(wasabiClient.send).toHaveBeenCalled();

      expect(response.status).toBe(200);
      expect(body).toEqual({
        success: true,
        data: {
          message: "Video deleted successfully",
          id: "video-1",
        },
      });
    });

    it("returns 404 when video is not found", async () => {
      queryResult = {
        data: null,
        error: {message: "Not found"},
      };

      const request = new NextRequest("https://example.com/api/videos/non-existent-video", {method: "DELETE"});
      const response = await deleteVideo(request, {params: Promise.resolve({id: "non-existent-video"})});
      const body = await response.json();

      expect(response.status).toBe(404);
      expect(body).toEqual({
        success: false,
        error: {code: "not_found", message: "Video not found"},
      });
    });
  });

  describe("POST /api/videos/confirm", () => {
    it("stores video metadata in the database", async () => {
      queryResult = {
        data: {
          id: "video-1",
          user_id: "test-user-id",
          filename: "test-video.mp4",
          filesize: 1024 * 1024,
          content_type: "video/mp4",
          original_url: "test-key",
          original_thumbnail_url: null,
          upload_date: "2025-09-20T00:00:00Z",
        },
        error: null,
      };
      // Duplicate lookup awaits the query; insert uses single().
      query.limit = jest.fn(() => Promise.resolve({data: [], error: null}));

      const request = new NextRequest("https://example.com/api/videos/confirm", {
        method: "POST",
        body: JSON.stringify({
          key: "test-key",
          filename: "test-video.mp4",
          filesize: 1024 * 1024,
          contentType: "video/mp4",
        }),
      });

      const response = await confirmUpload(request);
      const body = await response.json();

      expect(storedObjectBytes).toHaveBeenCalledWith("test-key");
      expect(mockFrom).toHaveBeenCalledWith("videos");
      expect(query.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: "test-user-id",
          filename: "test-video.mp4",
          filesize: 1024 * 1024,
          content_type: "video/mp4",
        }),
      );

      expect(response.status).toBe(200);
      expect(body).toEqual({
        success: true,
        data: expect.objectContaining({
          id: "video-1",
          filename: "test-video.mp4",
        }),
      });
    });

    it("returns 404 when file is not found in Wasabi", async () => {
      (storedObjectBytes as jest.Mock).mockResolvedValueOnce(null);

      const request = new NextRequest("https://example.com/api/videos/confirm", {
        method: "POST",
        body: JSON.stringify({
          key: "non-existent-key",
          filename: "test-video.mp4",
          filesize: 1024 * 1024,
          contentType: "video/mp4",
        }),
      });

      const response = await confirmUpload(request);
      const body = await response.json();

      expect(response.status).toBe(404);
      expect(body).toEqual({
        success: false,
        error: {code: "not_found", message: "Uploaded file not found or inaccessible"},
      });
    });

    it("returns 400 when required fields are missing", async () => {
      const request = new NextRequest("https://example.com/api/videos/confirm", {
        method: "POST",
        body: JSON.stringify({
          key: "test-key",
        }),
      });

      const response = await confirmUpload(request);
      const body = await response.json();

      expect(response.status).toBe(400);
      expect(body).toEqual({
        success: false,
        error: {code: "validation_error", message: "Missing required fields"},
      });
    });
  });
});
