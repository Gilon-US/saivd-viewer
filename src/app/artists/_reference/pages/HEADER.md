# Header (plan item 1a) — as shipped

## What it's for
The bar on top of every signed-in artist page in the viewer. Replaces the old "SAIVD Artists" header.

## Shipped look (PR #22)
Matched to creator.saivd.io artists header, not the earlier Preferences / account-menu sheet.

- Deep Steel (`#0f2e3f`) sticky full-width bar with a thin steel (`#2f5a72`) bottom edge.
- Content held to 1200px, centered, side padding from the brand gutter (16px → 48px).
- Left: Saivd wordmark in white (42px desktop / 33px phone) + thin vertical steel line + mono lime
  "ARTISTS" tag (hidden under 768px). Wordmark + tag link to `/artists` (Dashboard). Accessible name:
  "Saivd for Artists home".
- Nav (15px medium): Discover, Dashboard, Profile, Settings. Current page is lime; others white and
  underline on hover. Dashboard is "on" for `/artists`, `/artists/videos`, `/artists/images`, and
  `/artists/upload`.
  - Discover → `/artists/discover` (page may 404 until built).
  - Profile → `/artists/profile/{id}` (page may 404 until 1c).
  - Settings → `/artists/settings` for staff; `/artists/preferences` for other artists.
- One lime button in the bar: "Start binding" (upload icon) → `/artists/upload`. This is the only lime
  button on Dashboard (page CTAs there are outline).
- Far right, past a steel divider: display name (or email), email under it when a display name exists,
  and Log out (ghost, white → lime on hover). No separate account menu; no "Creator library" link in
  the bar.
- Phones (under 768px): 56px row, logo only, 40px menu button. Menu lists the same links, Start binding,
  then name / email / Log out. Escape or outside tap closes it; it also closes on navigation.

## Footer (artists shell)
White strip under the page: centered muted text `© 2026 Saivd for Artists` (year fixed for this release).

## Data
Real: the signed-in artist (Auth + Profile contexts). Nothing new.

## Needs from Elon
Nothing. Header lives under `src/app/artists/_components/ArtistHeader.tsx`.

## Older sheet (do not build)
An earlier draft listed Preferences in the bar, a "for Artists" tag wording, and an account menu with
"Creator library" + "Sign out". That is not what shipped. Prefer this file and the live header.
