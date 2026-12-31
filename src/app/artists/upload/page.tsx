"use client";

import {ClipboardEvent, FormEvent, useState} from "react";
import {useRouter} from "next/navigation";
import {LibraryUploader, type LibraryUploadResult} from "@/components/media/LibraryUploader";
import {extractClaimToken} from "@/lib/claim-link";
import {LimeButton, OutlineButton} from "../_components/ArtistButton";
import {ArtistEyebrow} from "../_components/ArtistEyebrow";
import styles from "../_components/artist-claim.module.css";
import {displayFileName} from "@/lib/utils";

export default function ArtistUploadPage() {
  const router = useRouter();
  const [claimLink, setClaimLink] = useState("");
  const [claimError, setClaimError] = useState<string | null>(null);
  const [diskOpen, setDiskOpen] = useState(false);
  const [uploadComplete, setUploadComplete] = useState(false);
  const [uploadResult, setUploadResult] = useState<LibraryUploadResult | null>(null);

  const openClaim = (value: string) => {
    const token = extractClaimToken(value);
    if (!token) {
      setClaimError("Paste your link from Studio.");
      return false;
    }
    setClaimError(null);
    router.push(`/claim/${token}`);
    return true;
  };

  const handleClaimSubmit = (event: FormEvent) => {
    event.preventDefault();
    openClaim(claimLink);
  };

  const handleClaimPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData("text");
    if (!extractClaimToken(pasted)) return;
    event.preventDefault();
    setClaimLink(pasted.trim());
    openClaim(pasted);
  };

  if (uploadComplete) {
    const libraryHref = uploadResult?.kind === "image" ? "/artists/images" : "/artists/videos";
    return (
      <div className={styles.page}>
        <div className={styles.hero}>
          <ArtistEyebrow>Library</ArtistEyebrow>
          <h1 className={styles.title}>Bring a piece over</h1>
        </div>
        <div className={styles.card}>
          <p className={styles.success}>
            {uploadResult?.filename
              ? `${displayFileName(uploadResult.filename)} is in your Library.`
              : "This piece is in your Library."}
          </p>
          <div className={styles.actions}>
            <OutlineButton
              type="button"
              onClick={() => {
                setUploadComplete(false);
                setUploadResult(null);
              }}
            >
              Add another piece
            </OutlineButton>
            <LimeButton href={libraryHref}>Back to Library</LimeButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.hero}>
        <ArtistEyebrow>Library</ArtistEyebrow>
        <h1 className={styles.title}>Bring a piece over</h1>
        <p className={styles.intro}>
          Paste the one-time link from Studio. The watermarked copy comes over. The unwatermarked file
          stays in Studio.
        </p>
      </div>

      <div className={styles.card}>
        <form className={styles.form} onSubmit={handleClaimSubmit}>
          <label className={styles.field}>
            <span className={styles.label}>Paste your link from Studio</span>
            <input
              className={styles.input}
              value={claimLink}
              onChange={(event) => {
                setClaimLink(event.target.value);
                setClaimError(null);
              }}
              onPaste={handleClaimPaste}
              placeholder="https://viewer.saivd.io/claim/…"
              autoFocus
            />
          </label>
          <p className={styles.quiet}>
            <button
              type="button"
              className={styles.quietButton}
              onClick={() => setDiskOpen(true)}
            >
              Have a .saivd file? Add it from disk
            </button>
          </p>
          {diskOpen ? (
            <div className={styles.form}>
              <p className={styles.intro}>
                Select a .saivd file. An image is saved with Images. A video is saved with Videos.
              </p>
              <LibraryUploader
                onUploadComplete={(result) => {
                  setUploadResult(result);
                  setUploadComplete(true);
                }}
              />
            </div>
          ) : null}
          {claimError ? <p className={styles.error}>{claimError}</p> : null}
          <LimeButton type="submit" disabled={!claimLink.trim()}>
            Add to Library
          </LimeButton>
        </form>
      </div>
    </div>
  );
}
