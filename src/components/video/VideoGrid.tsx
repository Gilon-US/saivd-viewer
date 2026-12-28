"use client";
import type {ReactNode} from "react";
import {Card, CardContent} from "@/components/ui/card";
import {Button} from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {UploadIcon, RefreshCwIcon, TrashIcon, LinkIcon} from "lucide-react";
import Image from "next/image";
import {LoadingSpinner} from "@/components/ui/loading-spinner";
import {DeleteConfirmDialog} from "./DeleteConfirmDialog";
import {VideoPlayer} from "./VideoPlayer";
import {DisplayAspectThumbnail} from "@/components/video/DisplayAspectThumbnail";
import {useVideoActions} from "@/hooks/useVideoActions";
import {LicenseControls} from "@/components/license/LicenseButton";
import {LibraryToggle} from "@/components/library/LibraryToggle";
import {useLicenses} from "@/hooks/useLicenses";
import {displayFileName} from "@/lib/display-file-name";

export type Video = {
  id: string;
  filename: string;
  // NOTE: original_url stores the stable storage key in the database.
  // GET /api/videos also returns playback_url (presigned watermarked URL for the player).
  original_url: string;
  /** Presigned watermarked playback URL from GET /api/videos (list). */
  playback_url?: string | null;
  original_thumbnail_url: string;
  preview_thumbnail_data: string | null;
  processed_url: string | null;
  processed_thumbnail_url: string | null;
  status: "uploaded" | "processing" | "processed" | "failed";
  upload_date: string;
  /** Display aspect (width/height) from upload, including SAR when present. */
  source_display_aspect?: number | null;
  description?: string | null;
};

type VideoGridProps = {
  videos: Video[];
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
  onOpenUploadModal: () => void;
};

function VideoShareItems({
  video,
  onCopyLink,
  onCopyEmbed,
  licenseItem,
}: {
  video: Video;
  onCopyLink: (video: Video) => void;
  onCopyEmbed: (videoId: string) => void;
  licenseItem: ReactNode;
}) {
  const {licensed} = useLicenses("video", video.id);
  return (
    <>
      {licensed ? null : (
        <>
          <DropdownMenuItem onClick={() => void onCopyLink(video)}>Copy share link</DropdownMenuItem>
          <DropdownMenuItem onClick={() => void onCopyEmbed(video.id)}>Copy embed code</DropdownMenuItem>
        </>
      )}
      {licenseItem}
    </>
  );
}

export function VideoGrid({videos, isLoading, error, onRefresh, onOpenUploadModal}: VideoGridProps) {
  const {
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
  } = useVideoActions({onRefresh});

  // Empty state when no videos are available
  if (!isLoading && videos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center bg-white dark:bg-gray-800 rounded-lg shadow">
        <div className="mb-4 p-4 bg-gray-100 dark:bg-gray-700 rounded-full">
          <UploadIcon className="h-8 w-8 text-gray-400" />
        </div>
        <h2 className="text-xl font-semibold mb-2">No videos yet</h2>
        <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-md">
          Upload a protected .saivd file. A video inside it is saved here. Size limits are set in Settings → General.
        </p>
        <Button onClick={onOpenUploadModal}>
          <UploadIcon className="mr-2 h-4 w-4" />
          Upload your first video
        </Button>
      </div>
    );
  }

  // Loading state
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-8">
        <LoadingSpinner size="lg" />
        <p className="mt-4 text-gray-500 dark:text-gray-400">Loading videos...</p>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center bg-white dark:bg-gray-800 rounded-lg shadow">
        <h2 className="text-xl font-semibold text-red-500 mb-2">Error loading videos</h2>
        <p className="text-gray-500 dark:text-gray-400 mb-6">{error}</p>
        <Button onClick={onRefresh} variant="outline">
          <RefreshCwIcon className="mr-2 h-4 w-4" />
          Try again
        </Button>
      </div>
    );
  }

  // Video grid - responsive flex layout
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-6 justify-start">
        {videos.map((video) => (
          <Card key={video.id} className="overflow-hidden flex-shrink-0 w-fit min-w-0">
            <CardContent className="p-4">
              <div className="mb-3 flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-lg truncate max-w-[240px]" title={displayFileName(video.filename)}>
                    {displayFileName(video.filename)}
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Uploaded {new Date(video.upload_date).toLocaleDateString()}
                  </p>
                  {video.description ? <p className="text-sm text-gray-600">{video.description}</p> : null}
                  <LibraryToggle kind="video" workId={video.id} />
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <LicenseControls kind="video" workId={video.id} title={displayFileName(video.filename)}>
                    {(licenseItem) => (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-gray-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                            title={`Share "${displayFileName(video.filename)}"`}
                            aria-label="Share video">
                            <LinkIcon className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <VideoShareItems
                            video={video}
                            onCopyLink={handleCopyLink}
                            onCopyEmbed={handleCopyEmbed}
                            licenseItem={licenseItem}
                          />
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </LicenseControls>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                    onClick={() => handleDeleteClick(video)}
                    title={`Delete "${displayFileName(video.filename)}"`}>
                    <TrashIcon className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Video thumbnail */}
              <div
                className="w-60 max-w-[240px] aspect-video relative bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden cursor-pointer hover:opacity-90 transition-opacity"
                onClick={() => handleVideoClick(video)}
                onMouseEnter={() => handleVideoHover(video)}>
                {video.preview_thumbnail_data ? (
                  <DisplayAspectThumbnail
                    src={video.preview_thumbnail_data}
                    alt={`${displayFileName(video.filename)} - Preview`}
                    sourceDisplayAspect={video.source_display_aspect}
                  />
                ) : video.original_thumbnail_url &&
                  !video.original_thumbnail_url.includes("placeholder-video-thumbnail") ? (
                  <Image
                    src={video.original_thumbnail_url}
                    alt={`${displayFileName(video.filename)} - Thumbnail`}
                    className="object-contain"
                    fill
                    sizes="240px"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gray-200 dark:bg-gray-700">
                    <span className="text-gray-400 text-xs">No preview</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Delete confirmation dialog */}
      <DeleteConfirmDialog
        isOpen={deleteDialog.isOpen}
        onClose={handleDeleteCancel}
        onConfirm={handleDeleteConfirm}
        videoFilename={deleteDialog.video?.filename || ""}
        isDeleting={deleteDialog.isDeleting}
      />

      {/* Video player */}
      {videoPlayer.videoUrl && (
        <VideoPlayer
          videoUrl={videoPlayer.videoUrl}
          videoId={videoPlayer.videoId}
          onClose={handleClosePlayer}
          isOpen={videoPlayer.isOpen}
          enableFrameAnalysis={videoPlayer.enableFrameAnalysis}
          verificationStatus={videoPlayer.verificationStatus}
          verifiedUserId={videoPlayer.verifiedUserId}
          onVerificationComplete={handleVerificationComplete}
          displayAspectRatio={videoPlayer.displayAspectRatio}
          playbackContext="dashboard"
        />
      )}
    </div>
  );
}
