"use client";

import {FollowArtist} from "./follow/FollowArtist";
import styles from "./artist-profile.module.css";

const STUDIO_URL = "https://creator.saivd.io/artists/dashboard";
const CREATOR_EDIT_PROFILE_HREF = `${new URL(STUDIO_URL).origin}/artists/profile/edit`;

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
          <a href={CREATOR_EDIT_PROFILE_HREF} className={`${styles.btn} ${styles.btnGhost}`}>
            Edit profile
          </a>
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
