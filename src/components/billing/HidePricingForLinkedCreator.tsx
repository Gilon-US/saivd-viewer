"use client";

import {useEffect, type ReactNode} from "react";
import {useRouter} from "next/navigation";
import {useAuth} from "@/contexts/AuthContext";
import {useProfile} from "@/contexts/ProfileContext";

export function HidePricingForLinkedCreator({children, fallback}: {children: ReactNode; fallback: string}) {
  const router = useRouter();
  const {user} = useAuth();
  const {profile} = useProfile();
  const linkedCreator = user?.email === "Linked creator account" || profile?.email === "Linked creator account";

  useEffect(() => {
    if (linkedCreator) router.replace(fallback);
  }, [fallback, linkedCreator, router]);

  if (linkedCreator) return null;
  return <>{children}</>;
}
