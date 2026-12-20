"use client";

import {FormEvent, useState} from "react";
import {
  DEFAULT_QR_OVERLAY_POSITION,
  QR_OVERLAY_POSITION_LABELS,
  QR_OVERLAY_POSITIONS,
} from "@/lib/presentation-qr/position";
import {usePreferencesForm} from "@/hooks/usePreferencesForm";
import {useProfile} from "@/contexts/ProfileContext";
import {LimeButton, OutlineButton} from "../_components/ArtistButton";
import styles from "../_components/artist-preferences.module.css";

const SAVE_FAILED = "Couldn't save just now. Your settings are unchanged.";

export default function ArtistPreferencesPage() {
  const {updateProfile} = useProfile();
  const {isReady, displayName, qrOverlayPosition, setQrOverlayPosition} = usePreferencesForm();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaveFailed(false);
    setSuccessMessage(null);
    setIsSubmitting(true);
    try {
      await updateProfile({qr_overlay_position: qrOverlayPosition});
      setSuccessMessage("Preferences saved.");
    } catch {
      setSaveFailed(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isReady) {
    return (
      <div className={styles.page}>
        <p className={styles.intro}>Loading…</p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.hero}>
        <p className={styles.eyebrow}>
          <span className={styles.eyebrowMark} aria-hidden />
          Library
        </p>
        <h1 className={styles.title}>Preferences</h1>
        <p className={styles.intro}>Choose where the presentation QR sits.</p>
      </div>

      <form className={`${styles.card} ${styles.form}`} onSubmit={handleSubmit}>
        <div className={styles.group}>
          <h2 className={styles.heading}>Display name</h2>
          <input
            id="displayName"
            className={`${styles.input} ${styles.inputReadOnly}`}
            value={displayName}
            readOnly
            aria-label="Display name"
          />
          <p className={styles.hint}>Your name comes from Studio.</p>
        </div>

        <fieldset className={styles.group} disabled={isSubmitting}>
          <legend className={styles.heading}>QR position</legend>
          <p className={styles.hint}>Where the presentation QR appears on your videos and images.</p>
          <div className={styles.choices}>
            {QR_OVERLAY_POSITIONS.map((position) => {
              const selected = qrOverlayPosition === position;
              return (
                <label
                  key={position}
                  className={`${styles.choice} ${selected ? styles.choiceSelected : ""}`}
                >
                  <input
                    type="radio"
                    name="artist-preferences-qr-overlay"
                    value={position}
                    checked={selected}
                    onChange={() => setQrOverlayPosition(position)}
                  />
                  {QR_OVERLAY_POSITION_LABELS[position]}
                </label>
              );
            })}
          </div>
          {!QR_OVERLAY_POSITIONS.includes(qrOverlayPosition) ? (
            <p className={styles.hint}>
              Using default: {QR_OVERLAY_POSITION_LABELS[DEFAULT_QR_OVERLAY_POSITION]}
            </p>
          ) : null}
        </fieldset>

        {saveFailed ? <p className={styles.message}>{SAVE_FAILED}</p> : null}
        {successMessage ? <p className={styles.message}>{successMessage}</p> : null}

        <div className={styles.actions}>
          <LimeButton type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save"}
          </LimeButton>
          <OutlineButton href="/artists/videos">Back to Library</OutlineButton>
        </div>
      </form>
    </div>
  );
}
