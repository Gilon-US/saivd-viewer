/** Copy and links for ArtistClaimScreen. The screen reads this file and nothing else. */

export const claimContent = {
  eyebrow: "Library",
  title: "Add to Library",
  intro: "This piece comes over from Studio. The unwatermarked file stays in Studio.",
  loading: "Loading…",
  expired: "This link has expired. Make a new one in Studio.",
  errorFallback: "This link could not be opened. Make a new one in Studio.",
  previewFallback: "Preview",
  previewAlt: "Piece preview",
  add: "Add to Library",
  workingButton: "Copying to your Library…",
  workingNote:
    "Copying to your Library. Large videos can take a few minutes. Keep this page open, and you'll go to your Library as soon as it arrives.",
  success: "This piece is in your Library.",
  openWork: "Open Work page",
  backToLibrary: "Back to Library",
  failedBefore: "That didn't copy. Try the link again, or go to ",
  failedLink: "your Library",
  failedAfter: ".",
  libraryHref: "/artists/videos",
} as const;

export function sealedByLine(artist: string, sealedOn: string | null) {
  return sealedOn ? `Sealed by ${artist} on ${sealedOn}` : `Sealed by ${artist}`;
}
