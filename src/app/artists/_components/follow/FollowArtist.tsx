"use client";

import {FormEvent, useState} from "react";
import {Check} from "lucide-react";
import {followContent, isBasicEmail} from "./content";
import styles from "./follow.module.css";

export type FollowArtistTone = "dark" | "light";
export type FollowArtistView = "default" | "open" | "sent" | "error";

export type FollowArtistProps = {
  artistName: string;
  artistId: string;
  onSubmit?: (email: string) => Promise<void>;
  isFollowing?: boolean;
  tone?: FollowArtistTone;
  className?: string;
  /** Preview only: start on a given view. */
  initialView?: FollowArtistView;
};

export function FollowArtist({
  artistName,
  artistId,
  onSubmit,
  isFollowing = false,
  tone = "light",
  className,
  initialView = "default",
}: FollowArtistProps) {
  const copy = followContent;
  const [view, setView] = useState<FollowArtistView>(initialView);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const dark = tone === "dark";

  if (isFollowing) {
    return (
      <div
        className={`${styles.wrap} ${dark ? styles.dark : styles.light}${className ? ` ${className}` : ""}`}
        data-artist-id={artistId}
      >
        <p className={styles.following}>
          <Check size={16} aria-hidden="true" />
          {copy.following}
        </p>
      </div>
    );
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextEmail = email.trim();
    if (!isBasicEmail(nextEmail)) {
      setView("error");
      return;
    }
    setBusy(true);
    try {
      if (onSubmit) await onSubmit(nextEmail);
      setView("sent");
    } catch {
      setView("error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`${styles.wrap} ${dark ? styles.dark : styles.light}${className ? ` ${className}` : ""}`}
      data-artist-id={artistId}
    >
      {view === "default" ? (
        <button
          type="button"
          className={`${styles.btn} ${dark ? styles.btnPrimary : styles.btnOutline}`}
          onClick={() => setView("open")}
        >
          {copy.followButton(artistName)}
        </button>
      ) : null}

      {view === "open" || view === "error" ? (
        <form className={styles.form} onSubmit={(event) => void handleSubmit(event)}>
          <label className={styles.srOnly} htmlFor={`follow-email-${artistId}-${tone}`}>
            {copy.emailLabel}
          </label>
          <input
            id={`follow-email-${artistId}-${tone}`}
            className={styles.input}
            type="text"
            inputMode="email"
            name="email"
            autoComplete="email"
            placeholder={copy.emailPlaceholder}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <button
            type="submit"
            className={`${styles.btn} ${dark ? styles.btnPrimary : styles.btnOutline}`}
            disabled={busy}
          >
            {copy.submit}
          </button>
          <p className={styles.note}>{copy.note(artistName)}</p>
          {view === "error" ? (
            <p className={styles.error} role="alert">
              {copy.error}
            </p>
          ) : null}
        </form>
      ) : null}

      {view === "sent" ? (
        <p className={styles.sent} role="status">
          {copy.sent(artistName)}
        </p>
      ) : null}
    </div>
  );
}
