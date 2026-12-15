import {isArtistRole} from "@/lib/app-role";

const VIEWER_HOME = "/dashboard/videos";
/** src/app/artists/page.tsx decides which artist page this opens. */
const ARTISTS_HOME = "/artists";

/** Dashboard pages that exist under /artists with the same path. */
const SHARED_PAGES = ["/videos", "/images", "/upload", "/preferences"];

/** Where a signed-in user lands. An unknown role gets the viewer home. */
export function homePath(role: string | null | undefined): string {
  return isArtistRole(role) ? ARTISTS_HOME : VIEWER_HOME;
}

const isSettings = (rest: string) => rest === "/settings" || rest.startsWith("/settings/");

/**
 * Artists use /artists, everyone else uses /dashboard. Returns the page to send the user to,
 * or null when `pathname` already belongs to the role's UI (or to neither UI).
 */
export function roleRedirectPath(pathname: string, role: string | null | undefined): string | null {
  const isArtist = isArtistRole(role);

  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    if (!isArtist) return null;
    const rest = pathname.slice("/dashboard".length);
    if (rest === "/testing") return null; // verification test bench: one copy, open to every signed-in user
    if (SHARED_PAGES.includes(rest)) return `/artists${rest}`;
    if (isSettings(rest) && role === "artist_admin") return `/artists${rest}`;
    return ARTISTS_HOME;
  }

  if (pathname === "/artists" || pathname.startsWith("/artists/")) {
    if (!isArtist) return VIEWER_HOME;
    if (isSettings(pathname.slice("/artists".length)) && role !== "artist_admin") return ARTISTS_HOME;
  }

  return null;
}
