"use client";

import {useEffect, useMemo, useRef, useState} from "react";
import Link from "next/link";
import {useAuth} from "@/contexts/AuthContext";
import {useProfile} from "@/contexts/ProfileContext";
import {useImages, type ImageRecord} from "@/hooks/useImages";
import {useVideos} from "@/hooks/useVideos";
import type {Video} from "@/components/video/VideoGrid";
import {useLibraryData} from "@/components/library/LibraryData";
import {ArtistPhoto} from "./ArtistPhoto";
import {ProfileHeadActions} from "./ProfileHeadActions";
import {SaivdMark} from "./SaivdWordmark";
import styles from "./artist-profile.module.css";
import {displayFileName} from "@/lib/utils";
import {knownAspectFromDimensions, useThumbAspect} from "./libraryThumbAspect";

const PAGE_SIZES = [10, 20, 50] as const;
type PageSize = (typeof PAGE_SIZES)[number];
type ProfileTab = "videos" | "images" | "about";
type SortOption = "newest" | "oldest" | "title";

type SocialLink = {
  key: string;
  label: string;
  href: string;
  icon: "instagram" | "youtube" | "tiktok" | "globe";
};

type WorkTile = {
  id: string;
  kind: "video" | "image";
  title: string;
  thumbSrc: string | null;
  thumbAspect: number | null;
  durationLabel: string | null;
  sortDate: string;
};

type VideoExtras = Video & {
  title?: string | null;
  duration?: number | null;
};

type ImageExtras = ImageRecord & {
  title?: string | null;
  width?: number | null;
  height?: number | null;
};

function trimUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function profileText(profile: object | null, key: string): string | null {
  if (!profile || !(key in profile)) return null;
  const value = (profile as Record<string, unknown>)[key];
  return typeof value === "string" ? trimUrl(value) : null;
}

function firstNameFrom(displayName: string): string {
  return displayName.trim().split(/\s+/).filter(Boolean)[0] || displayName;
}

function firstSentence(bio: string | null): string | null {
  if (!bio) return null;
  const cleaned = bio.replace(/\s+/g, " ").trim();
  if (!cleaned) return null;
  const endPunct = /[.!?](?=\s+|$)/g;
  let match: RegExpExecArray | null;
  while ((match = endPunct.exec(cleaned)) !== null) {
    const i = match.index;
    const prev = i > 0 ? cleaned[i - 1] : "";
    const beforePrev = i > 1 ? cleaned[i - 2] : " ";
    if (/[A-Za-z]/.test(prev) && !/[A-Za-z]/.test(beforePrev)) continue;
    const sentence = cleaned.slice(0, i + 1).trim();
    if (sentence.length < 12) continue;
    return sentence.length > 280 ? `${sentence.slice(0, 277).trimEnd()}…` : sentence;
  }
  if (cleaned.length <= 160) return cleaned;
  return `${cleaned.slice(0, 157).trimEnd()}…`;
}

function restOfBio(bio: string, lead: string): string {
  const full = bio.replace(/\s+/g, " ").trim();
  if (full.startsWith(lead)) return full.slice(lead.length).trim();
  return full === lead ? "" : full;
}

function displayTitle(item: {filename: string; title?: string | null}): string {
  const fromField = item.title?.trim();
  if (fromField) return displayFileName(fromField);
  return displayFileName(item.filename);
}

function titleSortKey(title: string): string {
  return title.trim().toLocaleLowerCase();
}

function formatDurationSeconds(seconds: number | null | undefined): string | null {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return null;
  const total = Math.round(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const mins = m % 60;
    return `${h}:${String(mins).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

function videoThumb(video: Video): string | null {
  if (video.processed_thumbnail_url) return video.processed_thumbnail_url;
  if (video.preview_thumbnail_data) return video.preview_thumbnail_data;
  if (
    video.original_thumbnail_url &&
    !video.original_thumbnail_url.includes("placeholder-video-thumbnail")
  ) {
    return video.original_thumbnail_url;
  }
  return null;
}

function imageThumb(image: ImageRecord): string | null {
  return image.processed_url || image.original_url || null;
}

function ProfileWorkTile({tile}: {tile: WorkTile}) {
  const imageTile = tile.kind === "image";
  const thumb = useThumbAspect(imageTile ? tile.thumbAspect : null);
  return (
    <Link
      href={imageTile ? `/i/${tile.id}` : `/v/${tile.id}`}
      className={styles.tile}
      aria-label={imageTile ? `Open image ${tile.title}` : `Open video ${tile.title}`}
    >
      <span
        className={imageTile ? `${styles.thumb} ${styles.thumbNatural}` : styles.thumb}
        style={imageTile ? thumb.style : undefined}
      >
        {tile.thumbSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={tile.thumbSrc} alt="" onLoad={imageTile ? thumb.onImgLoad : undefined} />
        ) : null}
        <span className={styles.kind} aria-hidden="true">
          {tile.kind === "video" ? <PlayKindIcon /> : <ImageKindIcon />}
        </span>
        {tile.durationLabel ? <span className={styles.dur}>{tile.durationLabel}</span> : null}
      </span>
      <span className={styles.tileTitle}>{tile.title}</span>
    </Link>
  );
}

function IdCheckMark() {
  return (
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
  );
}

function IdCheckedPreviewPill() {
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
        <IdCheckMark />
        ID checked
        <span className={styles.idInfo} aria-hidden="true">
          i
        </span>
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

function PlayKindIcon() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
      <path d="M5 3v10l8.5-5z" fill="#FFFFFF" />
    </svg>
  );
}

function ImageKindIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <rect x="2" y="3" width="12" height="10" rx="1.5" fill="none" stroke="#fff" strokeWidth="1.5" />
      <path
        d="M3.5 11.5l3-3 2 2 1.5-1.5 2.5 2.5"
        fill="none"
        stroke="#fff"
        strokeWidth="1.3"
      />
    </svg>
  );
}

function PlatformIcon({kind}: {kind: SocialLink["icon"]}) {
  if (kind === "instagram") {
    return (
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
        <rect x="2" y="2" width="12" height="12" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="8" cy="8" r="2.8" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="11.6" cy="4.4" r="0.9" fill="currentColor" />
      </svg>
    );
  }
  if (kind === "youtube") {
    return (
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
        <rect x="1" y="3.2" width="14" height="9.6" rx="3" fill="currentColor" />
        <path d="M6.6 5.7v4.6L10.6 8z" fill="#0f2e3f" />
      </svg>
    );
  }
  if (kind === "tiktok") {
    return (
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
        <path
          d="M8.6 1.5h2.2c.2 1.7 1.3 2.9 3 3.1v2.2c-1.1 0-2.1-.3-3-.9v4.4a3.6 3.6 0 1 1-3.6-3.6h.4v2.3h-.4a1.3 1.3 0 1 0 1.4 1.3V1.5z"
          fill="currentColor"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <ellipse cx="8" cy="8" rx="2.6" ry="6" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M2 8h12" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

function ProfilePagination({
  page,
  totalPages,
  total,
  pageSize,
  itemLabel,
  itemLabelPlural,
  disabled,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize: PageSize;
  itemLabel: string;
  itemLabelPlural: string;
  disabled?: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: PageSize) => void;
}) {
  if (total <= 0) return null;
  const safeTotalPages = Math.max(1, totalPages || 1);
  const safePage = Math.min(Math.max(1, page), safeTotalPages);
  const rangeStart = (safePage - 1) * pageSize + 1;
  const rangeEnd = Math.min(safePage * pageSize, total);
  const label = total === 1 ? itemLabel : itemLabelPlural;

  return (
    <div className={styles.pager} role="navigation" aria-label="Profile pages">
      <div className={styles.pagerMeta}>
        <span>
          {rangeStart}–{rangeEnd} of {total} {label}
        </span>
        <label>
          <span className={styles.visuallyHidden}>Items per page</span>
          <select
            className={styles.pagerSizeSelect}
            value={pageSize}
            disabled={disabled}
            aria-label="Items per page"
            title="Items per page"
            onChange={(e) => onPageSizeChange(Number(e.target.value) as PageSize)}
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size} per page
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={styles.pagerNav}>
        <button
          type="button"
          className={styles.pagerBtn}
          disabled={disabled || safePage <= 1}
          aria-label="Previous page"
          onClick={() => onPageChange(safePage - 1)}
        >
          <span aria-hidden="true">‹</span>
        </button>
        <button
          type="button"
          className={styles.pagerBtn}
          disabled={disabled || safePage >= safeTotalPages}
          aria-label="Next page"
          onClick={() => onPageChange(safePage + 1)}
        >
          <span aria-hidden="true">›</span>
        </button>
      </div>
    </div>
  );
}

export function ArtistProfile({handle}: {handle: string}) {
  const {user} = useAuth();
  const {profile, loading: profileLoading, initialized} = useProfile();
  const libraryData = useLibraryData();
  const ownerId = profile?.id ?? user?.id ?? null;
  const isOwner = Boolean(ownerId && (handle === ownerId || handle === "me"));
  const libraryVideoIds = useMemo(() => {
    const ids = new Set<string>();
    for (const item of libraryData?.items ?? []) {
      if (item.videoId) ids.add(item.videoId);
    }
    return ids;
  }, [libraryData?.items]);
  const libraryImageIds = useMemo(() => {
    const ids = new Set<string>();
    for (const item of libraryData?.items ?? []) {
      if (item.imageId) ids.add(item.imageId);
    }
    return ids;
  }, [libraryData?.items]);

  const [tab, setTab] = useState<ProfileTab>("videos");
  const [pageSize, setPageSize] = useState<PageSize>(20);
  const [videoPage, setVideoPage] = useState(1);
  const [imagePage, setImagePage] = useState(1);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortOption>("newest");
  const [previewNote, setPreviewNote] = useState(false);
  const [sawVideosLoad, setSawVideosLoad] = useState(false);
  const [sawImagesLoad, setSawImagesLoad] = useState(false);
  const manualTab = useRef(false);

  const videoSortOrder = sort === "oldest" ? "asc" : "desc";
  const {
    videos,
    isLoading: videosLoading,
    error: videosError,
  } = useVideos({
    page: 1,
    limit: 100,
    sortBy: "upload_date",
    sortOrder: videoSortOrder,
  });
  const {
    images,
    isLoading: imagesLoading,
    error: imagesError,
  } = useImages({page: 1, limit: 100});

  const displayName = profile?.display_name?.trim() || profile?.email?.trim() || "Artist";
  const first = firstNameFrom(displayName);
  const avatarSrc = profileText(profile, "avatar_url") || profileText(profile, "photo");
  const bio = profileText(profile, "bio");
  const shortBio = firstSentence(bio);
  const aboutRest = bio && shortBio ? restOfBio(bio, shortBio) : "";
  const showAboutTab = Boolean(bio && shortBio && aboutRest.length > 0);
  const website = profileText(profile, "website_url");

  const socials = useMemo(() => {
    const links: SocialLink[] = [];
    const pairs: {key: string; label: string; href: string | null; icon: SocialLink["icon"]}[] = [
      {key: "instagram", label: "Instagram", href: profileText(profile, "instagram_url"), icon: "instagram"},
      {key: "youtube", label: "YouTube", href: profileText(profile, "youtube_url"), icon: "youtube"},
      {key: "tiktok", label: "TikTok", href: profileText(profile, "tiktok_url"), icon: "tiktok"},
      {key: "x", label: "X", href: profileText(profile, "twitter_url"), icon: "globe"},
      {key: "facebook", label: "Facebook", href: profileText(profile, "facebook_url"), icon: "globe"},
    ];
    for (const pair of pairs) {
      if (pair.href) links.push({key: pair.key, label: pair.label, href: pair.href, icon: pair.icon});
    }
    if (website) links.push({key: "website", label: "Website", href: website, icon: "globe"});
    return links;
  }, [profile, website]);

  const videoTiles = useMemo((): WorkTile[] => {
    const mapped = videos
      .filter((video) => libraryVideoIds.has(video.id))
      .map((video) => {
        const extras = video as VideoExtras;
        return {
          id: video.id,
          kind: "video" as const,
          title: displayTitle(extras),
          thumbSrc: videoThumb(video),
          thumbAspect: null,
          durationLabel: formatDurationSeconds(extras.duration),
          sortDate: video.upload_date || "",
        };
      });
    if (sort === "title") {
      return [...mapped].sort((a, b) => titleSortKey(a.title).localeCompare(titleSortKey(b.title)));
    }
    return mapped;
  }, [videos, sort, libraryVideoIds]);

  const imageTiles = useMemo((): WorkTile[] => {
    let mapped = images
      .filter((image) => libraryImageIds.has(image.id))
      .map((image) => {
        const extras = image as ImageExtras;
        return {
          id: image.id,
          kind: "image" as const,
          title: displayTitle(extras),
          thumbSrc: imageThumb(image),
          thumbAspect: knownAspectFromDimensions(extras.width, extras.height),
          durationLabel: null,
          sortDate: image.created_at || "",
        };
      });
    if (sort === "title") {
      mapped = [...mapped].sort((a, b) => titleSortKey(a.title).localeCompare(titleSortKey(b.title)));
    } else if (sort === "oldest") {
      mapped = [...mapped].sort((a, b) => a.sortDate.localeCompare(b.sortDate));
    } else {
      mapped = [...mapped].sort((a, b) => b.sortDate.localeCompare(a.sortDate));
    }
    return mapped;
  }, [images, sort, libraryImageIds]);

  const videoTotal = videoTiles.length;
  const imageTotal = imageTiles.length;

  const availableTabs = useMemo(() => {
    const next: ProfileTab[] = [];
    if (videoTotal > 0 || videosLoading || videosError) next.push("videos");
    if (imageTotal > 0 || imagesLoading || imagesError) next.push("images");
    if (showAboutTab) next.push("about");
    if (next.length === 0) next.push("videos");
    return next;
  }, [videoTotal, imageTotal, videosLoading, imagesLoading, videosError, imagesError, showAboutTab]);

  useEffect(() => {
    if (videosLoading) setSawVideosLoad(true);
  }, [videosLoading]);
  useEffect(() => {
    if (imagesLoading) setSawImagesLoad(true);
  }, [imagesLoading]);

  useEffect(() => {
    manualTab.current = false;
  }, [handle]);

  const libraryReady = Boolean(libraryData?.loaded);
  const mediaSettled =
    initialized &&
    !profileLoading &&
    !videosLoading &&
    !imagesLoading &&
    libraryReady &&
    sawVideosLoad &&
    sawImagesLoad;

  useEffect(() => {
    if (!mediaSettled) return;
    if (manualTab.current) {
      if (!availableTabs.includes(tab)) setTab(availableTabs[0] ?? "videos");
      return;
    }
    setTab(availableTabs[0] ?? "videos");
  }, [mediaSettled, availableTabs, tab]);

  const activeTiles = tab === "images" ? imageTiles : videoTiles;
  const searchedTiles = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    if (!q) return activeTiles;
    return activeTiles.filter((tile) => tile.title.toLocaleLowerCase().includes(q));
  }, [activeTiles, query]);
  const activeTotal = searchedTiles.length;
  const activePage = tab === "images" ? imagePage : videoPage;
  const activeTotalPages = Math.max(1, Math.ceil(activeTotal / pageSize));
  const filteredTiles = useMemo(() => {
    const start = (activePage - 1) * pageSize;
    return searchedTiles.slice(start, start + pageSize);
  }, [searchedTiles, activePage, pageSize]);

  useEffect(() => {
    const maxVideoPage = Math.max(1, Math.ceil(videoTotal / pageSize));
    if (videoPage > maxVideoPage) setVideoPage(maxVideoPage);
  }, [videoPage, videoTotal, pageSize]);
  useEffect(() => {
    const maxImagePage = Math.max(1, Math.ceil(imageTotal / pageSize));
    if (imagePage > maxImagePage) setImagePage(maxImagePage);
  }, [imagePage, imageTotal, pageSize]);

  const mediaLoading = (tab === "images" ? imagesLoading : videosLoading) || !libraryReady;
  const mediaError = (tab === "images" ? imagesError : videosError) || libraryData?.error || null;

  const selectTab = (next: ProfileTab) => {
    manualTab.current = true;
    setTab(next);
    setQuery("");
  };

  const handlePageSizeChange = (next: PageSize) => {
    setPageSize(next);
    setVideoPage(1);
    setImagePage(1);
  };

  const handlePageChange = (next: number) => {
    if (tab === "images") setImagePage(next);
    else setVideoPage(next);
  };

  if (!initialized || profileLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <p className={styles.loading}>Loading…</p>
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
            <ArtistPhoto name={displayName} src={avatarSrc} size={112} className={styles.photo} />

            <div className={styles.text}>
              <div className={styles.nameRow}>
                <h1 className={styles.name}>{displayName}</h1>
                <IdCheckedPreviewPill />
              </div>
              {shortBio ? <p className={styles.bio}>{shortBio}</p> : null}
            </div>

            <div className={styles.actions}>
              <ProfileHeadActions
                isOwner={isOwner}
                artistName={displayName}
                artistId={ownerId ?? ""}
                previewNote={previewNote}
                onShare={() => setPreviewNote(true)}
              />
              {socials.length > 0 ? (
                <div className={styles.visitWrap}>
                  <span className={styles.visit}>{`Visit ${first} on`}</span>
                  <div className={styles.links}>
                    {socials.map((link) => (
                      <a
                        key={link.key}
                        href={link.href}
                        className={styles.iconBtn}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={link.label}
                        title={link.label}
                      >
                        <PlatformIcon kind={link.icon} />
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <section className={styles.section}>
        <div className={styles.container}>
          <div className={styles.workHead}>
            <div className={styles.tabs} role="tablist" aria-label="Profile sections">
              {availableTabs.map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  className={`${styles.tab} ${tab === key ? styles.tabOn : ""}`}
                  onClick={() => selectTab(key)}
                >
                  {key === "videos" ? "Videos" : key === "images" ? "Images" : "About"}
                </button>
              ))}
            </div>
            {tab !== "about" ? (
              <div className={styles.workControls}>
                <div className={styles.tools}>
                  <label className={styles.search}>
                    <span className={styles.visuallyHidden}>{`Search ${first}'s work`}</span>
                    <SaivdMark className={styles.searchIcon} size={18} />
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setVideoPage(1);
                        setImagePage(1);
                      }}
                      placeholder={`Search ${first}'s work`}
                      autoComplete="off"
                    />
                  </label>
                  <label>
                    <span className={styles.visuallyHidden}>Sort</span>
                    <select
                      className={styles.select}
                      value={sort}
                      onChange={(e) => {
                        setSort(e.target.value as SortOption);
                        setVideoPage(1);
                        setImagePage(1);
                      }}
                      aria-label="Sort"
                    >
                      <option value="newest">Newest first</option>
                      <option value="oldest">Oldest first</option>
                      <option value="title">Title A to Z</option>
                    </select>
                  </label>
                </div>
                {activeTotalPages > 1 ? (
                  <ProfilePagination
                    page={activePage}
                    totalPages={activeTotalPages}
                    total={activeTotal}
                    pageSize={pageSize}
                    itemLabel={tab === "images" ? "image" : "video"}
                    itemLabelPlural={tab === "images" ? "images" : "videos"}
                    disabled={mediaLoading}
                    onPageChange={handlePageChange}
                    onPageSizeChange={handlePageSizeChange}
                  />
                ) : null}
              </div>
            ) : null}
          </div>
          {tab === "about" && bio && shortBio ? (
            <div className={styles.about}>
              <p className={styles.eyebrow}>{`About ${first}`}</p>
              <p className={styles.quote}>{shortBio}</p>
              {aboutRest ? <p className={styles.lede}>{aboutRest}</p> : null}
              <p className={styles.note}>{`In ${first}'s own words. Saivd doesn't check what's written here.`}</p>
            </div>
          ) : (
            <>
              {profileLoading || mediaLoading || !mediaSettled ? (
                <p className={styles.loading}>Loading…</p>
              ) : mediaError ? (
                <p className={styles.empty}>{mediaError}</p>
              ) : filteredTiles.length === 0 ? (
                <div className={styles.empty}>
                  {query.trim() ? (
                    <>
                      <span>Nothing matches.</span>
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
                  {filteredTiles.map((tile) => (
                    <ProfileWorkTile key={`${tile.kind}-${tile.id}`} tile={tile} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <section className={styles.pitch}>
        <div className={styles.container}>
          <div className={styles.pitchInner}>
            <div>
              <p className={styles.pitchTitle}>Make work of your own?</p>
              <p className={styles.pitchBody}>
                Bind it on Saivd before you post it. Your name and the date are bound to the exact file.
              </p>
            </div>
            <a
              href="mailto:andrew@saivd.io?subject=Joining%20Saivd%20for%20Artists"
              className={styles.pitchLink}
            >
              Join as an artist →
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
