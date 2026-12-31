"use client";

import {useEffect} from "react";
import {useRouter} from "next/navigation";
import {useAuth} from "@/contexts/AuthContext";
import {useProfile} from "@/contexts/ProfileContext";

/** /artists/profile has no id; send the signed-in artist to their own Profile. */
export default function ArtistOwnProfilePage() {
  const router = useRouter();
  const {user, loading: authLoading, initialized: authInitialized} = useAuth();
  const {profile, loading: profileLoading, initialized} = useProfile();
  const ownerId = profile?.id ?? user?.id ?? null;

  useEffect(() => {
    if (authLoading || !authInitialized || !initialized || profileLoading) return;
    if (!ownerId) return;
    router.replace(`/artists/profile/${ownerId}`);
  }, [authInitialized, authLoading, initialized, ownerId, profileLoading, router]);

  return <p className="text-sm text-(--saivd-slate-600)">Loading…</p>;
}
