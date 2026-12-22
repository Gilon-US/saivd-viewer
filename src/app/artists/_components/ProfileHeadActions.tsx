"use client";

import Link from "next/link";
import {FollowArtist} from "./follow/FollowArtist";
import styles from "./artist-profile.module.css";

export function ProfileHeadActions({
  isOwner,
  artistName,
  artistId,
  previewNote,
  onShare,
}: {
  isOwner: boolean;
  artistName: string;
  artistId: string;
  previewNote: boolean;
  onShare: () => void;
}) {
  return (
    <div className={styles.ownerActions}>
      {isOwner ? null : (
        <div className={styles.followSlot}>
          <FollowArtist
            artistName={artistName}
            artistId={artistId}
            tone="dark"
            className={styles.followFill}
          />
        </div>
      )}
      {isOwner ? (
        <div className={styles.actionRow}>
          <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={onShare}>
            Share profile
          </button>
          <Link href="/artists/profile/edit" className={`${styles.btn} ${styles.btnGhost}`}>
            Edit profile
          </Link>
        </div>
      ) : (
        <div className={`${styles.actionRow} ${styles.actionRowSingle}`}>
          <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={onShare}>
            Share profile
          </button>
        </div>
      )}
      {previewNote ? (
        <p className={styles.previewNote} role="status">
          Preview: not live yet
        </p>
      ) : null}
    </div>
  );
}
