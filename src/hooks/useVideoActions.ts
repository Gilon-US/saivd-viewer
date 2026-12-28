"use client";

import {useCallback, useState} from "react";
import type {Video} from "@/components/video/VideoGrid";
import {useToast} from "@/hooks/useToast";
import {videoPlayProxyUrl} from "@/lib/video-playback-url";
import {isPrewarmEnabled} from "@/lib/video-perf-flags";
import {prewarmWasmVerificationSession} from "@/lib/wasm-watermark-verification-client";
import {probeDisplayAspectFromUrl} from "@/lib/video-display-aspect";
import {workIsLicensed} from "@/hooks/useLicenses";
import {displayFileName} from "@/lib/display-file-name";

/**
 * Everything a video library does besides rendering: play, hover prewarm, share link, embed code, delete.
 * Shared by the viewer UI (/dashboard) and the artist UI (/artists).
 */
export function useVideoActions({onRefresh}: {onRefresh: () => void}) {
  const {toast} = useToast();
  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    video: Video | null;
    isDeleting: boolean;
  }>({
    isOpen: false,
    video: null,
    isDeleting: false,
  });

  const [videoPlayer, setVideoPlayer] = useState<{
    isOpen: boolean;
    videoUrl: string | null;
    videoId: string | null;
    enableFrameAnalysis: boolean;
    verificationStatus: "verifying" | "verified" | "failed" | null;
    verifiedUserId: string | null;
    displayAspectRatio: number | null;
  }>({
    isOpen: false,
    videoUrl: null,
    videoId: null,
    enableFrameAnalysis: false,
    verificationStatus: null,
    verifiedUserId: null,
    displayAspectRatio: null,
  });

  const handleVerificationComplete = useCallback((status: "verified" | "failed", userId: string | null) => {
    setVideoPlayer((prev) => ({
      ...prev,
      verificationStatus: status,
      verifiedUserId: userId,
    }));
  }, []);

  const resolveDisplayAspectRatio = async (
    video: Video,
    playPayload?: {sourceDisplayAspect?: number | null; playbackUrl?: string},
  ): Promise<number | null> => {
    const fromPlay =
      typeof playPayload?.sourceDisplayAspect === "number" && playPayload.sourceDisplayAspect > 0
        ? playPayload.sourceDisplayAspect
        : null;
    if (fromPlay) return fromPlay;

    if (video.source_display_aspect && video.source_display_aspect > 0) {
      return video.source_display_aspect;
    }

    const probeUrl = playPayload?.playbackUrl?.trim() || video.playback_url?.trim();
    if (!probeUrl) return null;
    try {
      return await probeDisplayAspectFromUrl(probeUrl);
    } catch (error) {
      console.warn("[VideoGrid] Failed to probe display aspect", {videoId: video.id, error});
      return null;
    }
  };

  const handleVideoClick = async (video: Video) => {
    const fallbackUrl = video.playback_url?.trim() || videoPlayProxyUrl(video.id);
    let playbackUrl = fallbackUrl;
    let playPayload: {sourceDisplayAspect?: number | null; playbackUrl?: string} | undefined;

    try {
      const response = await fetch(`/api/videos/${video.id}/play?variant=original`);
      const data = await response.json();
      if (response.ok && data.success && data.data?.playbackUrl) {
        playbackUrl = data.data.playbackUrl;
        playPayload = data.data;
      }
    } catch (error) {
      console.warn("[VideoGrid] play URL fetch failed; using list/proxy URL", {videoId: video.id, error});
    }

    const displayAspectRatio = await resolveDisplayAspectRatio(video, playPayload ?? {playbackUrl});

    setVideoPlayer({
      isOpen: true,
      videoUrl: playbackUrl,
      videoId: video.id,
      enableFrameAnalysis: true,
      verificationStatus: "verifying",
      verifiedUserId: null,
      displayAspectRatio,
    });
  };

  const handleVideoHover = useCallback((video: Video) => {
    if (!isPrewarmEnabled()) return;
    const url = video.playback_url?.trim();
    if (!url) return;
    void prewarmWasmVerificationSession(url);
  }, []);

  const handleClosePlayer = () => {
    setVideoPlayer({
      isOpen: false,
      videoUrl: null,
      videoId: null,
      enableFrameAnalysis: false,
      verificationStatus: null,
      verifiedUserId: null,
      displayAspectRatio: null,
    });
  };

  const handleCopyLink = useCallback(
    async (video: Video) => {
      if (await workIsLicensed("video", video.id)) {
        toast({title: "Shared by license", description: "This work is shared by license.", variant: "success"});
        return;
      }
      const origin =
        typeof window !== "undefined" && window.location?.origin ? window.location.origin : "";
      const copyUrl = `${origin}/v/${video.id}`;

      try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(copyUrl);
        } else {
          // Fallback for older browsers / non-secure contexts (HTTP).
          const textarea = document.createElement("textarea");
          textarea.value = copyUrl;
          textarea.setAttribute("readonly", "");
          textarea.style.position = "absolute";
          textarea.style.left = "-9999px";
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand("copy");
          document.body.removeChild(textarea);
        }

        toast({
          title: "Link copied",
          description: copyUrl,
          variant: "success",
        });
      } catch (err) {
        console.error("Failed to copy public link:", err);
        toast({
          title: "Couldn't copy link",
          description:
            err instanceof Error
              ? err.message
              : "Your browser blocked copying. Long-press the video to share manually.",
          variant: "error",
        });
      }
    },
    [toast]
  );

  const handleCopyEmbed = useCallback(
    async (videoId: string) => {
      if (await workIsLicensed("video", videoId)) {
        toast({title: "Shared by license", description: "This work is shared by license.", variant: "success"});
        return;
      }
      const origin =
        typeof window !== "undefined" && window.location?.origin ? window.location.origin : "";
      const embedUrl = `${origin}/embed/${videoId}`;
      // Universal embed snippet — works in Hostinger, Wix, WordPress (Custom HTML),
      // Squarespace, Webflow, Ghost, raw HTML. The wrapper <div> with width:100%
      // forces builder products to honor the parent container's width on mobile;
      // some builders' mobile themes interpret bare iframe width/height attributes
      // as fixed pixels, fighting the responsive CSS. Wrapping in a div sidesteps
      // that. The iframe uses aspect-ratio:16/9 (modern, supported in all browsers
      // since late 2021) so it maintains ratio at any width without needing
      // explicit height bookkeeping.
      const snippet =
        `<div style="width:100%;max-width:100%;margin:0 auto;">\n` +
        `  <iframe src="${embedUrl}"\n` +
        `          style="width:100%;aspect-ratio:16/9;border:0;display:block;"\n` +
        `          allow="autoplay; fullscreen; picture-in-picture"\n` +
        `          allowfullscreen loading="lazy"\n` +
        `          referrerpolicy="strict-origin-when-cross-origin"\n` +
        `          title="SAIVD verified video"></iframe>\n` +
        `</div>`;

      try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(snippet);
        } else {
          const ta = document.createElement("textarea");
          ta.value = snippet;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
        }
        toast({
          title: "Embed code copied",
          description: "Paste it into your site's HTML.",
          variant: "success",
        });
      } catch (err) {
        console.error("Failed to copy embed code:", err);
        toast({
          title: "Couldn't copy embed code",
          description:
            err instanceof Error
              ? err.message
              : "Your browser blocked copying. Try selecting and copying manually.",
          variant: "error",
        });
      }
    },
    [toast]
  );

  const handleDeleteClick = (video: Video) => {
    setDeleteDialog({
      isOpen: true,
      video,
      isDeleting: false,
    });
  };

  const handleDeleteCancel = () => {
    setDeleteDialog({
      isOpen: false,
      video: null,
      isDeleting: false,
    });
  };

  const handleDeleteConfirm = async () => {
    if (!deleteDialog.video) return;

    setDeleteDialog((prev) => ({...prev, isDeleting: true}));

    try {
      const response = await fetch(`/api/videos/${deleteDialog.video.id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: "Video deleted",
          description: `"${displayFileName(deleteDialog.video.filename)}" has been deleted successfully.`,
        });

        // Close dialog and refresh the grid
        setDeleteDialog({
          isOpen: false,
          video: null,
          isDeleting: false,
        });

        onRefresh();
      } else {
        throw new Error(data.error?.message || "Failed to delete video");
      }
    } catch (error) {
      console.error("Error deleting video:", error);
      toast({
        title: "Delete failed",
        description: error instanceof Error ? error.message : "Failed to delete video. Please try again.",
        variant: "error",
      });

      setDeleteDialog((prev) => ({...prev, isDeleting: false}));
    }
  };

  return {
    deleteDialog,
    videoPlayer,
    handleVerificationComplete,
    handleVideoClick,
    handleVideoHover,
    handleClosePlayer,
    handleCopyLink,
    handleCopyEmbed,
    handleDeleteClick,
    handleDeleteCancel,
    handleDeleteConfirm,
  };
}
