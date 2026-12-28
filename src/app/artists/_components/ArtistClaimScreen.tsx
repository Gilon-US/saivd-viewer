"use client";

import Link from "next/link";
import {LimeButton, OutlineButton} from "./ArtistButton";
import {ArtistEyebrow} from "./ArtistEyebrow";
import {claimContent, sealedByLine} from "./artist-claim-content";
import {SaivdMark} from "./SaivdWordmark";
import styles from "./artist-claim.module.css";
import {displayFileName} from "@/lib/utils";

export type ArtistClaimKind = "video" | "image";

export type ArtistClaimScreenState =
  | "loading"
  | "ready"
  | "expired"
  | "error"
  | "working"
  | "success"
  | "failed";

export type ArtistClaimScreenProps = {
  state: ArtistClaimScreenState;
  kind?: ArtistClaimKind;
  filename?: string | null;
  previewUrl?: string | null;
  artist?: string | null;
  sealedOn?: string | null;
  workHref?: string | null;
  errorMessage?: string | null;
  workingLabel?: string | null;
  onAdd?: () => void;
};

function formatSealDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "America/Los_Angeles",
  });
}

export function ArtistClaimScreen({
  state,
  kind = "video",
  filename,
  previewUrl,
  artist,
  sealedOn,
  workHref,
  errorMessage,
  onAdd,
}: ArtistClaimScreenProps) {
  const copy = claimContent;
  const sealLine =
    artist && sealedOn
      ? sealedByLine(artist, formatSealDate(sealedOn))
      : artist
        ? sealedByLine(artist, null)
        : null;
  const showPiece = state === "ready" || state === "working" || state === "success" || state === "failed";

  return (
    <div className={styles.page}>
      <div className={styles.hero}>
        <ArtistEyebrow>{copy.eyebrow}</ArtistEyebrow>
        <h1 className={styles.title}>{copy.title}</h1>
        <p className={styles.intro}>{copy.intro}</p>
      </div>

      <div className={styles.card}>
        {state === "loading" ? <p className={styles.intro}>{copy.loading}</p> : null}

        {state === "expired" ? <p className={styles.error}>{copy.expired}</p> : null}

        {state === "error" ? <p className={styles.error}>{errorMessage || copy.errorFallback}</p> : null}

        {showPiece ? (
          <>
            <div className={styles.preview}>
              {previewUrl && kind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt={filename ? displayFileName(filename) : copy.previewAlt} />
              ) : previewUrl && kind === "video" ? (
                <video src={previewUrl} muted playsInline controls={false} />
              ) : (
                <p className={styles.intro}>{copy.previewFallback}</p>
              )}
            </div>
            {filename ? <p className={styles.filename}>{displayFileName(filename)}</p> : null}
            {sealLine ? <p className={styles.seal}>{sealLine}</p> : null}
          </>
        ) : null}

        {state === "ready" ? (
          <LimeButton type="button" onClick={onAdd}>
            {copy.add}
          </LimeButton>
        ) : null}

        {state === "working" ? (
          <div className={styles.working}>
            <LimeButton type="button" disabled>
              {copy.workingButton}
            </LimeButton>
            <div className={styles.waitMark} role="status" aria-label={copy.workingButton}>
              <span className={styles.waitRing} aria-hidden="true" />
              <SaivdMark size={28} className={styles.waitShield} />
            </div>
            <p className={styles.workingNote}>{copy.workingNote}</p>
          </div>
        ) : null}

        {state === "success" ? (
          <>
            <p className={styles.success}>{copy.success}</p>
            {workHref ? (
              <LimeButton href={workHref}>{copy.openWork}</LimeButton>
            ) : (
              <OutlineButton href={copy.libraryHref}>{copy.backToLibrary}</OutlineButton>
            )}
          </>
        ) : null}

        {state === "failed" ? (
          <p className={styles.error}>
            {copy.failedBefore}
            <Link href={copy.libraryHref} className={styles.failedLink}>
              {copy.failedLink}
            </Link>
            {copy.failedAfter}
          </p>
        ) : null}
      </div>
    </div>
  );
}
