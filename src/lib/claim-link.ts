/** Accepts a full claim link or a bare token; returns the token, or null when it is neither. */
export function extractClaimToken(input: string): string | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/\/claim\/([A-Za-z0-9_\-]+)$/);
  if (urlMatch) return urlMatch[1];
  if (/^[A-Za-z0-9_\-]{10,}$/.test(trimmed)) return trimmed;
  return null;
}
