/**
 * Utility functions for generating video thumbnails in the browser
 */

import {watermarkedPlaybackScaleX} from "@/lib/video-display-aspect";

export interface ThumbnailOptions {
  width?: number; // Maximum width (default: 240)
  height?: number; // Maximum height (default: 135)
  quality?: number; // JPEG quality 0-1 (default: 0.8)
  seekTime?: number; // Time in seconds or percentage < 1 (default: 0.1)
  /** When set, bake SAR/display aspect into the JPEG (same correction as playback). */
  sourceDisplayAspect?: number | null;
}

/**
 * Fit a canvas inside maxWidth/maxHeight while preserving aspectRatio (width/height).
 */
export function fitThumbnailCanvasSize(
  aspectRatio: number,
  maxWidth: number,
  maxHeight: number,
): {width: number; height: number} {
  if (!(aspectRatio > 0) || !(maxWidth > 0) || !(maxHeight > 0)) {
    return {width: Math.max(1, Math.round(maxWidth) || 1), height: Math.max(1, Math.round(maxHeight) || 1)};
  }

  const isPortrait = aspectRatio < 1;
  let canvasWidth: number;
  let canvasHeight: number;

  if (isPortrait) {
    canvasHeight = maxHeight;
    canvasWidth = maxHeight * aspectRatio;
    if (canvasWidth > maxWidth) {
      canvasWidth = maxWidth;
      canvasHeight = maxWidth / aspectRatio;
    }
  } else {
    canvasWidth = maxWidth;
    canvasHeight = maxWidth / aspectRatio;
    if (canvasHeight > maxHeight) {
      canvasHeight = maxHeight;
      canvasWidth = maxHeight * aspectRatio;
    }
  }

  return {
    width: Math.round(Math.max(1, canvasWidth)),
    height: Math.round(Math.max(1, canvasHeight)),
  };
}

/**
 * Effective thumbnail aspect: coded pixels, optionally corrected via playback scaleX.
 * Respects the same ~2% drift threshold as the player.
 */
export function thumbnailAspectRatio(
  codedWidth: number,
  codedHeight: number,
  sourceDisplayAspect?: number | null,
): number {
  if (codedWidth <= 0 || codedHeight <= 0) return 1;
  const codedAspect = codedWidth / codedHeight;
  if (
    typeof sourceDisplayAspect === "number" &&
    Number.isFinite(sourceDisplayAspect) &&
    sourceDisplayAspect > 0
  ) {
    const scaleX = watermarkedPlaybackScaleX(codedWidth, codedHeight, sourceDisplayAspect);
    return codedAspect * scaleX;
  }
  return codedAspect;
}

/**
 * Generates a thumbnail from a video file using browser APIs
 * Preserves aspect ratio for both portrait and landscape videos
 * @param videoFile The video file to generate thumbnail from
 * @param options Thumbnail generation options
 * @returns Promise that resolves to base64 data URL of the thumbnail
 */
export function generateVideoThumbnail(
  videoFile: File,
  options: ThumbnailOptions = {},
): Promise<string> {
  const {
    width: maxWidth = 240,
    height: maxHeight = 135,
    quality = 0.8,
    seekTime = 0.1,
    sourceDisplayAspect = null,
  } = options;

  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      reject(new Error("Could not get canvas context"));
      return;
    }

    // Configure video element
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;

    let hasCaptured = false;
    let objectUrl: string | null = null;

    // Error handling
    video.onerror = () => {
      const error = video.error;
      const errorMsg = error
        ? `Failed to load video file: ${error.message || `Error code ${error.code}`}`
        : "Failed to load video file";
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      reject(new Error(errorMsg));
    };

    // Metadata loaded - seek to target time
    video.onloadedmetadata = () => {
      try {
        let targetTime = seekTime < 1 ? video.duration * seekTime : Math.min(seekTime, video.duration);

        // Ensure minimum seek time of 0.5 seconds for keyframe compatibility
        // MOV files and some MP4 files may not have keyframes at the very start
        targetTime = Math.max(0.5, Math.min(targetTime, video.duration - 0.1));
        video.currentTime = targetTime;
      } catch {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        reject(new Error("Failed to seek video"));
      }
    };

    // Frame capture function
    const captureFrame = () => {
      if (hasCaptured) return;
      hasCaptured = true;

      try {
        // Validate dimensions
        if (video.videoWidth <= 0 || video.videoHeight <= 0) {
          if (objectUrl) URL.revokeObjectURL(objectUrl);
          reject(new Error("Video dimensions are invalid"));
          return;
        }

        const aspectRatio = thumbnailAspectRatio(
          video.videoWidth,
          video.videoHeight,
          sourceDisplayAspect,
        );
        const {width: canvasWidth, height: canvasHeight} = fitThumbnailCanvasSize(
          aspectRatio,
          maxWidth,
          maxHeight,
        );

        canvas.width = canvasWidth;
        canvas.height = canvasHeight;

        // Capture frame — fill canvas so coded pixels are stretched to display AR when needed
        requestAnimationFrame(() => {
          try {
            ctx.drawImage(
              video,
              0,
              0,
              video.videoWidth,
              video.videoHeight,
              0,
              0,
              canvasWidth,
              canvasHeight,
            );

            const thumbnailDataUrl = canvas.toDataURL("image/jpeg", quality);

            if (objectUrl) URL.revokeObjectURL(objectUrl);

            resolve(thumbnailDataUrl);
          } catch (err) {
            if (objectUrl) URL.revokeObjectURL(objectUrl);
            reject(
              new Error(
                "Failed to generate thumbnail: " + (err instanceof Error ? err.message : "Unknown error"),
              ),
            );
          }
        });
      } catch {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        reject(new Error("Failed to capture frame"));
      }
    };

    // Wait for frame to decode after seeking
    video.onseeked = () => {
      // Add a small delay to ensure the frame is fully decoded
      // 100ms should be enough for most codecs, including MOV files
      setTimeout(captureFrame, 100);
    };

    // Load video
    try {
      objectUrl = URL.createObjectURL(videoFile);
      video.src = objectUrl;
      video.load();
    } catch {
      reject(new Error("Failed to create video object URL"));
    }
  });
}

/**
 * Generates multiple thumbnails at different time points
 * @param videoFile The video file to generate thumbnails from
 * @param timePoints Array of time points (in seconds or percentages if < 1)
 * @param options Thumbnail generation options
 * @returns Promise that resolves to array of base64 data URLs
 */
export async function generateMultipleThumbnails(
  videoFile: File,
  timePoints: number[] = [0.1, 0.5, 0.9],
  options: Omit<ThumbnailOptions, "seekTime"> = {},
): Promise<string[]> {
  const thumbnails: string[] = [];

  for (const timePoint of timePoints) {
    try {
      const thumbnail = await generateVideoThumbnail(videoFile, {
        ...options,
        seekTime: timePoint,
      });
      thumbnails.push(thumbnail);
    } catch (err) {
      console.warn(`Failed to generate thumbnail at time ${timePoint}:`, err);
      // Continue with other thumbnails even if one fails
    }
  }

  return thumbnails;
}

/**
 * Gets basic video metadata without generating thumbnails
 * @param videoFile The video file to analyze
 * @returns Promise with video metadata
 */
export function getVideoMetadata(videoFile: File): Promise<{
  duration: number;
  width: number;
  height: number;
  aspectRatio: number;
}> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");

    video.onerror = () => {
      reject(new Error("Failed to load video file"));
    };

    video.onloadedmetadata = () => {
      try {
        const metadata = {
          duration: video.duration,
          width: video.videoWidth,
          height: video.videoHeight,
          aspectRatio: video.videoWidth / video.videoHeight,
        };

        URL.revokeObjectURL(video.src);
        resolve(metadata);
      } catch {
        reject(new Error("Failed to read video metadata"));
      }
    };

    try {
      video.src = URL.createObjectURL(videoFile);
      video.load();
    } catch {
      reject(new Error("Failed to create video object URL"));
    }
  });
}
