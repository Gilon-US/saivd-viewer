"use client";

import {useEffect, useState} from "react";
import {useProfile} from "@/contexts/ProfileContext";
import {
  DEFAULT_QR_OVERLAY_POSITION,
  parseQrOverlayPosition,
  type QrOverlayPosition,
} from "@/lib/presentation-qr/position";

/** Preferences form state, validation and save. Shared by /dashboard/preferences and /artists/preferences. */
export function usePreferencesForm() {
  const {profile, loading, initialized, updateProfile, error} = useProfile();
  const [displayName, setDisplayName] = useState("");
  const [qrOverlayPosition, setQrOverlayPosition] = useState<QrOverlayPosition>(
    DEFAULT_QR_OVERLAY_POSITION,
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.display_name ?? "");
    setQrOverlayPosition(parseQrOverlayPosition(profile.qr_overlay_position));
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    const trimmed = displayName.trim();
    if (trimmed.length < 2 || trimmed.length > 50) {
      setFormError("Display name must be 2–50 characters");
      return;
    }

    setIsSubmitting(true);
    try {
      await updateProfile({
        display_name: trimmed,
        qr_overlay_position: qrOverlayPosition,
      });
      setSuccessMessage("Preferences saved.");
    } catch {
      setFormError("Failed to save preferences");
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    isReady: initialized && !loading,
    displayName,
    setDisplayName,
    qrOverlayPosition,
    setQrOverlayPosition,
    isSubmitting,
    handleSubmit,
    formError,
    error,
    successMessage,
  };
}
