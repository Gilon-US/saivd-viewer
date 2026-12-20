/**
 * Shared server-side helper to resolve a video ID into a presigned Wasabi
 * playback URL. Used by:
 *   - /api/public/videos/[id]/play route handler (returns JSON to clients)
 *   - /v/[id] server component (prefetches URL during page render)
 *   - /embed/[id] server component (prefetches URL during page render)
 *
 * Returns a structured result rather than throwing, so callers can map the
 * outcome to either an HTTP response (API route) or a page render branch
 * (server components) without try/catch boilerplate.
 *
 * SECURITY NOTE: this function uses the Supabase service role key and bypasses
 * RLS. Only call it from trusted server contexts. Never expose any extra video
 * fields beyond what /api/public/.../play already exposed (which is just the
 * presigned URL); callers must not surface storage keys, ownership info, etc.
 */
import {createAdminClient} from "@/utils/supabase/admin";
import {generatePresignedVideoUrl, extractKeyFromUrl} from "@/lib/wasabi-urls";
import {getCreatorApiOrigin} from "@/lib/creator-api-origin";
import {LICENSE_REQUIRED, workHasLicense} from "@/lib/drm/has-license";

export type PlaybackVariant = "original" | "watermarked";

export type PlaybackResult =
  | {ok: true; playbackUrl: string}
  | {ok: false; status: number; code: string; message: string};

async function fetchCreatorPublicPlayback(
  videoId: string,
  variant: PlaybackVariant,
): Promise<PlaybackResult | null> {
  const origin = getCreatorApiOrigin();
  try {
    const res = await fetch(
      `${origin}/api/public/videos/${encodeURIComponent(videoId)}/play?variant=${encodeURIComponent(variant)}`,
      {cache: "no-store"},
    );
    if (!res.ok) {
      return null;
    }
    const body = (await res.json().catch(() => null)) as {
      success?: boolean;
      data?: {playbackUrl?: string};
    } | null;
    if (!body?.success || !body.data?.playbackUrl) {
      return null;
    }
    return {ok: true, playbackUrl: body.data.playbackUrl};
  } catch (err) {
    console.error("[playback-url] creator fallback failed:", err);
    return null;
  }
}

export async function getPublicPlaybackData(
  videoId: string | undefined | null,
  variant: PlaybackVariant = "watermarked"
): Promise<PlaybackResult> {
  if (!videoId) {
    return {ok: false, status: 400, code: "validation_error", message: "Missing video id"};
  }

  if (variant !== "original" && variant !== "watermarked") {
    return {
      ok: false,
      status: 400,
      code: "invalid_variant",
      message: 'Variant must be "original" or "watermarked"',
    };
  }

  let video: {id: string; original_url: string | null; processed_url: string | null} | null;
  try {
    const supabase = createAdminClient();
    const {data, error} = await supabase
      .from("videos")
      .select("id, original_url, processed_url")
      .eq("id", videoId)
      .maybeSingle();

    if (error) {
      console.error("[playback-url] Supabase error fetching public video:", error);
      return {ok: false, status: 500, code: "server_error", message: "Failed to load video"};
    }
    video = data;
  } catch (err) {
    console.error("[playback-url] Unexpected Supabase failure:", err);
    return {ok: false, status: 500, code: "server_error", message: "Failed to load video"};
  }

  if (video && (await workHasLicense("video", video.id))) {
    return {ok: false, status: 403, code: "license_required", message: LICENSE_REQUIRED};
  }

  if (!video) {
    const fromCreator = await fetchCreatorPublicPlayback(videoId, variant);
    if (fromCreator) {
      return fromCreator;
    }
    return {ok: false, status: 404, code: "not_found", message: "Video not found"};
  }

  // Resolve the storage key based on variant.
  let key: string | null = null;
  if (variant === "watermarked") {
    const watermarkedUrl = video.processed_url || video.original_url;
    if (!watermarkedUrl) {
      return {
        ok: false,
        status: 400,
        code: "watermarked_not_available",
        message: "Watermarked version not available for this video",
      };
    }
    key = watermarkedUrl.startsWith("http") ? extractKeyFromUrl(watermarkedUrl) : watermarkedUrl;
  } else {
    const originalUrl = video.original_url;
    if (!originalUrl) {
      return {
        ok: false,
        status: 500,
        code: "invalid_data",
        message: "Missing or invalid video storage key",
      };
    }
    key = originalUrl.startsWith("http") ? extractKeyFromUrl(originalUrl) : originalUrl;
  }

  if (!key) {
    return {
      ok: false,
      status: 500,
      code: "invalid_data",
      message: "Missing or invalid video storage key",
    };
  }

  try {
    const playbackUrl = await generatePresignedVideoUrl(key);
    return {ok: true, playbackUrl};
  } catch (err) {
    console.error("[playback-url] Wasabi presign failed:", err);
    return {
      ok: false,
      status: 500,
      code: "server_error",
      message: "Failed to generate playback URL",
    };
  }
}
