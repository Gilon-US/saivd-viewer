# Library (plan item 1b)

## What it's for
The artist's home in the viewer: everything they've brought over from Binding Studio, ready to share.
It is today's page at `/artists/videos` and `/artists/images` (formerly My Media / Dashboard),
relabeled Library and given more function. Not a new page. Keep everything that works today
(playback, Copy link, the claim flow it opens). Addresses stay the same; only labels change.

## Top to bottom
1. Header row. Left: eyebrow "Library" and the headline "Ready to publish, license and share." Right:
   counts on one small muted line, and under them a search field with a clear (x) button.
2. Toolbar above the Videos and Images tabs. Left: Date filter. Right: Sort. When filtered:
   "Showing {x} of {y}" and "Clear all".
3. Grid of cards at their real proportions. Each card: thumbnail (reserves its space), duration badge
   (mm:ss) if the record has one, title or file name, "Registered {date}", small SaivdStamp, Copy link,
   and the card opens the Work page.
4. Outline CTAs under search: "Add from Studio" (opens Binding Studio at creator.saivd.io/artists,
   same tab) and "Paste a claim link" (opens `/artists/upload`). The header's one lime button remains
   "Start binding".
5. Empty state for a new artist: "Nothing here yet. Add work from your Binding Studio." with
   "Add from Studio".
Phones under 720px: headline, counts, search full width, filters wrap, sort on its own line.
Toolbar controls are light outline controls on white; no lime fill or lime text in the Library body.

Browser tab title: "Library | Saivd for Artists".

## Color
Locked Dec 17 (Andrew). Library only (`/artists/videos` and `/artists/images`).

- Page body is white / ice light. Same layout as before.
- The site header bar stays Deep Steel and is unchanged (lime "Start binding" stays lime there).
- No lime on white in the Library body: no lime text, lime fill, or lime solid buttons on the page.
  Where lime was used on cards or chips, use dark (Deep Steel) type and borders with a thin lime accent
  (e.g. selected card inset bar, watermarked chip left edge, eyebrow square, checkbox accent).
- Toolbar Date / Sort / View / Select (from the dark PR #25 treatment) use light versions: white fields,
  gray borders, Deep Steel labels and type, ice hover. Active View segment may use Deep Steel fill with
  white type.
- Cards, filters, tabs, share outlines, and the empty state use dark type and muted slate on white so they
  read cleanly. Card ground is white with gray borders (not Deep Steel cards on white).

## Real data and sample data
Real: the pieces the viewer hooks already return. Search, filter and sort run on that list in the browser.
No new API calls. Copy link is enabled only when a piece has its watermarked copy; otherwise
"Watermark this first to share it."

## Needs from Elon
Nothing for this item. Opening a card goes to the Work page (item 1e); until that exists, keep today's behavior.

## How the creator version works
Read from the creator repo's artists home (origin/main). Description only. Binding Studio works on the
creator's own files (it can upload, watermark, delete and download); the viewer Library does not, so
only the look and the browsing behavior carry over.

Page ground and width: a plain white page under the Deep Steel bar. Content is held to 1200px, centered, with side padding of 16px (phones) up to 48px (wide screens). Sections are stacked with about 24px between them.

1. Header row. Left: a small mono eyebrow (12px, capitals, letter-spaced, steel blue, with a little lime square in front). Viewer eyebrow is "Library". Under it the headline "Ready to publish, license and share." in Archivo extra bold, 32px on phones growing to 56px, tightly spaced, Deep Steel.
   Right: counts and search; page CTAs are outline ("Add from Studio", "Paste a claim link"). Lime "Start binding" lives in the site header, not this row.

2. Toolbar, one row, wrapping on narrow screens. Date, Sort, View (List / Compact / Full), Select, then tabs Videos / Images with page range controls.

3. The grid in List, Compact, or Full view (see shipped UI). Empty: "Nothing here yet. Add work from your Binding Studio."

Things the viewer Library should not take from Binding Studio: upload, create or replace watermark, delete, download, featuring pieces on a profile, or the vault line. The viewer's own plan above wins. What carries over as a look: the white page, the one lime button in the header, the eyebrow plus big headline, the light outline toolbar controls, white cards on the light page, the tab underline style, the duration badge, and the compact thumbnail wall with its column counts.
