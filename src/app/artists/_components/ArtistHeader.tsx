"use client";

import {useEffect, useId, useRef, useState} from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {ChevronDownIcon, MenuIcon, UploadIcon, XIcon} from "lucide-react";
import {LogoutButton} from "@/components/auth/LogoutButton";
import {useAuth} from "@/contexts/AuthContext";
import {useProfile} from "@/contexts/ProfileContext";
import {isStaffProfile} from "@/lib/app-role";
import {cn} from "@/lib/utils";
import {SaivdWordmark} from "./SaivdWordmark";

/** Binding Studio (creator) artists home — same tab; header only mounts for signed-in artists. */
const STUDIO_URL = "https://creator.saivd.io/artists";

function linkOn(pathname: string, href: string) {
  if (href === "/artists") {
    return (
      pathname === "/artists" ||
      pathname.startsWith("/artists/videos") ||
      pathname.startsWith("/artists/images") ||
      pathname.startsWith("/artists/upload")
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Artist header: deep steel bar, Saivd wordmark + ARTISTS tag,
 * Studio · Library · Profile · Discover, lime Start binding, account menu (Settings, Log out).
 */
export function ArtistHeader() {
  const {user} = useAuth();
  const {profile} = useProfile();
  const pathname = usePathname() ?? "/artists";
  const isStaff = isStaffProfile(profile, user?.email);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const menuId = useId();
  const accountMenuId = useId();
  const menuRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  // No handle yet; profile id until item 1c (page 404s until then).
  const profileHref = `/artists/profile/${profile?.id ?? user?.id ?? "me"}`;
  // Non-staff have no settings tools page; Settings label maps to preferences.
  const settingsHref = isStaff ? "/artists/settings" : "/artists/preferences";
  const accountName = profile?.display_name?.trim() || user?.email || "";
  const accountEmail = profile?.display_name ? (profile.email ?? user?.email ?? null) : null;

  useEffect(() => {
    setMenuOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen && !accountOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setAccountOpen(false);
      }
    };
    const onPointer = (e: MouseEvent | TouchEvent) => {
      const target = e.target;
      if (!(target instanceof Node)) return;
      if (menuOpen && menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (accountOpen && accountRef.current && !accountRef.current.contains(target)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
    };
  }, [menuOpen, accountOpen]);

  const navLink = (on: boolean) =>
    cn(
      "inline-flex min-h-11 items-center font-(family-name:--saivd-font-text) text-[15px] font-medium no-underline",
      on ? "text-(--saivd-lime)" : "text-white hover:underline",
    );

  const uploadBtn =
    "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-(--saivd-radius-sm) bg-(--saivd-lime) px-3 " +
    "font-(family-name:--saivd-font-text) text-sm font-bold leading-none text-(--saivd-steel-deep) no-underline " +
    "hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--saivd-focus-on-dark)";

  const menuItem = (on: boolean) =>
    cn(
      "flex min-h-10 items-center rounded-(--saivd-radius-sm) px-2.5 font-(family-name:--saivd-font-text) text-[15px] font-medium no-underline",
      on ? "text-(--saivd-lime)" : "text-white hover:bg-white/6",
    );

  const accountItem =
    "flex min-h-10 w-full items-center rounded-(--saivd-radius-sm) px-2.5 font-(family-name:--saivd-font-text) text-[15px] font-medium text-white no-underline hover:bg-white/6";

  return (
    <header className="sticky top-0 z-40 border-b border-(--saivd-steel-600) bg-(--saivd-steel-deep) max-md:h-14">
      <nav
        aria-label="Artists"
        className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-(--saivd-gutter) py-3.5 max-md:h-14 max-md:flex-nowrap max-md:gap-2 max-md:py-0"
      >
        <Link
          href="/artists"
          className="flex min-w-0 shrink items-center gap-2.5 text-white no-underline"
          aria-label="Saivd for Artists home"
        >
          <span className="max-md:hidden">
            <SaivdWordmark height={42} />
          </span>
          <span className="md:hidden">
            <SaivdWordmark height={33} />
          </span>
          <span
            className="inline-flex min-h-[42px] items-center border-l border-(--saivd-steel-600) pl-2.5 text-[15px] font-semibold uppercase tracking-[0.07em] text-(--saivd-lime) max-md:hidden"
            style={{fontFamily: "var(--saivd-font-mono)"}}
          >
            ARTISTS
          </span>
        </Link>

        <div className="hidden flex-wrap items-center gap-x-5 gap-y-1 md:flex">
          {user ? (
            <a href={STUDIO_URL} className={navLink(false)}>
              Studio
            </a>
          ) : null}
          <Link href="/artists" className={navLink(linkOn(pathname, "/artists"))}>
            Library
          </Link>
          <Link href={profileHref} className={navLink(linkOn(pathname, "/artists/profile"))}>
            Profile
          </Link>
          <Link href="/artists/discover" className={navLink(linkOn(pathname, "/artists/discover"))}>
            Discover
          </Link>
          <Link href="/artists/upload" className={uploadBtn}>
            <UploadIcon className="h-4 w-4" aria-hidden />
            Start binding
          </Link>
          <div className="relative ml-2 border-l border-(--saivd-steel-600) pl-5" ref={accountRef}>
            <button
              type="button"
              className="flex min-h-11 items-center gap-2 text-left"
              aria-expanded={accountOpen}
              aria-controls={accountMenuId}
              aria-haspopup="menu"
              aria-label="Account menu"
              onClick={() => setAccountOpen((v) => !v)}
            >
              <div className="hidden flex-col items-end leading-tight md:flex">
                {accountName ? (
                  <span className="text-sm font-semibold text-white">{accountName}</span>
                ) : (
                  <span className="text-sm font-semibold text-white">Account</span>
                )}
                {accountEmail ? (
                  <span className="text-xs text-(--saivd-mist-200)">{accountEmail}</span>
                ) : null}
              </div>
              <ChevronDownIcon
                className={cn("h-4 w-4 text-white transition-transform", accountOpen && "rotate-180")}
                aria-hidden
              />
            </button>
            {accountOpen ? (
              <div
                id={accountMenuId}
                role="menu"
                className="absolute right-0 top-[calc(100%+6px)] z-30 flex w-[min(220px,calc(100vw-24px))] flex-col gap-0.5 rounded-(--saivd-radius-md) border border-(--saivd-steel-600) bg-(--saivd-steel-deep) p-2 shadow-[0_12px_28px_rgba(0,0,0,0.35)]"
              >
                <Link
                  href={settingsHref}
                  role="menuitem"
                  className={cn(accountItem, linkOn(pathname, settingsHref) && "text-(--saivd-lime)")}
                  onClick={() => setAccountOpen(false)}
                >
                  Settings
                </Link>
                <div role="menuitem" className="px-1 py-0.5">
                  <LogoutButton
                    variant="ghost"
                    size="sm"
                    showIcon
                    className="w-full justify-start text-white hover:bg-white/6 hover:text-(--saivd-lime)"
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div className="relative md:hidden" ref={menuRef}>
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-(--saivd-radius-sm) border border-white/30 bg-transparent text-white"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <XIcon className="h-5 w-5" aria-hidden /> : <MenuIcon className="h-5 w-5" aria-hidden />}
          </button>
          {menuOpen ? (
            <div
              id={menuId}
              role="menu"
              className="absolute right-0 top-[calc(100%+6px)] z-30 flex w-[min(260px,calc(100vw-24px))] flex-col gap-0.5 rounded-(--saivd-radius-md) border border-(--saivd-steel-600) bg-(--saivd-steel-deep) p-2 shadow-[0_12px_28px_rgba(0,0,0,0.35)]"
            >
              {user ? (
                <a
                  href={STUDIO_URL}
                  role="menuitem"
                  className={menuItem(false)}
                  onClick={() => setMenuOpen(false)}
                >
                  Studio
                </a>
              ) : null}
              <Link href="/artists" role="menuitem" className={menuItem(linkOn(pathname, "/artists"))} onClick={() => setMenuOpen(false)}>
                Library
              </Link>
              <Link href={profileHref} role="menuitem" className={menuItem(linkOn(pathname, "/artists/profile"))} onClick={() => setMenuOpen(false)}>
                Profile
              </Link>
              <Link href="/artists/discover" role="menuitem" className={menuItem(linkOn(pathname, "/artists/discover"))} onClick={() => setMenuOpen(false)}>
                Discover
              </Link>
              <Link href="/artists/upload" role="menuitem" className={cn(uploadBtn, "mt-1 w-full")} onClick={() => setMenuOpen(false)}>
                <UploadIcon className="h-4 w-4" aria-hidden />
                Start binding
              </Link>
              <div className="mt-1.5 flex flex-col items-stretch gap-0.5 border-t border-(--saivd-steel-600) p-2">
                {accountName ? <span className="px-2.5 text-sm font-semibold text-white">{accountName}</span> : null}
                {accountEmail ? <span className="px-2.5 text-xs text-(--saivd-mist-200)">{accountEmail}</span> : null}
                <Link
                  href={settingsHref}
                  role="menuitem"
                  className={menuItem(linkOn(pathname, settingsHref))}
                  onClick={() => setMenuOpen(false)}
                >
                  Settings
                </Link>
                <LogoutButton variant="ghost" size="sm" showIcon className="justify-start text-white hover:bg-transparent hover:text-(--saivd-lime)" />
              </div>
            </div>
          ) : null}
        </div>
      </nav>
    </header>
  );
}
