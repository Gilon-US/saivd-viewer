"use client";

/**
 * Pixel copy of the creator artists header (saivd src/app/artists/layout.tsx nav).
 * Only link targets, Library=current, and viewer identity differ.
 */

import {useEffect, useId, useRef, useState} from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {ChevronDownIcon, MenuIcon, UploadIcon, XIcon} from "lucide-react";
import {LogoutButton} from "@/components/auth/LogoutButton";
import {useAuth} from "@/contexts/AuthContext";
import {useProfile} from "@/contexts/ProfileContext";
import {isStaffProfile} from "@/lib/app-role";
import {SaivdWordmark} from "./SaivdWordmark";
import styles from "./artist-header.module.css";

/** Same Google Fonts URL as creator artists layout. */
export const ARTISTS_HEADER_FONTS =
  "https://fonts.googleapis.com/css2?family=Archivo:wght@700;800&family=IBM+Plex+Mono:wght@500;600&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap";

const STUDIO_URL = "https://creator.saivd.io/artists/dashboard";
/** Creator bind flow, same origin as the Studio nav link. */
const START_BINDING_URL = new URL("/artists/upload", STUDIO_URL).href;
const LIBRARY_HREF = "/artists/videos";

/** Creator content.nav labels (unchanged). */
const c = {
  discover: "Discover",
  dashboard: "Studio",
  library: "Library",
  profile: "Profile",
  preferences: "Preferences",
  settings: "Settings",
  startBinding: "Start binding",
  homeLabel: "Saivd for Artists home",
  accountMenu: "Account menu",
} as const;

function libraryOn(pathname: string): boolean {
  return (
    pathname === "/artists" ||
    pathname.startsWith("/artists/videos") ||
    pathname.startsWith("/artists/images") ||
    pathname.startsWith("/artists/upload")
  );
}

function navLinkClass(pathname: string, href: string, forceOn = false): string {
  const on =
    forceOn ||
    pathname === href ||
    (href !== "/artists" && pathname.startsWith(`${href}/`));
  return [styles.navLink, on ? styles.navLinkOn : ""].filter(Boolean).join(" ");
}

export function ArtistHeader() {
  const {user} = useAuth();
  const {profile} = useProfile();
  const pathname = usePathname() ?? "/artists";
  const isStaff = isStaffProfile(profile, user?.email);
  const linkedCreator = user?.email === "Linked creator account" || profile?.email === "Linked creator account";
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const menuId = useId();
  const accountMenuId = useId();
  const menuWrapRef = useRef<HTMLDivElement>(null);
  const accountWrapRef = useRef<HTMLDivElement>(null);
  const signedIn = Boolean(user);

  // Match creator: display_name ?? email (viewer still sources from its signed-in artist).
  const accountName = profile?.display_name ?? user?.email ?? "";
  const accountEmail = profile?.display_name ? (profile.email ?? user?.email) : null;
  const profileHref = `/artists/profile/${profile?.id ?? user?.id ?? "me"}`;
  const preferencesHref = "/artists/preferences";
  const settingsHref = "/artists/settings";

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
      if (menuOpen && menuWrapRef.current && !menuWrapRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (accountOpen && accountWrapRef.current && !accountWrapRef.current.contains(target)) {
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

  const primaryNav = (
    <>
      {signedIn ? (
        <a href={STUDIO_URL} className={styles.navLink}>
          {c.dashboard}
        </a>
      ) : null}
      <Link
        href={LIBRARY_HREF}
        className={navLinkClass(pathname, LIBRARY_HREF, libraryOn(pathname))}
      >
        {c.library}
      </Link>
      <Link href={profileHref} className={navLinkClass(pathname, "/artists/profile")}>
        {c.profile}
      </Link>
      <Link href="/artists/discover" className={navLinkClass(pathname, "/artists/discover")}>
        {c.discover}
      </Link>
    </>
  );

  return (
    <>
      {/* Same font load as creator artists layout */}
      <link rel="stylesheet" href={ARTISTS_HEADER_FONTS} />
      <header className={styles.nav}>
        <nav className={styles.navInner} aria-label="Artists">
          <Link href="/artists" className={styles.navHome} aria-label={c.homeLabel}>
            <SaivdWordmark height={42} label="Saivd" />
            <span className={styles.navTag}>Artists</span>
          </Link>

          <div className={styles.navLinksDesktop}>
            {primaryNav}
            <a href={START_BINDING_URL} className={styles.navUploadBtn}>
              <UploadIcon className="h-4 w-4" aria-hidden="true" />
              {c.startBinding}
            </a>
            <div className={styles.navAccount} ref={accountWrapRef}>
              <div className={styles.navAccountText}>
                <span className={styles.navAccountName}>{accountName}</span>
                {accountEmail ? <span className={styles.navAccountEmail}>{accountEmail}</span> : null}
              </div>
              <button
                type="button"
                className={styles.navAccountMenuBtn}
                aria-expanded={accountOpen}
                aria-controls={accountMenuId}
                aria-label={c.accountMenu}
                onClick={() => setAccountOpen((open) => !open)}
              >
                <ChevronDownIcon className="h-4 w-4" aria-hidden="true" />
              </button>
              {accountOpen ? (
                <div id={accountMenuId} className={styles.navAccountMenu} role="menu">
                  {signedIn ? (
                    <Link
                      href={preferencesHref}
                      className={styles.navAccountMenuItem}
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                    >
                      {c.preferences}
                    </Link>
                  ) : null}
                  {signedIn && !linkedCreator ? (
                    <Link
                      href="/artists/billing"
                      className={styles.navAccountMenuItem}
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                    >
                      Billing
                    </Link>
                  ) : null}
                  {signedIn ? (
                    <Link
                      href="/artists/licenses"
                      className={styles.navAccountMenuItem}
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                    >
                      Licenses
                    </Link>
                  ) : null}
                  {!linkedCreator ? (
                    <Link
                      href="/pricing"
                      className={styles.navAccountMenuItem}
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                    >
                      Pricing
                    </Link>
                  ) : null}
                  {isStaff ? (
                    <Link
                      href={settingsHref}
                      className={styles.navAccountMenuItem}
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                    >
                      {c.settings}
                    </Link>
                  ) : null}
                  <div className={styles.navAccountMenuLogout} role="none">
                    <LogoutButton
                      variant="ghost"
                      size="sm"
                      showIcon={true}
                      className={styles.navLogout}
                    />
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <div className={styles.navMobileActions} ref={menuWrapRef}>
            <button
              type="button"
              className={styles.navMenuBtn}
              aria-expanded={menuOpen}
              aria-controls={menuId}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? (
                <XIcon className="h-5 w-5" aria-hidden="true" />
              ) : (
                <MenuIcon className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
            {menuOpen ? (
              <div id={menuId} className={styles.navMobileMenu} role="menu">
                {signedIn ? (
                  <a
                    href={STUDIO_URL}
                    className={styles.navLink}
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                  >
                    {c.dashboard}
                  </a>
                ) : null}
                <Link
                  href={LIBRARY_HREF}
                  className={navLinkClass(pathname, LIBRARY_HREF, libraryOn(pathname))}
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                >
                  {c.library}
                </Link>
                <Link
                  href={profileHref}
                  className={navLinkClass(pathname, "/artists/profile")}
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                >
                  {c.profile}
                </Link>
                <Link
                  href="/artists/discover"
                  className={navLinkClass(pathname, "/artists/discover")}
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                >
                  {c.discover}
                </Link>
                <a
                  href={START_BINDING_URL}
                  className={styles.navUploadBtn}
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                >
                  <UploadIcon className="h-4 w-4" aria-hidden="true" />
                  {c.startBinding}
                </a>
                <div className={styles.navMobileMenuAccount}>
                  {accountName ? <span className={styles.navAccountName}>{accountName}</span> : null}
                  {accountEmail ? (
                    <span className={styles.navAccountEmail}>{accountEmail}</span>
                  ) : null}
                  {signedIn ? (
                    <Link
                      href={preferencesHref}
                      className={styles.navLink}
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                    >
                      {c.preferences}
                    </Link>
                  ) : null}
                  {signedIn ? (
                    <Link
                      href="/artists/licenses"
                      className={styles.navLink}
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                    >
                      Licenses
                    </Link>
                  ) : null}
                  {isStaff ? (
                    <Link
                      href={settingsHref}
                      className={styles.navLink}
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                    >
                      {c.settings}
                    </Link>
                  ) : null}
                  <LogoutButton
                    variant="ghost"
                    size="sm"
                    showIcon={true}
                    className={styles.navLogout}
                  />
                </div>
              </div>
            ) : null}
          </div>
        </nav>
      </header>
    </>
  );
}
