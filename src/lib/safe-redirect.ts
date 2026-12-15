/** Returns a same-origin path (with query and hash), or null when `value` is missing or points anywhere else. */
export function safeRedirectPath(value: string | null | undefined, origin: string): string | null {
  if (!value || !value.startsWith("/")) return null;
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin) return null;
    const path = `${url.pathname}${url.search}${url.hash}`;
    // "/..//evil.example" normalises to a path that browsers read as another host.
    return path.startsWith("//") ? null : path;
  } catch {
    return null;
  }
}
