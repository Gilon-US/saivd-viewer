"use client";

import {LimeButton, OutlineButton} from "./ArtistButton";
import styles from "./artist-claim.module.css";

export type ArtistClaimKind = "video" | "image";

export type ArtistClaimScreenState =
  | "loading"
  | "ready"
  | "expired"
  | "error"
  | "working"
  | "success";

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
  workingLabel,
  onAdd,
}: ArtistClaimScreenProps) {
  const sealLine =
    artist && sealedOn
      ? `Sealed by ${artist} on ${formatSealDate(sealedOn)}`
      : artist
        ? `Sealed by ${artist}`
        : null;

  return (
    <div className={styles.page}>
      <div className={styles.hero}>
        <p className={styles.eyebrow}>
          <span className={styles.eyebrowMark} aria-hidden />
          Library
        </p>
        <h1 className={styles.title}>Add to Library</h1>
        <p className={styles.intro}>
          This piece comes over from Studio. The unwatermarked file stays in Studio.
        </p>
      </div>

      <div className={styles.card}>
        {state === "loading" ? <p className={styles.intro}>Loading…</p> : null}

        {state === "expired" ? (
          <p className={styles.error}>This link has expired. Make a new one in Studio.</p>
        ) : null}

        {state === "error" ? (
          <p className={styles.error}>{errorMessage || "This link could not be opened. Make a new one in Studio."}</p>
        ) : null}

        {state === "ready" || state === "working" || state === "success" ? (
          <>
            <div className={styles.preview}>
              {previewUrl && kind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt={filename || "Piece preview"} />
              ) : previewUrl && kind === "video" ? (
                <video src={previewUrl} muted playsInline controls={false} />
              ) : (
                <p className={styles.intro}>Preview</p>
              )}
            </div>
            {filename ? <p className={styles.filename}>{filename}</p> : null}
            {sealLine ? <p className={styles.seal}>{sealLine}</p> : null}
          </>
        ) : null}

        {state === "ready" ? (
          <LimeButton type="button" onClick={onAdd}>
            Add to Library
          </LimeButton>
        ) : null}

        {state === "working" ? (
          <LimeButton type="button" disabled>
            {workingLabel || "Adding to Library…"}
          </LimeButton>
        ) : null}

        {state === "success" ? (
          <>
            <p className={styles.success}>This piece is in your Library.</p>
            {workHref ? (
              <LimeButton href={workHref}>Open Work page</LimeButton>
            ) : (
              <OutlineButton href="/artists/videos">Back to Library</OutlineButton>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
