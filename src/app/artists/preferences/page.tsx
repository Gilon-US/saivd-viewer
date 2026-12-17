"use client";

import Link from "next/link";
import {usePreferencesForm} from "@/hooks/usePreferencesForm";
import {QrOverlayPositionPicker} from "@/components/presentation/QrOverlayPositionPicker";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {Alert, AlertDescription} from "@/components/ui/alert";
import {LoadingSpinner} from "@/components/ui/loading-spinner";

export default function ArtistPreferencesPage() {
  const {
    isReady,
    displayName,
    setDisplayName,
    qrOverlayPosition,
    setQrOverlayPosition,
    isSubmitting,
    handleSubmit,
    formError,
    error,
    successMessage,
  } = usePreferencesForm();

  if (!isReady) {
    return (
      <div className="flex items-center justify-center py-16">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Preferences</h1>
        <p className="mt-1 text-gray-500 dark:text-gray-400">
          Manage how your presentation QR appears on watermarked media.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 rounded-lg border bg-white p-6 shadow dark:bg-gray-800">
        <div className="space-y-2">
          <Label htmlFor="displayName">Display name</Label>
          <Input
            id="displayName"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            minLength={2}
            maxLength={50}
            disabled={isSubmitting}
          />
        </div>

        <QrOverlayPositionPicker
          value={qrOverlayPosition}
          onChange={setQrOverlayPosition}
          disabled={isSubmitting}
          idPrefix="artist-preferences-qr-overlay"
        />

        {formError && (
          <Alert variant="destructive">
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}

        {error && !formError && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {successMessage && (
          <Alert>
            <AlertDescription>{successMessage}</AlertDescription>
          </Alert>
        )}

        <div className="flex gap-3">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save preferences"}
          </Button>
          <Button type="button" variant="outline" asChild>
            <Link href="/artists">Back to Dashboard</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}
