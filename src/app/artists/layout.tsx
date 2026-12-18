"use client";

import {ReactNode} from "react";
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
  return (
    <ArtistLook className="min-h-screen bg-(--saivd-white)">
      <div className="flex min-h-screen flex-col" data-segment="artists">
        <ArtistHeader />
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-(--saivd-gutter) py-6">{children}</main>
        <footer className="border-t border-(--saivd-gray-100) bg-(--saivd-white) py-4">
          <div className="mx-auto max-w-[1200px] px-(--saivd-gutter) text-center text-sm text-(--saivd-slate-600)">
            © 2026 Saivd for Artists
          </div>
        </footer>
      </div>
    </ArtistLook>
  );
}
