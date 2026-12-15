import {isBootstrapSuperuserEmail} from "@/lib/bootstrap-superuser";

export type AppRole = "user" | "admin" | "superuser" | "artist" | "artist_admin" | "network";

export const APP_ROLES: readonly AppRole[] = ["user", "admin", "superuser", "artist", "artist_admin", "network"];

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && (APP_ROLES as readonly string[]).includes(value);
}

/** Artist segment roles. Both use the artist UI (`/artists`). `artist_admin` is also staff. */
export function isArtistRole(role: string | null | undefined): boolean {
  return role === "artist" || role === "artist_admin";
}

/** Admin powers. `artist_admin` matches `admin`. `superuser` stays above both. */
export function isStaffRole(role: string | null | undefined): boolean {
  return role === "admin" || role === "superuser" || role === "artist_admin";
}

export function isStaffProfile(
  profile: {role?: string | null; email?: string | null} | null | undefined,
  authEmail?: string | null
): boolean {
  if (isBootstrapSuperuserEmail(authEmail)) return true;
  if (!profile) return false;
  if (isBootstrapSuperuserEmail(profile.email)) return true;
  return isStaffRole(profile.role);
}

export function isSuperuserProfile(
  profile: {role?: string | null; email?: string | null} | null | undefined,
  authEmail?: string | null
): boolean {
  if (isBootstrapSuperuserEmail(authEmail)) return true;
  if (!profile) return false;
  if (isBootstrapSuperuserEmail(profile.email)) return true;
  return profile.role === "superuser";
}

export function effectiveProfileRole(
  profile: {role?: string | null; email?: string | null} | null | undefined,
  authEmail?: string | null
): AppRole {
  if (isBootstrapSuperuserEmail(authEmail)) return "superuser";
  if (!profile) return "user";
  if (isBootstrapSuperuserEmail(profile.email)) return "superuser";
  const r = profile.role;
  if (isAppRole(r)) return r;
  return "user";
}
