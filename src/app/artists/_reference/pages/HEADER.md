# Header (plan item 1a) — as shipped

## What it's for
The bar on top of every signed-in artist page in the viewer. Replaces the old "SAIVD Artists" header.

## Shipped look (Library naming, Dec 17)
Matched to creator.saivd.io artists header, with viewer labels.

- Deep Steel (`#0f2e3f`) sticky full-width bar with a thin steel (`#2f5a72`) bottom edge.
- Content held to 1200px, centered, side padding from the brand gutter (16px → 48px).
- Left: Saivd wordmark in white (42px desktop / 33px phone) + thin vertical steel line + mono lime
  "ARTISTS" tag (hidden under 768px). Wordmark + tag link to `/artists` (Library). Accessible name:
  "Saivd for Artists home".
- Nav (15px medium), in this order: Studio · Library · Profile · Discover. Current page is lime;
  others white and underline on hover. Library is "on" for `/artists`, `/artists/videos`,
  `/artists/images`, and `/artists/upload`.
  - Studio → `https://creator.saivd.io/artists` (Binding Studio artists home, same tab). Shown only
    for signed-in artists (this bar only mounts when signed in).
  - Library → `/artists` (addresses unchanged; label only).
  - Profile → `/artists/profile/{id}` (page may 404 until 1c).
  - Discover → `/artists/discover` (page may 404 until built).
- One lime button in the bar: "Start binding" (upload icon) → `/artists/upload`. This is the only lime
  button on Library (page CTAs there are outline).
- Far right, past a steel divider: account control (display name or email, email under it when a
  display name exists). Account menu, signed-in only: Settings, Log out.
  - Settings → `/artists/settings` for staff; `/artists/preferences` for other artists.
- Phones (under 768px): 56px row, logo only, 40px menu button. Menu lists the same links, Start binding,
  then name / email / Settings / Log out. Escape or outside tap closes it; it also closes on navigation.

## Footer (artists shell)
White strip under the page: centered muted text `© 2026 Saivd for Artists` (year fixed for this release).

## Data
Real: the signed-in artist (Auth + Profile contexts). Nothing new.

## Needs from Elon
Nothing. Header lives under `src/app/artists/_components/ArtistHeader.tsx`.
