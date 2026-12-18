"use client";

import {useEffect, useMemo, useState, type ReactNode} from "react";
import Image from "next/image";
import {CheckSquareIcon, ChevronLeftIcon, ChevronRightIcon, TrashIcon, XIcon} from "lucide-react";
import {FfmpegWorkerPrewarm} from "@/components/video/FfmpegWorkerPrewarm";
import {DisplayAspectThumbnail} from "@/components/video/DisplayAspectThumbnail";
import {VideoPlayer} from "@/components/video/VideoPlayer";
import {ImageLightbox} from "@/components/image/ImageLightbox";
import {LoadingSpinner} from "@/components/ui/loading-spinner";
import type {Video} from "@/components/video/VideoGrid";
import type {ImageRecord} from "@/hooks/useImages";
import {useMediaLibrary, type MediaTab} from "@/hooks/useMediaLibrary";
import {useVideoActions} from "@/hooks/useVideoActions";
import {useImageActions} from "@/hooks/useImageActions";
import {cn} from "@/lib/utils";
import {OutlineButton} from "./ArtistButton";
import {ArtistDeleteDialog} from "./ArtistDeleteDialog";
import {SaivdStamp} from "./SaivdStamp";
import {SaivdMark} from "./SaivdWordmark";

const STUDIO_URL = "https://creator.saivd.io/artists";
const VIEW_MODE_KEY = "saivd.artists.dashboard.viewMode";
const PAGE_SIZE = 20;

type DateFilter = "all" | "7d" | "30d" | "year";
type SortOption = "newest" | "oldest" | "name-asc" | "name-desc";
type ViewMode = "list" | "compact" | "full";

type ArtistMediaLibraryProps = {
  initialTab?: MediaTab;
};

function formatRegisteredDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Registered —";
  return `Registered ${d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}

function inDateRange(iso: string, range: DateFilter) {
  if (range === "all") return true;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  if (range === "year") return d.getFullYear() === now.getFullYear();
  const days = range === "7d" ? 7 : 30;
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  return d >= start;
}

function matchesSearch(name: string, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return name.toLowerCase().includes(q);
}

function sortByNameThenDate<T extends {filename: string; date: string}>(
  items: T[],
  sort: SortOption,
): T[] {
  const copy = [...items];
  copy.sort((a, b) => {
    if (sort === "name-asc" || sort === "name-desc") {
      const cmp = a.filename.localeCompare(b.filename, undefined, {sensitivity: "base"});
      return sort === "name-asc" ? cmp : -cmp;
    }
    const ta = new Date(a.date).getTime();
    const tb = new Date(b.date).getTime();
    return sort === "oldest" ? ta - tb : tb - ta;
  });
  return copy;
}

function videoThumb(video: Video): string | null {
  if (video.preview_thumbnail_data) return video.preview_thumbnail_data;
  if (
    video.original_thumbnail_url &&
    !video.original_thumbnail_url.includes("placeholder-video-thumbnail")
  ) {
    return video.original_thumbnail_url;
  }
  return null;
}

const fieldLabelClass =
  "font-(family-name:--saivd-font-text) text-xs font-semibold text-(--saivd-slate-600)";

const selectClass =
  "h-9 min-w-[9.5rem] rounded-(--saivd-radius-sm) border border-(--saivd-gray-300) bg-(--saivd-white) " +
  "px-3 font-(family-name:--saivd-font-text) text-[13px] font-medium text-(--saivd-steel-deep) " +
  "outline-offset-1 focus-visible:outline-2 focus-visible:outline-(--saivd-focus)";

/** Light toolbar controls (Date / Sort / View / Select) on the white Library body. */
const toolbarBtnClass =
  "inline-flex h-9 min-h-9 items-center justify-center gap-1.5 rounded-(--saivd-radius-sm) " +
  "border border-(--saivd-gray-300) bg-(--saivd-white) px-3 " +
  "font-(family-name:--saivd-font-text) text-[13px] font-medium text-(--saivd-steel-deep) " +
  "hover:bg-(--saivd-ice) focus-visible:outline-2 focus-visible:outline-offset-1 " +
  "focus-visible:outline-(--saivd-focus)";

const searchClass =
  "h-11 w-full rounded-(--saivd-radius-md) border border-(--saivd-gray-300) bg-(--saivd-white) " +
  "pl-10 pr-10 font-(family-name:--saivd-font-text) text-sm text-(--saivd-slate-900) " +
  "placeholder:text-(--saivd-slate-600) outline-offset-2 focus-visible:outline-2 focus-visible:outline-(--saivd-focus)";

/** Card / tile shell on white: dark text, lime only as a thin accent when selected. */
const mediaCardClass =
  "rounded-(--saivd-radius-md) border bg-(--saivd-white) text-(--saivd-steel-deep)";
const mediaCardIdleBorder = "border-(--saivd-gray-300)";
const mediaCardSelectedBorder =
  "border-(--saivd-steel-deep) shadow-[inset_3px_0_0_0_var(--saivd-lime)]";

/** Watermarked chip: dark type, lime accent bar — never lime fill/text on white. */
const watermarkedChipClass =
  "rounded-(--saivd-radius-sm) border border-(--saivd-steel-deep) border-l-[3px] border-l-(--saivd-lime) " +
  "bg-(--saivd-white) px-1.5 py-0.5 font-(family-name:--saivd-font-mono) text-[9px] font-semibold " +
  "tracking-wide text-(--saivd-steel-deep)";

export function ArtistMediaLibrary({initialTab = "videos"}: ArtistMediaLibraryProps) {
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
  } = useMediaLibrary({basePath: "/artists", initialTab});

  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [sort, setSort] = useState<SortOption>("newest");
  const [viewMode, setViewMode] = useState<ViewMode>("compact");
  const [forceCompact, setForceCompact] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [page, setPage] = useState(1);

  const videoActions = useVideoActions({onRefresh: refresh});
  const imageActions = useImageActions({onRefresh: refreshImages, onDelete: deleteImage});

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_MODE_KEY);
      if (saved === "list" || saved === "compact" || saved === "full") setViewMode(saved);
    } catch {
      /* ignore */
    }
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setForceCompact(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const effectiveView: ViewMode = forceCompact ? "compact" : viewMode;

  const setView = (next: ViewMode) => {
    setViewMode(next);
    setExpandedIds(new Set());
    try {
      window.localStorage.setItem(VIEW_MODE_KEY, next);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    setSelectedIds(new Set());
    setExpandedIds(new Set());
    setSelectMode(false);
    setPage(1);
  }, [activeTab]);

  useEffect(() => {
    setPage(1);
  }, [search, dateFilter, sort]);

  const filteredVideos = useMemo(() => {
    const rows = videos
      .filter((v) => matchesSearch(v.filename, search) && inDateRange(v.upload_date, dateFilter))
      .map((v) => ({...v, date: v.upload_date}));
    return sortByNameThenDate(rows, sort);
  }, [videos, search, dateFilter, sort]);

  const filteredImages = useMemo(() => {
    const rows = images
      .filter((img) => matchesSearch(img.filename, search) && inDateRange(img.created_at, dateFilter))
      .map((img) => ({...img, date: img.created_at}));
    return sortByNameThenDate(rows, sort);
  }, [images, search, dateFilter, sort]);

  const clipCount = videos.length;
  const imageCount = images.length;
  const filtersActive = search.trim() !== "" || dateFilter !== "all" || sort !== "newest";
  const activeList = activeTab === "videos" ? filteredVideos : filteredImages;
  const activeTotal = activeTab === "videos" ? videos.length : images.length;
  const listLoading = activeTab === "videos" ? isLoading : imagesLoading;
  const listError = activeTab === "videos" ? error : imagesError;
  const isEmptyLibrary = !listLoading && !listError && clipCount === 0 && imageCount === 0;

  const totalFiltered = activeList.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / PAGE_SIZE) || 1);
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pageStart = totalFiltered === 0 ? 0 : (safePage - 1) * PAGE_SIZE;
  const pageEnd = Math.min(pageStart + PAGE_SIZE, totalFiltered);
  const pagedList = activeList.slice(pageStart, pageEnd);
  const pagedVideos = activeTab === "videos" ? (pagedList as typeof filteredVideos) : [];
  const pagedImages = activeTab === "images" ? (pagedList as typeof filteredImages) : [];
  const pageIds = pagedList.map((item) => item.id);
  const selectedCount = pageIds.filter((id) => selectedIds.has(id)).length;
  const rangeLabel =
    totalFiltered === 0
      ? null
      : `${pageStart + 1}–${pageEnd} of ${totalFiltered} ${
          activeTab === "videos"
            ? totalFiltered === 1
              ? "video"
              : "videos"
            : totalFiltered === 1
              ? "image"
              : "images"
        }`;

  const clearFilters = () => {
    setSearch("");
    setDateFilter("all");
    setSort("newest");
  };

  const toggleSelected = (id: string, next: boolean) => {
    setSelectedIds((prev) => {
      const copy = new Set(prev);
      if (next) copy.add(id);
      else copy.delete(id);
      return copy;
    });
  };

  const selectThisPage = () => setSelectedIds(new Set(pageIds));
  const clearSelection = () => setSelectedIds(new Set());

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const copy = new Set(prev);
      if (copy.has(id)) copy.delete(id);
      else copy.add(id);
      return copy;
    });
  };

  const countsLabel =
    listLoading && clipCount === 0 && imageCount === 0
      ? "…"
      : `${clipCount} ${clipCount === 1 ? "clip" : "clips"} · ${imageCount} ${
          imageCount === 1 ? "image" : "images"
        }`;

  return (
    <div className="space-y-6">
      <FfmpegWorkerPrewarm />

      <div className="flex flex-col gap-4 min-[720px]:flex-row min-[720px]:items-start min-[720px]:justify-between">
        <div className="min-w-0">
          <p className="mb-2 flex items-center gap-2 font-(family-name:--saivd-font-mono) text-[12px] font-medium uppercase tracking-[0.08em] text-(--saivd-steel-blue)">
            <span className="inline-block size-2 shrink-0 bg-(--saivd-lime)" aria-hidden />
            Library
          </p>
          <h1 className="font-(family-name:--saivd-font-heading) text-[32px] font-extrabold leading-[1.05] tracking-tight text-(--saivd-steel-deep) min-[720px]:text-[48px] xl:text-[56px]">
            Ready to publish, license and share.
          </h1>
        </div>
        <div className="flex w-full flex-col gap-2 min-[720px]:w-[min(100%,20rem)] min-[720px]:items-end">
          <p className="text-sm text-(--saivd-slate-600)">{countsLabel}</p>
          <div className="relative w-full">
            <label htmlFor="artist-dashboard-search" className="sr-only">
              Search your registered work
            </label>
            <span
              className="pointer-events-none absolute top-1/2 left-2.5 z-10 -translate-y-1/2 text-(--saivd-steel-blue)"
              aria-hidden
            >
              <SaivdMark size={20} />
            </span>
            <input
              id="artist-dashboard-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your registered work"
              className={searchClass}
            />
            {search ? (
              <button
                type="button"
                className="absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-(--saivd-radius-sm) text-(--saivd-slate-600) hover:bg-(--saivd-steel-deep)/5"
                aria-label="Clear search"
                onClick={() => setSearch("")}
              >
                <XIcon className="size-4" aria-hidden />
              </button>
            ) : null}
          </div>
          <div className="flex w-full gap-2">
            <OutlineButton href={STUDIO_URL} className="min-h-10 min-w-0 flex-1 px-3 text-sm">
              Add from Studio
            </OutlineButton>
            <OutlineButton href="/artists/upload" className="min-h-10 min-w-0 flex-1 px-3 text-sm">
              Paste a claim link
            </OutlineButton>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className={fieldLabelClass}>Date</span>
            <select
              className={selectClass}
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as DateFilter)}
            >
              <option value="all">All time</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="year">This year</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={fieldLabelClass}>Sort</span>
            <select
              className={selectClass}
              value={sort}
              onChange={(e) => setSort(e.target.value as SortOption)}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name-asc">Name A to Z</option>
              <option value="name-desc">Name Z to A</option>
            </select>
          </label>

          {!forceCompact ? (
            <div className="flex flex-col gap-1">
              <span className={fieldLabelClass}>View</span>
              <div
                className="inline-flex h-9 overflow-hidden rounded-(--saivd-radius-sm) border border-(--saivd-gray-300) bg-(--saivd-white)"
                role="group"
                aria-label="View"
              >
                <ViewToggleButton active={viewMode === "list"} onClick={() => setView("list")}>
                  List
                </ViewToggleButton>
                <ViewToggleButton active={viewMode === "compact"} onClick={() => setView("compact")}>
                  Compact
                </ViewToggleButton>
                <ViewToggleButton active={viewMode === "full"} onClick={() => setView("full")}>
                  Full
                </ViewToggleButton>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 self-end">
            {selectMode ? (
              <>
                <button
                  type="button"
                  className={toolbarBtnClass}
                  onClick={() => {
                    setSelectMode(false);
                    clearSelection();
                  }}
                >
                  Done
                </button>
                <button type="button" className={toolbarBtnClass} onClick={selectThisPage}>
                  Select this page
                </button>
                <button type="button" className={toolbarBtnClass} onClick={clearSelection}>
                  Clear
                </button>
                <span className="text-sm text-(--saivd-slate-600)">{selectedCount} selected</span>
              </>
            ) : (
              <button type="button" className={toolbarBtnClass} onClick={() => setSelectMode(true)}>
                <CheckSquareIcon className="size-4" aria-hidden />
                Select
              </button>
            )}
          </div>
        </div>

        {filtersActive ? (
          <p className="text-sm text-(--saivd-slate-600)">
            Showing {activeList.length} of {activeTotal}{" "}
            <button
              type="button"
              className="ml-2 font-medium text-(--saivd-steel-blue) underline underline-offset-2"
              onClick={clearFilters}
            >
              Clear all
            </button>
          </p>
        ) : null}

        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-(--saivd-gray-100)">
          <div className="flex gap-6">
            <TabButton
              active={activeTab === "videos"}
              onClick={showVideos}
              label="Videos"
            />
            <TabButton
              active={activeTab === "images"}
              onClick={showImages}
              label="Images"
            />
          </div>
          {rangeLabel ? (
            <div
              className="mb-2.5 flex items-center gap-2 text-sm text-(--saivd-slate-600)"
              role="navigation"
              aria-label="Library pages"
            >
              <span>{rangeLabel}</span>
              <button
                type="button"
                className="inline-flex size-8 items-center justify-center rounded-(--saivd-radius-sm) border border-(--saivd-gray-300) text-(--saivd-steel-deep) disabled:opacity-40"
                disabled={safePage <= 1}
                aria-label="Previous page"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeftIcon className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                className="inline-flex size-8 items-center justify-center rounded-(--saivd-radius-sm) border border-(--saivd-gray-300) text-(--saivd-steel-deep) disabled:opacity-40"
                disabled={safePage >= totalPages}
                aria-label="Next page"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <ChevronRightIcon className="size-4" aria-hidden />
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {listLoading ? (
        <div className="flex flex-col items-center justify-center py-16">
          <LoadingSpinner size="lg" />
          <p className="mt-4 text-(--saivd-slate-600)">
            {activeTab === "videos" ? "Loading videos…" : "Loading images…"}
          </p>
        </div>
      ) : listError ? (
        <div className="py-12 text-center">
          <p className="font-medium text-red-600">
            {activeTab === "videos" ? "Error loading videos" : "Error loading images"}
          </p>
          <p className="mt-2 text-sm text-(--saivd-slate-600)">{listError}</p>
          <OutlineButton
            className="mt-6"
            onClick={activeTab === "videos" ? refresh : refreshImages}
          >
            Try again
          </OutlineButton>
        </div>
      ) : isEmptyLibrary ? (
        <div className="flex flex-col items-center py-16 text-center">
          <p className="max-w-md text-(--saivd-slate-600)">
            Nothing here yet. Add work from your Binding Studio.
          </p>
          <OutlineButton href={STUDIO_URL} className="mt-6">
            Add from Studio
          </OutlineButton>
        </div>
      ) : activeList.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-(--saivd-slate-600)">Nothing matches.</p>
          <button
            type="button"
            className="mt-2 text-sm font-medium text-(--saivd-steel-blue) underline underline-offset-2"
            onClick={clearFilters}
          >
            Clear filters
          </button>
        </div>
      ) : activeTab === "videos" ? (
        <div
          className={cn(
            effectiveView === "list"
              ? "flex flex-col gap-2"
              : effectiveView === "compact"
                ? "grid grid-cols-3 gap-2 min-[420px]:grid-cols-3 min-[768px]:grid-cols-4 min-[1200px]:grid-cols-6 xl:grid-cols-8"
                : "grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]",
          )}
        >
          {pagedVideos.map((video) => {
            if (effectiveView === "list") {
              return (
                <MediaListRow
                  key={video.id}
                  filename={video.filename}
                  dateLabel={formatRegisteredDate(video.upload_date)}
                  thumbSrc={videoThumb(video)}
                  selectMode={selectMode}
                  selected={selectedIds.has(video.id)}
                  onSelectedChange={(next) => toggleSelected(video.id, next)}
                  canShare={Boolean(video.processed_url)}
                  onOpen={() => videoActions.handleVideoClick(video)}
                  onCopy={() => void videoActions.handleCopyLink(video)}
                  onDelete={() => videoActions.handleDeleteClick(video)}
                />
              );
            }
            const expanded = effectiveView === "full" || expandedIds.has(video.id);
            if (effectiveView === "compact" && !expanded) {
              return (
                <CompactTile
                  key={video.id}
                  filename={video.filename}
                  thumbSrc={videoThumb(video)}
                  selectMode={selectMode}
                  selected={selectedIds.has(video.id)}
                  onSelectedChange={(next) => toggleSelected(video.id, next)}
                  onExpand={() => toggleExpanded(video.id)}
                  watermarked={Boolean(video.processed_url)}
                />
              );
            }
            return (
              <VideoCard
                key={video.id}
                video={video}
                selectMode={selectMode}
                selected={selectedIds.has(video.id)}
                onSelectedChange={(next) => toggleSelected(video.id, next)}
                showCollapse={effectiveView === "compact"}
                onCollapse={() => toggleExpanded(video.id)}
                onPlay={() => videoActions.handleVideoClick(video)}
                onHover={() => videoActions.handleVideoHover(video)}
                onCopy={() => void videoActions.handleCopyLink(video)}
                onCopyEmbed={() => void videoActions.handleCopyEmbed(video.id)}
                onDelete={() => videoActions.handleDeleteClick(video)}
              />
            );
          })}
        </div>
      ) : (
        <div
          className={cn(
            effectiveView === "list"
              ? "flex flex-col gap-2"
              : effectiveView === "compact"
                ? "grid grid-cols-3 gap-2 min-[420px]:grid-cols-3 min-[768px]:grid-cols-4 min-[1200px]:grid-cols-6 xl:grid-cols-8"
                : "grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]",
          )}
        >
          {pagedImages.map((image) => {
            if (effectiveView === "list") {
              return (
                <MediaListRow
                  key={image.id}
                  filename={image.filename}
                  dateLabel={formatRegisteredDate(image.created_at)}
                  thumbSrc={image.original_url}
                  selectMode={selectMode}
                  selected={selectedIds.has(image.id)}
                  onSelectedChange={(next) => toggleSelected(image.id, next)}
                  canShare={Boolean(image.processed_url)}
                  onOpen={() => imageActions.setLightbox(image)}
                  onCopy={() => void imageActions.handleCopyLink(image)}
                  onDelete={() => imageActions.handleDeleteClick(image)}
                />
              );
            }
            const expanded = effectiveView === "full" || expandedIds.has(image.id);
            if (effectiveView === "compact" && !expanded) {
              return (
                <CompactTile
                  key={image.id}
                  filename={image.filename}
                  thumbSrc={image.original_url}
                  selectMode={selectMode}
                  selected={selectedIds.has(image.id)}
                  onSelectedChange={(next) => toggleSelected(image.id, next)}
                  onExpand={() => toggleExpanded(image.id)}
                  watermarked={Boolean(image.processed_url)}
                />
              );
            }
            return (
              <ImageCard
                key={image.id}
                image={image}
                selectMode={selectMode}
                selected={selectedIds.has(image.id)}
                onSelectedChange={(next) => toggleSelected(image.id, next)}
                showCollapse={effectiveView === "compact"}
                onCollapse={() => toggleExpanded(image.id)}
                onOpen={() => imageActions.setLightbox(image)}
                onCopy={() => void imageActions.handleCopyLink(image)}
                onCopyEmbed={() => void imageActions.handleCopyEmbed(image.id)}
                onDelete={() => imageActions.handleDeleteClick(image)}
              />
            );
          })}
        </div>
      )}

      <ArtistDeleteDialog
        isOpen={videoActions.deleteDialog.isOpen}
        filename={videoActions.deleteDialog.video?.filename ?? ""}
        mediaKind="video"
        isDeleting={videoActions.deleteDialog.isDeleting}
        onClose={videoActions.handleDeleteCancel}
        onConfirm={() => void videoActions.handleDeleteConfirm()}
      />
      <ArtistDeleteDialog
        isOpen={imageActions.deleteDialog.isOpen}
        filename={imageActions.deleteDialog.image?.filename ?? ""}
        mediaKind="image"
        isDeleting={imageActions.deleteDialog.isDeleting}
        onClose={imageActions.handleDeleteCancel}
        onConfirm={() => void imageActions.handleDeleteConfirm()}
      />

      {videoActions.videoPlayer.videoUrl ? (
        <VideoPlayer
          videoUrl={videoActions.videoPlayer.videoUrl}
          videoId={videoActions.videoPlayer.videoId}
          onClose={videoActions.handleClosePlayer}
          isOpen={videoActions.videoPlayer.isOpen}
          enableFrameAnalysis={videoActions.videoPlayer.enableFrameAnalysis}
          verificationStatus={videoActions.videoPlayer.verificationStatus}
          verifiedUserId={videoActions.videoPlayer.verifiedUserId}
          onVerificationComplete={videoActions.handleVerificationComplete}
          displayAspectRatio={videoActions.videoPlayer.displayAspectRatio}
          playbackContext="dashboard"
        />
      ) : null}

      {imageActions.lightbox ? (
        <ImageLightbox
          isOpen
          imageId={imageActions.lightbox.id}
          filename={imageActions.lightbox.filename}
          previewUrl={imageActions.lightbox.original_url}
          onClose={() => imageActions.setLightbox(null)}
        />
      ) : null}
    </div>
  );
}

function ViewToggleButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "h-9 min-h-9 border-r border-(--saivd-gray-300) px-3 text-[13px] font-medium last:border-r-0",
        active
          ? "bg-(--saivd-steel-deep) text-white"
          : "bg-transparent text-(--saivd-slate-600) hover:bg-(--saivd-ice) hover:text-(--saivd-steel-deep)",
      )}
    >
      {children}
    </button>
  );
}

function TabButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "-mb-px border-b-[3px] pb-2.5 font-(family-name:--saivd-font-text) text-[15px] transition-colors",
        active
          ? "border-(--saivd-steel-deep) font-bold text-(--saivd-steel-deep)"
          : "border-transparent font-medium text-(--saivd-slate-600) hover:text-(--saivd-steel-deep)",
      )}
    >
      {label}
    </button>
  );
}

function MediaListRow({
  filename,
  dateLabel,
  thumbSrc,
  selectMode,
  selected,
  onSelectedChange,
  canShare,
  onOpen,
  onCopy,
  onDelete,
}: {
  filename: string;
  dateLabel: string;
  thumbSrc: string | null;
  selectMode: boolean;
  selected: boolean;
  onSelectedChange: (next: boolean) => void;
  canShare: boolean;
  onOpen: () => void;
  onCopy: () => void;
  onDelete: () => void;
}) {
  return (
    <article
      className={cn(
        "flex items-center gap-3 p-2.5",
        mediaCardClass,
        selected ? mediaCardSelectedBorder : mediaCardIdleBorder,
      )}
    >
      {selectMode ? (
        <label className="flex shrink-0 items-center">
          <span className="sr-only">Select {filename}</span>
          <input
            type="checkbox"
            checked={selected}
            onChange={(e) => onSelectedChange(e.target.checked)}
            className="size-4 accent-(--saivd-lime)"
          />
        </label>
      ) : null}
      <button
        type="button"
        className="relative size-14 shrink-0 overflow-hidden rounded-(--saivd-radius-sm) bg-(--saivd-ice) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--saivd-focus)"
        onClick={onOpen}
        aria-label={`Open ${filename}`}
      >
        {thumbSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumbSrc} alt="" className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <span className="flex h-full items-center justify-center text-[10px] text-(--saivd-slate-600)">
            —
          </span>
        )}
      </button>
      <div className="min-w-0 flex-1">
        <p
          className="truncate font-(family-name:--saivd-font-text) text-sm font-semibold text-(--saivd-steel-deep)"
          title={filename}
        >
          {filename}
        </p>
        <p className="mt-0.5 truncate text-xs text-(--saivd-slate-600)">{dateLabel}</p>
      </div>
      {canShare ? (
        <span className={cn("hidden shrink-0 sm:inline", watermarkedChipClass)}>watermarked</span>
      ) : null}
      {canShare ? (
        <button
          type="button"
          onClick={onCopy}
          className={cn(
            "hidden shrink-0 sm:inline-flex",
            "min-h-9 items-center justify-center rounded-(--saivd-radius-sm) border border-(--saivd-steel-500) px-3",
            "text-sm font-semibold text-(--saivd-steel-deep) hover:bg-(--saivd-ice)",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--saivd-focus)",
          )}
        >
          Copy link
        </button>
      ) : (
        <span className="hidden shrink-0 text-xs text-(--saivd-slate-600) sm:inline">
          Watermark to share
        </span>
      )}
      <button
        type="button"
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-(--saivd-radius-sm) text-(--saivd-slate-600) hover:bg-(--saivd-ice) hover:text-red-600"
        aria-label={`Delete ${filename}`}
        onClick={onDelete}
      >
        <TrashIcon className="size-4" aria-hidden />
      </button>
    </article>
  );
}

function CompactTile({
  filename,
  thumbSrc,
  selectMode,
  selected,
  onSelectedChange,
  onExpand,
  watermarked,
}: {
  filename: string;
  thumbSrc: string | null;
  selectMode: boolean;
  selected: boolean;
  onSelectedChange: (next: boolean) => void;
  onExpand: () => void;
  watermarked: boolean;
}) {
  return (
    <article
      className={cn(
        "overflow-hidden rounded-(--saivd-radius-sm)",
        mediaCardClass,
        selected ? mediaCardSelectedBorder : mediaCardIdleBorder,
      )}
    >
      <div className="relative aspect-square bg-(--saivd-ice)">
        {selectMode ? (
          <label
            className="absolute top-1.5 left-1.5 z-10 inline-flex size-7 items-center justify-center rounded-(--saivd-radius-sm) bg-white/90 shadow-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="sr-only">Select {filename}</span>
            <input
              type="checkbox"
              checked={selected}
              onChange={(e) => onSelectedChange(e.target.checked)}
              className="size-4 accent-(--saivd-lime)"
            />
          </label>
        ) : null}
        <button
          type="button"
          className="absolute inset-0"
          onClick={onExpand}
          aria-label={`Expand ${filename}`}
        >
          {thumbSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumbSrc} alt="" className="h-full w-full object-cover" loading="lazy" />
          ) : (
            <span className="flex h-full items-center justify-center text-[10px] text-(--saivd-slate-600)">
              No preview
            </span>
          )}
        </button>
        {watermarked ? (
          <span className={cn("absolute top-1.5 right-1.5", watermarkedChipClass)}>watermarked</span>
        ) : null}
      </div>
      <p className="truncate px-1.5 py-1.5 text-xs text-(--saivd-steel-deep)" title={filename}>
        {filename}
      </p>
    </article>
  );
}

function VideoCard({
  video,
  selectMode,
  selected,
  onSelectedChange,
  showCollapse,
  onCollapse,
  onPlay,
  onHover,
  onCopy,
  onCopyEmbed,
  onDelete,
}: {
  video: Video;
  selectMode: boolean;
  selected: boolean;
  onSelectedChange: (next: boolean) => void;
  showCollapse: boolean;
  onCollapse: () => void;
  onPlay: () => void;
  onHover: () => void;
  onCopy: () => void;
  onCopyEmbed: () => void;
  onDelete: () => void;
}) {
  const canShare = Boolean(video.processed_url);
  const aspect =
    typeof video.source_display_aspect === "number" && video.source_display_aspect > 0
      ? video.source_display_aspect
      : 16 / 9;

  return (
    <article
      className={cn(
        "col-span-full flex h-full flex-col gap-3 p-4 sm:col-span-2 lg:col-span-2",
        mediaCardClass,
        selected ? mediaCardSelectedBorder : mediaCardIdleBorder,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          {selectMode ? (
            <input
              type="checkbox"
              checked={selected}
              onChange={(e) => onSelectedChange(e.target.checked)}
              className="mt-1 size-4 shrink-0 accent-(--saivd-lime)"
              aria-label={`Select ${video.filename}`}
            />
          ) : null}
          <div className="min-w-0">
            <h2
              className="truncate font-(family-name:--saivd-font-text) text-base font-semibold text-(--saivd-steel-deep)"
              title={video.filename}
            >
              {video.filename}
            </h2>
            <p className="mt-1 text-sm text-(--saivd-slate-600)">
              {formatRegisteredDate(video.upload_date)}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {showCollapse ? (
            <button
              type="button"
              className="px-2 text-sm font-medium text-(--saivd-steel-blue) underline-offset-2 hover:underline"
              onClick={onCollapse}
            >
              Collapse
            </button>
          ) : null}
          <SaivdStamp size={48} />
          <button
            type="button"
            className="inline-flex size-9 items-center justify-center rounded-(--saivd-radius-sm) text-(--saivd-slate-600) hover:bg-(--saivd-ice) hover:text-red-600"
            aria-label={`Delete ${video.filename}`}
            onClick={onDelete}
          >
            <TrashIcon className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      <button
        type="button"
        className="relative w-full overflow-hidden rounded-(--saivd-radius-sm) bg-(--saivd-ice) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--saivd-focus)"
        style={{aspectRatio: aspect}}
        onClick={onPlay}
        onMouseEnter={onHover}
        aria-label={`Play ${video.filename}`}
      >
        {video.preview_thumbnail_data ? (
          <DisplayAspectThumbnail
            src={video.preview_thumbnail_data}
            alt=""
            sourceDisplayAspect={video.source_display_aspect}
          />
        ) : video.original_thumbnail_url &&
          !video.original_thumbnail_url.includes("placeholder-video-thumbnail") ? (
          <Image
            src={video.original_thumbnail_url}
            alt=""
            className="object-contain"
            fill
            sizes="(max-width: 640px) 100vw, 240px"
          />
        ) : (
          <span className="flex h-full items-center justify-center text-xs text-(--saivd-slate-600)">
            No preview
          </span>
        )}
      </button>

      <MediaShareControls
        canShare={canShare}
        sharePath={`/v/${video.id}`}
        onCopy={onCopy}
        onCopyEmbed={onCopyEmbed}
      />
    </article>
  );
}

function ImageCard({
  image,
  selectMode,
  selected,
  onSelectedChange,
  showCollapse,
  onCollapse,
  onOpen,
  onCopy,
  onCopyEmbed,
  onDelete,
}: {
  image: ImageRecord;
  selectMode: boolean;
  selected: boolean;
  onSelectedChange: (next: boolean) => void;
  showCollapse: boolean;
  onCollapse: () => void;
  onOpen: () => void;
  onCopy: () => void;
  onCopyEmbed: () => void;
  onDelete: () => void;
}) {
  const canShare = Boolean(image.processed_url);

  return (
    <article
      className={cn(
        "col-span-full flex h-full flex-col gap-3 p-4 sm:col-span-2 lg:col-span-2",
        mediaCardClass,
        selected ? mediaCardSelectedBorder : mediaCardIdleBorder,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          {selectMode ? (
            <input
              type="checkbox"
              checked={selected}
              onChange={(e) => onSelectedChange(e.target.checked)}
              className="mt-1 size-4 shrink-0 accent-(--saivd-lime)"
              aria-label={`Select ${image.filename}`}
            />
          ) : null}
          <div className="min-w-0">
            <h2
              className="truncate font-(family-name:--saivd-font-text) text-base font-semibold text-(--saivd-steel-deep)"
              title={image.filename}
            >
              {image.filename}
            </h2>
            <p className="mt-1 text-sm text-(--saivd-slate-600)">
              {formatRegisteredDate(image.created_at)}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {showCollapse ? (
            <button
              type="button"
              className="px-2 text-sm font-medium text-(--saivd-steel-blue) underline-offset-2 hover:underline"
              onClick={onCollapse}
            >
              Collapse
            </button>
          ) : null}
          <SaivdStamp size={48} />
          <button
            type="button"
            className="inline-flex size-9 items-center justify-center rounded-(--saivd-radius-sm) text-(--saivd-slate-600) hover:bg-(--saivd-ice) hover:text-red-600"
            aria-label={`Delete ${image.filename}`}
            onClick={onDelete}
          >
            <TrashIcon className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      <button
        type="button"
        className="relative aspect-square w-full overflow-hidden rounded-(--saivd-radius-sm) bg-(--saivd-ice) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--saivd-focus)"
        onClick={onOpen}
        aria-label={`Open ${image.filename}`}
      >
        {image.original_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image.original_url}
            alt=""
            crossOrigin="anonymous"
            className="h-full w-full object-contain"
            loading="lazy"
          />
        ) : (
          <span className="flex h-full items-center justify-center text-xs text-(--saivd-slate-600)">
            No preview
          </span>
        )}
      </button>

      <MediaShareControls
        canShare={canShare}
        sharePath={`/i/${image.id}`}
        onCopy={onCopy}
        onCopyEmbed={onCopyEmbed}
      />
    </article>
  );
}

const shareOutlineClass = cn(
  "inline-flex min-h-10 items-center justify-center rounded-(--saivd-radius-sm) border border-(--saivd-steel-500) px-3",
  "font-(family-name:--saivd-font-text) text-sm font-semibold text-(--saivd-steel-deep)",
  "hover:bg-(--saivd-ice) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--saivd-focus)",
);

function publicShareUrl(sharePath: string): string {
  const origin =
    typeof window !== "undefined" && window.location?.origin ? window.location.origin : "";
  return `${origin}${sharePath}`;
}

function openShareWindow(href: string) {
  window.open(href, "_blank", "noopener,noreferrer");
}

function MediaShareControls({
  canShare,
  sharePath,
  onCopy,
  onCopyEmbed,
}: {
  canShare: boolean;
  sharePath: string;
  onCopy: () => void;
  onCopyEmbed: () => void;
}) {
  if (!canShare) {
    return <p className="text-sm text-(--saivd-slate-600)">Watermark this first to share it.</p>;
  }

  const postTo = (network: "linkedin" | "x" | "facebook" | "reddit") => {
    const url = encodeURIComponent(publicShareUrl(sharePath));
    const href =
      network === "linkedin"
        ? `https://www.linkedin.com/sharing/share-offsite/?url=${url}`
        : network === "x"
          ? `https://twitter.com/intent/tweet?url=${url}`
          : network === "facebook"
            ? `https://www.facebook.com/sharer/sharer.php?u=${url}`
            : `https://www.reddit.com/submit?url=${url}`;
    openShareWindow(href);
  };

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={onCopy} className={shareOutlineClass}>
        Copy link
      </button>
      <button type="button" onClick={onCopyEmbed} className={shareOutlineClass}>
        Copy embed
      </button>
      <button type="button" onClick={() => postTo("linkedin")} className={shareOutlineClass}>
        Post to LinkedIn
      </button>
      <button type="button" onClick={() => postTo("x")} className={shareOutlineClass}>
        Post to X
      </button>
      <button type="button" onClick={() => postTo("facebook")} className={shareOutlineClass}>
        Post to Facebook
      </button>
      <button type="button" onClick={() => postTo("reddit")} className={shareOutlineClass}>
        Post to Reddit
      </button>
    </div>
  );
}
