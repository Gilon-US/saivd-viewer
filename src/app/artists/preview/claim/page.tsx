"use client";

import {Suspense, useEffect, useMemo, useRef, useState} from "react";
import {useSearchParams} from "next/navigation";
import {useAuth} from "@/contexts/AuthContext";
import {useProfile} from "@/contexts/ProfileContext";
import {useImages, type ImageRecord} from "@/hooks/useImages";
import {
  ArtistClaimScreen,
  type ArtistClaimScreenState,
} from "../../_components/ArtistClaimScreen";
import styles from "../../_components/artist-claim.module.css";

const PREVIEW_IMAGE_ID = "daa2c885-164a-4023-aaba-14705a006d43";
const FETCH_LIMIT = 100;

const STATES: ArtistClaimScreenState[] = ["loading", "ready", "expired", "error", "working", "success"];

function asState(value: string | null): ArtistClaimScreenState {
  return STATES.includes(value as ArtistClaimScreenState) ? (value as ArtistClaimScreenState) : "ready";
}

function useOwnedPreviewImage(id: string) {
  const [page, setPage] = useState(1);
  const {images, isLoading, error, pagination} = useImages({page, limit: FETCH_LIMIT});
  const [all, setAll] = useState<ImageRecord[]>([]);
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
      return [...base, ...images.filter((item) => !seen.has(item.id))];
    });
    if (pagination.totalPages > page) setPage((current) => current + 1);
    else setReady(true);
  }, [error, images, isLoading, page, pagination.totalPages]);

  const image = useMemo(() => all.find((item) => item.id === id) ?? null, [all, id]);
  return {image, isLoading: !ready, error};
}

function ArtistClaimPreview() {
  const params = useSearchParams();
  const {user, loading: authLoading} = useAuth();
  const {profile, loading: profileLoading, initialized} = useProfile();
  const {image, isLoading} = useOwnedPreviewImage(PREVIEW_IMAGE_ID);
  const state = asState(params.get("state"));
  const artist =
    profile?.display_name?.trim() || profile?.email?.trim() || user?.email?.trim() || "Artist";
  const owned = Boolean(user && image && image.user_id === user.id);

  if (authLoading || !initialized || profileLoading || isLoading) {
    return <ArtistClaimScreen state="loading" />;
  }

  if (!owned || !image) {
    return (
      <div className={styles.page}>
        <p className={styles.intro}>This preview isn&apos;t available.</p>
      </div>
    );
  }

  return (
    <ArtistClaimScreen
      state={state}
      kind="image"
      filename={image.filename}
      previewUrl={image.original_url}
      artist={artist}
      sealedOn={image.created_at}
      workHref={`/artists/work/image/${image.id}`}
      errorMessage="This link could not be opened. Make a new one in Studio."
      workingLabel="Adding to Library…"
    />
  );
}

export default function ArtistClaimPreviewPage() {
  return (
    <Suspense fallback={<ArtistClaimScreen state="loading" />}>
      <ArtistClaimPreview />
    </Suspense>
  );
}
