"use client";

import {Button} from "@/components/ui/button";
import {VideoGrid} from "@/components/video/VideoGrid";
import {ImageGrid} from "@/components/image/ImageGrid";
import {UploadModal} from "@/components/video/UploadModal";
import {useMediaLibrary, type MediaTab} from "@/hooks/useMediaLibrary";
import {cn} from "@/lib/utils";
import {UploadIcon, RefreshCwIcon} from "lucide-react";
import {FfmpegWorkerPrewarm} from "@/components/video/FfmpegWorkerPrewarm";
import {PublicLibraryPanel} from "@/components/library/PublicLibraryPanel";
import {LibraryDataProvider} from "@/components/library/LibraryData";
import {IncomingGalleryBanner} from "@/components/gallery/IncomingGalleryBanner";

export type {MediaTab};

type MediaDashboardProps = {
  initialTab?: MediaTab;
};

export function MediaDashboard({initialTab = "videos"}: MediaDashboardProps) {
  const {
    activeTab,
    showVideos,
    showImages,
    videos,
    isLoading,
    error,
    refresh,
    images,
    imagesLoading,
    imagesError,
    refreshImages,
    deleteImage,
    isRefreshing,
    handleRefresh,
    isUploadModalOpen,
    openUploadModal,
    handleUploadComplete,
    handleUploadClose,
  } = useMediaLibrary({basePath: "/dashboard", initialTab});

  return (
    <LibraryDataProvider>
    <div className="space-y-6">
      <FfmpegWorkerPrewarm />
      <IncomingGalleryBanner
        onCopied={() => {
          refresh();
          refreshImages();
        }}
      />
      <PublicLibraryPanel />
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">My Media</h1>
          <p className="text-gray-500 dark:text-gray-400">
            {activeTab === "videos"
              ? "View and manage your uploaded videos"
              : "View and manage your claimed watermarked images"}
          </p>
        </div>
        <div className="flex space-x-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isRefreshing}>
            <RefreshCwIcon className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button size="sm" onClick={openUploadModal}>
            <UploadIcon className="h-4 w-4 mr-2" />
            Upload
          </Button>
        </div>
      </div>

      <nav className="flex gap-2 border-b border-gray-200 dark:border-gray-700 pb-3">
        <button
          type="button"
          onClick={showVideos}
          className={cn(
            "px-3 py-2 rounded-md text-sm font-medium transition-colors",
            activeTab === "videos"
              ? "bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900"
              : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800",
          )}>
          My Videos
        </button>
        <button
          type="button"
          onClick={showImages}
          className={cn(
            "px-3 py-2 rounded-md text-sm font-medium transition-colors",
            activeTab === "images"
              ? "bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900"
              : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800",
          )}>
          My Images
        </button>
      </nav>

      {activeTab === "videos" ? (
        <VideoGrid
          videos={videos}
          isLoading={isLoading}
          error={error}
          onRefresh={refresh}
          onOpenUploadModal={openUploadModal}
        />
      ) : (
        <ImageGrid
          images={images}
          isLoading={imagesLoading}
          error={imagesError}
          onRefresh={refreshImages}
          onOpenUploadModal={openUploadModal}
          onDelete={deleteImage}
        />
      )}

      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={handleUploadClose}
        onUploadComplete={handleUploadComplete}
      />
    </div>
    </LibraryDataProvider>
  );
}
