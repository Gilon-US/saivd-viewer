"use client";

import {useEffect, useMemo, useRef, useState} from "react";
import Link from "next/link";
import {ChevronLeftIcon, ChevronRightIcon, ImageIcon, PlayIcon} from "lucide-react";
import {useAuth} from "@/contexts/AuthContext";
import {useProfile} from "@/contexts/ProfileContext";
import {useImages, type ImageRecord} from "@/hooks/useImages";
import {useVideos} from "@/hooks/useVideos";
import type {Video} from "@/components/video/VideoGrid";
import {ArtistPhoto} from "./ArtistPhoto";
import {SaivdMark} from "./SaivdWordmark";
import {
  knownAspect,
  knownAspectFromDimensions,
  useThumbAspect,
} from "./libraryThumbAspect";
import styles from "./artist-profile.module.css";

const PAGE_SIZE = 20;
const FETCH_LIMIT = 100;

type ProfileTab = "videos" | "images";
type SortOption = "newest" | "oldest" | "title";
type SizedImage = ImageRecord & {width?: number | null; height?: number | null};

function useAllLibraryVideos() {
  const [page, setPage] = useState(1);
  const {videos, isLoading, error, pagination} = useVideos({
    page,
    limit: FETCH_LIMIT,
    sortBy: "upload_date",
    sortOrder: "desc",
  });
  const [all, setAll] = useState<Video[]>([]);
  const [ready, setReady] = useState(false);
  const sawLoad = useRef(false);

  useEffect(() => {
    if (isLoading) {
      sawLoad.current = true;
      return;
    }
    if (!sawLoad.current) return;
    if (error) {
      setReady(true);
      return;
    }
    setAll((prev) => {
      const base = page === 1 ? [] : prev;
      const seen = new Set(base.map((item) => item.id));
      return [...base, ...videos.filter((item) => !seen.has(item.id))];
    });
    if (pagination.totalPages > page) setPage((current) => current + 1);
    else setReady(true);
  }, [error, isLoading, page, pagination.totalPages, videos]);

  return {videos: all, isLoading: !ready, error};
}

function useAllLibraryImages() {
  const [page, setPage] = useState(1);
  const {images, isLoading, error, pagination} = useImages({page, limit: FETCH_LIMIT});
  const [all, setAll] = useState<SizedImage[]>([]);
  const [ready, setReady] = useState(false);
  const sawLoad = useRef(false);

  useEffect(() => {
    if (isLoading) {
      sawLoad.current = true;
      return;
    }
    if (!sawLoad.current) return;
    if (error) {
      setReady(true);
      return;
    }
    setAll((prev) => {
      const base = page === 1 ? [] : prev;
      const seen = new Set(base.map((item) => item.id));
      return [...base, ...(images as SizedImage[]).filter((item) => !seen.has(item.id))];
    });
    if (pagination.totalPages > page) setPage((current) => current + 1);
    else setReady(true);
  }, [error, images, isLoading, page, pagination.totalPages]);

  return {images: all, isLoading: !ready, error};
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

function titleKey(name: string) {
  return name.trim().toLocaleLowerCase();
}

function IdCheckedPill() {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onPointer = (e: MouseEvent | TouchEvent) => {
      const target = e.target;
      if (!(target instanceof Node)) return;
      if (wrapRef.current && !wrapRef.current.contains(target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
    };
  }, [open]);

  return (
    <span className={styles.idWrap} ref={wrapRef}>
      <button
        type="button"
        className={styles.idPill}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <svg className={styles.idCheck} viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path
            d="M3.2 8.2l3.1 3.1 6.5-6.6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        ID checked
      </button>
      {open ? (
        <span className={styles.idPop} role="note">
          <span>This mark will mean the artist completed a one-time ID check.</span>
          <span className={styles.idPopRule} aria-hidden="true" />
          <span className={styles.idPopPreview}>Preview: ID checks aren&apos;t live yet.</span>
        </span>
      ) : null}
    </span>
  );
}

function ProfileTile({
  href,
  title,
  thumbSrc,
  thumbAspect,
  kind,
}: {
  href: string;
  title: string;
  thumbSrc: string | null;
  thumbAspect?: number | null;
  kind: "video" | "image";
}) {
  const thumb = useThumbAspect(thumbAspect);
  return (
    <Link href={href} className={styles.tile}>
      <span className={styles.media} style={thumb.style}>
        {thumbSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumbSrc} alt="" loading="lazy" onLoad={thumb.onImgLoad} />
        ) : (
          <span className="flex h-full items-center justify-center text-[10px] text-(--saivd-slate-600)">
            No preview
          </span>
        )}
        <span className={styles.kind} aria-hidden="true">
          {kind === "video" ? <PlayIcon className="size-3.5" /> : <ImageIcon className="size-3.5" />}
        </span>
      </span>
      <span className={styles.tileTitle} title={title}>
        {title}
      </span>
    </Link>
  );
}

export function ArtistProfile({handle}: {handle: string}) {
  const {user} = useAuth();
  const {profile, loading: profileLoading, initialized} = useProfile();
  const ownerId = profile?.id ?? user?.id ?? null;
  const isOwner = Boolean(ownerId && (handle === ownerId || handle === "me"));

  const [tab, setTab] = useState<ProfileTab>("videos");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortOption>("newest");
  const [page, setPage] = useState(1);
  const [previewNote, setPreviewNote] = useState(false);
  const {
    videos,
    isLoading: videosLoading,
    error: videosError,
  } = useAllLibraryVideos();
  const {
    images,
    isLoading: imagesLoading,
    error: imagesError,
  } = useAllLibraryImages();

  const displayName = profile?.display_name?.trim() || profile?.email?.trim() || "Artist";
  const first = displayName.split(/\s+/).filter(Boolean)[0] || displayName;

  const videoItems = useMemo(() => {
    const rows = videos.map((video) => ({
      id: video.id,
      title: video.filename,
      date: video.upload_date,
      thumbSrc: videoThumb(video),
      thumbAspect: knownAspect(video.source_display_aspect),
    }));
    const q = query.trim().toLocaleLowerCase();
    const filtered = q ? rows.filter((row) => row.title.toLocaleLowerCase().includes(q)) : rows;
    return [...filtered].sort((a, b) => {
      if (sort === "title") return titleKey(a.title).localeCompare(titleKey(b.title));
      const delta = a.date.localeCompare(b.date);
      return sort === "oldest" ? delta : -delta;
    });
  }, [videos, query, sort]);

  const imageItems = useMemo(() => {
    const rows = images.map((image) => ({
      id: image.id,
      title: image.filename,
      date: image.created_at,
      thumbSrc: image.original_url,
      thumbAspect: knownAspectFromDimensions(image.width, image.height),
    }));
    const q = query.trim().toLocaleLowerCase();
    const filtered = q ? rows.filter((row) => row.title.toLocaleLowerCase().includes(q)) : rows;
    return [...filtered].sort((a, b) => {
      if (sort === "title") return titleKey(a.title).localeCompare(titleKey(b.title));
      const delta = a.date.localeCompare(b.date);
      return sort === "oldest" ? delta : -delta;
    });
  }, [images, query, sort]);

  const mediaReady = initialized && !profileLoading && !videosLoading && !imagesLoading;
  const availableTabs = useMemo(() => {
    const next: ProfileTab[] = [];
    if (!mediaReady || videos.length > 0 || videosError) next.push("videos");
    if (images.length > 0 || imagesError) next.push("images");
    if (next.length === 0) next.push("videos");
    return next;
  }, [mediaReady, videos.length, images.length, videosError, imagesError]);

  useEffect(() => {
    if (!availableTabs.includes(tab)) setTab(availableTabs[0] ?? "videos");
  }, [availableTabs, tab]);

  const activeItems = tab === "images" ? imageItems : videoItems;
  const totalPages = Math.max(1, Math.ceil(activeItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = activeItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const mediaLoading = tab === "images" ? imagesLoading : videosLoading;
  const mediaError = tab === "images" ? imagesError : videosError;

  useEffect(() => {
    setPage(1);
  }, [tab, query, sort]);

  if (!initialized || profileLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <p className={styles.empty}>Loading…</p>
        </div>
      </div>
    );
  }

  if (!isOwner) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <p className={styles.empty}>This profile isn&apos;t available.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div className={styles.container}>
          <div className={styles.headGrid}>
            <ArtistPhoto name={displayName} size={140} className={styles.photo} />
            <div className={styles.text}>
              <div className={styles.nameRow}>
                <h1 className={styles.name}>{displayName}</h1>
                <IdCheckedPill />
              </div>
              <div className={styles.tabs} role="tablist" aria-label="Profile sections">
                {availableTabs.map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={tab === key}
                    className={`${styles.tab} ${tab === key ? styles.tabOn : ""}`}
                    onClick={() => {
                      setTab(key);
                      setQuery("");
                    }}
                  >
                    {key === "videos" ? "Videos" : "Images"}
                  </button>
                ))}
              </div>
            </div>
            <div className={styles.actions}>
              <div className={styles.actionRow}>
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnPrimary}`}
                  onClick={() => setPreviewNote(true)}
                >
                  Subscribe
                </button>
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnGhost}`}
                  onClick={() => setPreviewNote(true)}
                >
                  Share profile
                </button>
              </div>
              {isOwner ? (
                <Link
                  href="/artists/profile/edit"
                  className={`${styles.btn} ${styles.btnGhost} ${styles.editBtn}`}
                >
                  Edit profile
                </Link>
              ) : null}
              {previewNote ? (
                <p className={styles.previewNote} role="status">
                  Preview: not live yet
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <section className={styles.section}>
        <div className={styles.container}>
          <div className={styles.tools}>
            <label className={styles.search}>
              <span className={styles.visuallyHidden}>{`Search ${first}'s work`}</span>
              <SaivdMark size={16} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${first}'s work`}
                autoComplete="off"
              />
            </label>
            <label>
              <span className={styles.visuallyHidden}>Sort</span>
              <select
                className={styles.select}
                value={sort}
                onChange={(e) => setSort(e.target.value as SortOption)}
                aria-label="Sort"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="title">Title A to Z</option>
              </select>
            </label>
          </div>

          {activeItems.length > PAGE_SIZE ? (
            <div className={styles.pager} role="navigation" aria-label="Profile pages">
              <span>
                {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, activeItems.length)} of{" "}
                {activeItems.length} {tab === "images" ? "images" : "videos"}
              </span>
              <button
                type="button"
                className={styles.pagerBtn}
                disabled={safePage <= 1}
                aria-label="Previous page"
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                <ChevronLeftIcon className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                className={styles.pagerBtn}
                disabled={safePage >= totalPages}
                aria-label="Next page"
                onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
              >
                <ChevronRightIcon className="size-4" aria-hidden />
              </button>
            </div>
          ) : null}

          {mediaLoading || !mediaReady ? (
            <p className={styles.loading}>Loading…</p>
          ) : mediaError ? (
            <p className={styles.empty}>{mediaError}</p>
          ) : paged.length === 0 ? (
            <div className={styles.empty}>
              {query.trim() ? (
                <>
                  <span>Nothing matches.</span>{" "}
                  <button type="button" className={styles.textBtn} onClick={() => setQuery("")}>
                    Clear search
                  </button>
                </>
              ) : (
                <span>{tab === "images" ? "No images registered yet." : "No videos registered yet."}</span>
              )}
            </div>
          ) : (
            <div className={styles.grid}>
              {paged.map((item) => (
                <ProfileTile
                  key={item.id}
                  href={tab === "images" ? `/i/${item.id}` : `/v/${item.id}`}
                  title={item.title}
                  thumbSrc={item.thumbSrc}
                  thumbAspect={item.thumbAspect}
                  kind={tab === "images" ? "image" : "video"}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className={styles.pitch}>
        <div className={`${styles.container} ${styles.pitchInner}`}>
          <div>
            <p className={styles.pitchTitle}>Make work of your own?</p>
            <p className={styles.pitchBody}>
              Register it on Saivd before you post it.
            </p>
          </div>
          <Link href="/artists" className={styles.pitchLink}>
            Join as an artist →
          </Link>
        </div>
      </section>
    </div>
  );
}
