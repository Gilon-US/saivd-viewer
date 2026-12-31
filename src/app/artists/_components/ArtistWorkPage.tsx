"use client";

import {FormEvent, useEffect, useMemo, useRef, useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import QRCode from "qrcode";
import {useAuth} from "@/contexts/AuthContext";
import {useProfile} from "@/contexts/ProfileContext";
import {useImageActions} from "@/hooks/useImageActions";
import {useImages, type ImageRecord} from "@/hooks/useImages";
import {useLicenses, type LicenseRow} from "@/hooks/useLicenses";
import {useVideos} from "@/hooks/useVideos";
import {useVideoActions} from "@/hooks/useVideoActions";
import {VideoPlayer} from "@/components/video/VideoPlayer";
import type {Video} from "@/components/video/VideoGrid";
import {LimeButton, OutlineButton} from "./ArtistButton";
import {ArtistEyebrow} from "./ArtistEyebrow";
import {PreviewLine} from "./PreviewLine";
import {SaivdStamp} from "./SaivdStamp";
import styles from "./artist-work.module.css";
import {displayFileName} from "@/lib/utils";
import {knownAspect, positiveAspect} from "./libraryThumbAspect";

const FETCH_LIMIT = 100;

type WorkKind = "video" | "image";
type SizedImage = ImageRecord & {width?: number | null; height?: number | null};
type TitledVideo = Video & {title?: string | null};

function workTitle(item: {filename?: string | null; title?: string | null} | null | undefined) {
  const fromField = item?.title?.trim();
  if (fromField) return displayFileName(fromField);
  return displayFileName(item?.filename);
}

function escapeAttr(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function embedAspectRatio(value: number | null | undefined) {
  const known = knownAspect(value);
  return known == null ? "16/9" : String(known);
}

function videoEmbedSnippet(opts: {
  id: string;
  title: string;
  artist: string;
  aspect: number | null | undefined;
}) {
  const ratio = embedAspectRatio(opts.aspect);
  const iframeTitle = escapeAttr(`${opts.title} by ${opts.artist} on Saivd`);
  return (
    `<div style="position:relative;width:100%;aspect-ratio:${ratio};overflow:hidden;">\n` +
    `  <iframe src="https://viewer.saivd.io/embed/${opts.id}"\n` +
    `          title="${iframeTitle}"\n` +
    `          style="position:absolute;inset:0;width:100%;height:100%;border:0;"\n` +
    `          scrolling="no"\n` +
    `          allow="autoplay; fullscreen; picture-in-picture"\n` +
    `          allowfullscreen\n` +
    `          referrerpolicy="strict-origin-when-cross-origin"></iframe>\n` +
    `</div>`
  );
}

function formatSealDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const day = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "America/Los_Angeles",
  });
  const time = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Los_Angeles",
    timeZoneName: "short",
  });
  return `${day} · ${time}`;
}

function formatLimitDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "America/Los_Angeles",
  });
}

function licenseStateLabel(state: string) {
  if (state === "revoked") return "Revoked";
  if (state === "expired") return "Ended";
  if (state === "not_started") return "Not started yet";
  return "Open";
}

function licenseLimitLine(license: LicenseRow) {
  const ends = license.endsAt ? `Ends ${formatLimitDate(license.endsAt)}` : "No end date";
  const views =
    license.maxViews == null
      ? `${license.viewsUsed} views so far · no view limit`
      : `${license.viewsUsed} of ${license.maxViews} views`;
  return `${ends} · ${views}`;
}

function useOwnedVideo(id: string) {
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

  const video = useMemo(() => all.find((item) => item.id === id) ?? null, [all, id]);
  return {video, isLoading: !ready, error};
}

function useOwnedImage(id: string) {
  const [page, setPage] = useState(1);
  const {images, isLoading, error, pagination, deleteImage} = useImages({page, limit: FETCH_LIMIT});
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

  const image = useMemo(() => all.find((item) => item.id === id) ?? null, [all, id]);
  return {image, isLoading: !ready, error, deleteImage};
}

export function ArtistWorkPage({kind, id}: {kind: WorkKind; id: string}) {
  const router = useRouter();
  const {user} = useAuth();
  const {profile, loading: profileLoading, initialized} = useProfile();
  const videoState = useOwnedVideo(kind === "video" ? id : "");
  const imageState = useOwnedImage(kind === "image" ? id : "");
  const licenseState = useLicenses(kind, id);
  const libraryHref = kind === "image" ? "/artists/images" : "/artists/videos";
  const videoActions = useVideoActions({onRefresh: () => router.push("/artists/videos")});
  const imageActions = useImageActions({
    onRefresh: () => router.push("/artists/images"),
    onDelete: imageState.deleteImage,
  });
  const startedPlay = useRef(false);

  const [qrSrc, setQrSrc] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [embedCopied, setEmbedCopied] = useState(false);
  const [copiedLicenseId, setCopiedLicenseId] = useState<string | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkPreview, setLinkPreview] = useState(false);
  const [revokePreviewId, setRevokePreviewId] = useState<string | null>(null);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [playerExpanded, setPlayerExpanded] = useState(false);

  const artist =
    profile?.display_name?.trim() || profile?.email?.trim() || user?.email?.trim() || "Artist";
  const validationPath = kind === "image" ? `/i/${id}` : `/v/${id}`;

  const titledVideo = videoState.video as TitledVideo | null;
  const title = displayFileName(kind === "video" ? videoState.video?.filename : imageState.image?.filename);
  const snippetTitle =
    kind === "video" ? workTitle(titledVideo) : workTitle(imageState.image);
  const sealedAt = kind === "video" ? videoState.video?.upload_date : imageState.image?.created_at;
  const loading =
    !initialized ||
    profileLoading ||
    (kind === "video" ? videoState.isLoading : imageState.isLoading);
  const missing =
    !loading && (kind === "video" ? !videoState.video : !imageState.image);
  const loadError = kind === "video" ? videoState.error : imageState.error;

  useEffect(() => {
    if (kind !== "video" || !videoState.video || startedPlay.current) return;
    startedPlay.current = true;
    void videoActions.handleVideoClick(videoState.video);
  }, [kind, videoActions, videoState.video]);

  useEffect(() => {
    if (!id || typeof window === "undefined") return;
    const url = `${window.location.origin}${validationPath}`;
    let cancelled = false;
    void QRCode.toDataURL(url, {margin: 1, width: 256}).then((dataUrl) => {
      if (!cancelled) setQrSrc(dataUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [id, validationPath]);

  const copyShare = async () => {
    const url = `${window.location.origin}${validationPath}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const copyEmbed = async () => {
    if (kind !== "video" || !titledVideo) return;
    const snippet = videoEmbedSnippet({
      id,
      title: snippetTitle,
      artist,
      aspect: titledVideo.source_display_aspect,
    });
    try {
      await navigator.clipboard.writeText(snippet);
      setEmbedCopied(true);
    } catch {
      setEmbedCopied(false);
    }
  };

  useEffect(() => {
    if (!embedCopied) return;
    const timer = window.setTimeout(() => setEmbedCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [embedCopied]);

  const onMakeLink = (event: FormEvent) => {
    event.preventDefault();
    setLinkPreview(true);
  };

  const copyLicense = async (license: LicenseRow) => {
    try {
      await navigator.clipboard.writeText(license.link);
      setCopiedLicenseId(license.id);
    } catch {
      setCopiedLicenseId(null);
    }
  };

  const openRemove = () => {
    setRemoveOpen(true);
    if (kind === "video" && videoState.video) videoActions.handleDeleteClick(videoState.video);
    if (kind === "image" && imageState.image) imageActions.handleDeleteClick(imageState.image);
  };

  const keepWork = () => {
    videoActions.handleDeleteCancel();
    imageActions.handleDeleteCancel();
    setRemoveOpen(false);
  };

  const confirmRemove = () => {
    if (kind === "video") void videoActions.handleDeleteConfirm();
    else void imageActions.handleDeleteConfirm();
  };

  const removing =
    kind === "video" ? videoActions.deleteDialog.isDeleting : imageActions.deleteDialog.isDeleting;

  if (!user && initialized) {
    return (
      <div className={styles.page}>
        <p className={styles.empty}>This work page isn&apos;t available.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className={styles.page}>
        <p className={styles.empty}>Loading…</p>
      </div>
    );
  }

  if (loadError || missing || !title || !sealedAt) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <p className={styles.empty}>
            We couldn&apos;t find this registration record.{" "}
            <Link href={libraryHref}>Back to Library</Link>
          </p>
        </div>
      </div>
    );
  }

  const sealDate = formatSealDate(sealedAt);
  const validationUrl =
    typeof window !== "undefined" ? `${window.location.origin}${validationPath}` : validationPath;

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div className={styles.container}>
          <ArtistEyebrow tone="dark">On record with Saivd</ArtistEyebrow>
          <p className={styles.crumb}>
            <Link href={libraryHref}>Library</Link>
            {" / "}
            {title}
          </p>
          <div className={styles.headRow}>
            <span className={styles.stampDesktop}>
              <SaivdStamp size={96} />
            </span>
            <span className={styles.stampPhone}>
              <SaivdStamp size={72} />
            </span>
            <div className={styles.headText}>
              <h1 className={styles.title}>{title}</h1>
              <p className={styles.seal}>Sealed by {artist} on {sealDate}</p>
              <p className={styles.seal}>Exact match to the sealed original</p>
              <p className={styles.seal}>On record with Saivd since {sealDate}</p>
            </div>
          </div>
        </div>
      </header>

      <div className={`${styles.container} ${styles.body}`}>
        <section>
          {kind === "video" ? (
            <div
              className={`${styles.playerBlock} ${playerExpanded ? styles.playerBlockExpanded : ""}`}
              style={{
                ["--work-video-ar" as string]: String(
                  positiveAspect(
                    knownAspect(videoActions.videoPlayer.displayAspectRatio) ??
                      knownAspect(videoState.video?.source_display_aspect),
                  ),
                ),
              }}
            >
              <div
                className={`${styles.stage} ${styles.stageVideo} ${playerExpanded ? styles.stageVideoExpanded : ""}`}
              >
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
                    embedded
                  />
                ) : (
                  <p className={styles.empty}>Loading…</p>
                )}
              </div>
              <div className={styles.playerExpandRow}>
                <OutlineButton type="button" onClick={() => setPlayerExpanded((open) => !open)}>
                  {playerExpanded ? "Shrink" : "Expand"}
                </OutlineButton>
              </div>
            </div>
          ) : (
            <div className={`${styles.stage} ${styles.stageImage}`}>
              {imageState.image?.original_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imageState.image.original_url} alt={title} />
              ) : (
                <p className={styles.empty}>No preview</p>
              )}
            </div>
          )}
          <p className={styles.credit}>
            {kind === "image" ? "Photo" : "Video"}: {artist} / Saivd · Details
          </p>
        </section>

        <section className={styles.shareRow}>
          {qrSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={styles.qr} src={qrSrc} alt={`QR code for ${title}`} />
          ) : (
            <div className={styles.qr} aria-hidden="true" />
          )}
          <div className={styles.shareCopy}>
            <div className={styles.shareActions}>
              <OutlineButton type="button" onClick={() => void copyShare()}>
                {copied ? "Link copied" : "Share"}
              </OutlineButton>
              {kind === "video" ? (
                <OutlineButton type="button" onClick={() => void copyEmbed()}>
                  {embedCopied ? "Copied" : "Copy embed"}
                </OutlineButton>
              ) : null}
            </div>
            <p className={styles.shareUrl}>{validationUrl}</p>
          </div>
        </section>

        <section className={styles.card}>
          <ArtistEyebrow className={styles.cardEyebrow}>Seal record</ArtistEyebrow>
          <dl className={styles.facts}>
            <div className={styles.fact}>
              <dt>Sealed by</dt>
              <dd>{artist}</dd>
            </div>
            <div className={styles.fact}>
              <dt>Sealed on</dt>
              <dd>{sealDate}</dd>
            </div>
            <div className={styles.fact}>
              <dt>File</dt>
              <dd>{title}</dd>
            </div>
            <div className={styles.fact}>
              <dt>Record ID</dt>
              <dd className={styles.mono}>{id}</dd>
            </div>
          </dl>
          <p className={styles.scope}>
            What plays here is the file {artist} sealed. Copies posted elsewhere aren&apos;t checked.
          </p>
        </section>

        <section className={styles.card}>
          <ArtistEyebrow className={styles.cardEyebrow}>Links to this piece</ArtistEyebrow>
          {licenseState.error ? <p className={styles.placeholder}>{licenseState.error}</p> : null}
          {licenseState.licenses.length === 0 && !licenseState.error ? (
            <p className={styles.placeholder}>No links to this piece yet.</p>
          ) : null}
          {licenseState.licenses.length > 0 ? (
            <ul className={styles.licenseList}>
              {licenseState.licenses.map((license) => (
                <li key={license.id} className={styles.licenseRow}>
                  <p className={styles.licenseTitle}>{license.label?.trim() || "Link"}</p>
                  <p className={styles.licenseMeta}>{licenseLimitLine(license)}</p>
                  <p className={styles.licenseMeta}>{licenseStateLabel(license.state)}</p>
                  <p className={styles.shareUrl}>{license.link}</p>
                  <div className={styles.actions}>
                    <OutlineButton type="button" onClick={() => void copyLicense(license)}>
                      {copiedLicenseId === license.id ? "Link copied" : "Copy"}
                    </OutlineButton>
                    {license.state !== "revoked" ? (
                      <OutlineButton type="button" onClick={() => setRevokePreviewId(license.id)}>
                        Revoke
                      </OutlineButton>
                    ) : null}
                  </div>
                  {revokePreviewId === license.id ? (
                    <PreviewLine>revoking a link isn&apos;t live yet.</PreviewLine>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          <div className={styles.actions}>
            <LimeButton type="button" onClick={() => setLinkOpen((open) => !open)}>
              Make a link
            </LimeButton>
          </div>
          {linkOpen ? (
            <form className={styles.linkForm} onSubmit={onMakeLink}>
              <label className={styles.field}>
                <span className={styles.label}>Ends on</span>
                <input className={styles.input} type="date" />
              </label>
              <label className={styles.field}>
                <span className={styles.label}>Number of views</span>
                <input className={styles.input} type="number" min={1} />
              </label>
              <label className={styles.field}>
                <span className={styles.label}>
                  <input type="checkbox" /> No limit
                </span>
              </label>
              <OutlineButton type="submit">Make a link</OutlineButton>
              {linkPreview ? <PreviewLine>making a link isn&apos;t live yet.</PreviewLine> : null}
            </form>
          ) : (
            <PreviewLine>making a link isn&apos;t live yet.</PreviewLine>
          )}
        </section>

        <section>
          <button type="button" className={styles.remove} onClick={openRemove}>
            Remove from viewer
          </button>
          {removeOpen ? (
            <div className={styles.confirm}>
              <p className={styles.placeholder}>
                {title} leaves the Library. Its links stop working. The original stays in Studio.
              </p>
              <div className={styles.actions}>
                <OutlineButton type="button" onClick={confirmRemove} disabled={removing}>
                  {removing ? "Removing…" : "Remove"}
                </OutlineButton>
                <OutlineButton type="button" onClick={keepWork} disabled={removing}>
                  Keep it
                </OutlineButton>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
