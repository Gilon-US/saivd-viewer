# Header (plan item 1a) — as shipped

## What it's for
The bar on top of every signed-in artist page in the viewer.

## Shipped look (pixel copy of creator, Dec 17)
Exact copy of creator `src/app/artists/layout.tsx` header + `pilot.module.css` `.nav` … (before `.footer`),
including Lockup SVG, Google Fonts link, account chevron menu (Settings, Log out), phone menu.
Styles: `_components/artist-header.module.css`. Markup: `_components/ArtistHeader.tsx`.

Viewer-only differences:
- Links: Studio → `https://creator.saivd.io/artists/dashboard` (same tab); Library → `/artists/videos`
  (marked current for `/artists`, videos, images, upload); Profile / Discover as today.
- Name and email from the viewer’s signed-in artist.
- Settings href: staff → `/artists/settings`, others → `/artists/preferences`.

Do not restyle the bar independently of creator.
