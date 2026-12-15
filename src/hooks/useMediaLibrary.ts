"use client";

import {useState} from "react";
import {usePathname, useRouter} from "next/navigation";
import {useVideos} from "@/hooks/useVideos";
import {useImages} from "@/hooks/useImages";
import type {LibraryKind} from "@/lib/library-file";
import type {LibraryUploadResult} from "@/components/media/LibraryUploader";

export type MediaTab = "videos" | "images";

/**
 * Library page behaviour: active tab from the URL, both lists, refresh, and the upload modal.
 * `basePath` is the UI the page belongs to; the tabs live at `${basePath}/videos` and `${basePath}/images`.
 */
export function useMediaLibrary({
  basePath,
  initialTab = "videos",
}: {
  basePath: "/dashboard" | "/artists";
  initialTab?: MediaTab;
}) {
  const videosPath = `${basePath}/videos`;
  const imagesPath = `${basePath}/images`;
  const router = useRouter();
  const pathname = usePathname();
  const onImagesPath = pathname === imagesPath || !!pathname?.startsWith(`${imagesPath}/`);
  const activeTab: MediaTab = pathname ? (onImagesPath ? "images" : "videos") : initialTab;
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const {videos, isLoading, error, refresh} = useVideos({autoFetch: true});
  const {images, isLoading: imagesLoading, error: imagesError, refresh: refreshImages, deleteImage} =
    useImages({autoFetch: true});

  const handleRefresh = () => {
    if (activeTab === "videos") refresh();
    else refreshImages();
  };

  const handleUploadComplete = (result: LibraryUploadResult) => {
    if (result.kind === "image") setTimeout(() => refreshImages(), 500);
    else setTimeout(() => refresh(), 1000);
  };

  const handleUploadClose = (savedKind?: LibraryKind) => {
    setIsUploadModalOpen(false);
    if (savedKind === "image" && activeTab !== "images") router.push(imagesPath);
    if (savedKind === "video" && activeTab !== "videos") router.push(videosPath);
  };

  const isRefreshing = activeTab === "videos" ? isLoading : imagesLoading;

  return {
    activeTab,
    showVideos: () => router.push(videosPath),
    showImages: () => router.push(imagesPath),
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
    openUploadModal: () => setIsUploadModalOpen(true),
    handleUploadComplete,
    handleUploadClose,
  };
}
