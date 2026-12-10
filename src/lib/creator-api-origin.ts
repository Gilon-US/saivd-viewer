/** Creator app origin for server-side proxy/fallback (public media, keys, profiles). */
export function getCreatorApiOrigin(): string {
  return (process.env.NEXT_PUBLIC_SAIVD_API_URL ?? "https://saivd.netlify.app").replace(/\/+$/, "");
}
