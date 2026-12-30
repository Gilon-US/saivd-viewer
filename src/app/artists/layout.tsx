"use client";

import {ReactNode} from "react";
import {usePathname} from "next/navigation";
import {LibraryDataProvider} from "@/components/library/LibraryData";
import {ArtistLook} from "./_components/ArtistLook";
import {ArtistHeader} from "./_components/ArtistHeader";

/**
 * Artist shell. Presentation only: middleware decides who gets here, and shared hooks and
 * components do the work. ProfileProvider already wraps the app in src/app/layout.tsx.
 * ArtistLook applies the brand fonts and tokens from item 0c.
 */
interface ArtistsLayoutProps {
  children: ReactNode;
}

export default function ArtistsLayout({children}: ArtistsLayoutProps) {
  const pathname = usePathname() ?? "";
  const profilePage = pathname.startsWith("/artists/profile/");
  const workPage = pathname.startsWith("/artists/work/");
  const discoverPage = pathname === "/artists/discover";
  const pricingPage = pathname === "/artists/pricing";
  const fullBleed = profilePage || workPage || discoverPage || pricingPage;
  const iceGround = profilePage || workPage || pricingPage;

  return (
    <LibraryDataProvider>
      <ArtistLook
        className={
          iceGround ? "min-h-screen bg-(--saivd-ice)" : "min-h-screen bg-(--saivd-white)"
        }
      >
        <div className="flex min-h-screen flex-col" data-segment="artists">
          <ArtistHeader />
          <main
            className={
              fullBleed
                ? "w-full flex-1"
                : "mx-auto w-full max-w-[1200px] flex-1 px-(--saivd-gutter) py-6"
            }
          >
            {children}
          </main>
          <footer className="border-t border-(--saivd-gray-100) bg-(--saivd-white) py-4">
            <div className="mx-auto max-w-[1200px] px-(--saivd-gutter) text-center text-sm text-(--saivd-slate-600)">
              © 2026 Saivd for Artists
            </div>
          </footer>
        </div>
      </ArtistLook>
    </LibraryDataProvider>
  );
}
