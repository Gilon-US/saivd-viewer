# Profile (plan item 1c)

## What it's for
The artist's public portfolio page on the viewer: who they are, their registered work, and a way to follow
them. "A funnel for Saivd sign-up and for the artist's own revenue and social community." The artist comes
first. It's public, so it has to be finished to that standard.

## Address
/artists/profile/[handle]. Signed in only until Elon opens it to visitors.

## Top to bottom
This follows the creator version described at the bottom of this sheet. It has two deliberate changes: no lime
ring around the photo, and each tile opens that piece's Validation page instead of playing in place.
1. Header: a full-width Deep Steel band. On the left, the circle photo, with no ring around it. Next to it,
   the name in large white, with the "ID CHECKED" pill beside the name. Pressing the pill opens a small
   popover that says "This mark will mean the artist completed a one-time ID check." and "Preview: ID checks
   aren't live yet." The pill is only a preview; it never shows a real check. Under the name, the one-line
   bio (the first sentence of the bio). Under that, the tabs Videos / Images / About: a tab with nothing in
   it is hidden, and there are no counts on the tabs.
2. Buttons, on the right of the band. "Subscribe" is the one lime button. "Share profile" is an outline button
   beside it. Both are UI only: pressing either shows the line "Preview: not live yet" under them. For the
   owner only, an outline "Edit profile" link to the Profile editor stays in place (kept on purpose;
   Subscribe is still the only lime button). Under the buttons, a row
   of small round outline social icons (Instagram, YouTube, TikTok, X, Facebook and Website, only the ones the artist has filled in), each opening in a new tab. Phones: the buttons and icons drop under the
   name.
3. Under the band, on a light ground, the work area. A row with search and sort, right-aligned. The grid is
   made of tiles with a 16:9 thumbnail, a small kind badge (play for video, picture for image), a length badge
   on videos, and the title under it. Featured pieces come first, then the rest in the chosen sort order.
   Each tile opens that piece's Validation page: /v/[id] for a video, /i/[id] for an image. It does not play
   in place. Page controls appear when there is more than one page.
4. About tab (replaces the grid): the first sentence of the bio large, then the rest of the bio, then
   "In {first}'s own words. Saivd doesn't check what's written here."
5. Last, quiet: a "Make work of your own?" strip with "Join as an artist" (text link).
Not on this page: no side card or dark card, no stats ("Clips registered", "On Saivd since"), no website
button, no "Find {first} on" pills, no "Read {first}'s full bio" link, no collections.
No real "ID checked" mark until a real check exists. The pill above is shown as a preview with its popover
only, and it must not read as a real check.

## Real data and sample data
Real: the artist's pieces in the viewer (the same hook the Dashboard uses, filtered to this artist).
Sample: name, photo, bio and social links, from src/app/artists/_sample/profile.ts, with "Preview: sample
profile details until profiles are connected." Which pieces are featured is sample too until Elon says where
it is saved. Subscribe and Share profile are UI only with their Preview line. The ID CHECKED pill is a preview
only.

## Needs from Elon
- Where profile fields (name, photo, bio, social links) live on the viewer side (or how they come over from
  the creator side).
- Opening this address to signed-out visitors.
- The Validation pages (/v/[id], /i/[id]) that every tile opens must play for visitors.

## How the creator version works
Read from the creator repo's artists Profile (origin/main). Description only. This is the signed-in artist's own view of their profile; the creator version is the layout to follow (it is a Deep Steel header with tabs and a work grid), and it now wins over the old plan list. Follow it, with the two deliberate changes named at the end of this section.

Page ground: ice gray (#f5f6f8) with dark slate text. Content held to 1200px, centered, side padding 16px (phones) to 48px (wide).

1. The header: a full-width Deep Steel (#0f2e3f) band, about 30px of padding above and 18px below. Inside, three columns on desktop: the photo, the text, the buttons.
   - Photo, left: a 140px circle, picture cropped to fill, with a 3px lime ring around it (the viewer leaves the ring out). If there is no photo it is an empty steel-green circle.
   - Text, middle: first row has the artist's name in Archivo extra bold, white, 30 to 46px, tight. Right after the name, a small pill reading "ID CHECKED" (outlined in white, mono 11px capitals, with a tiny round check). Pressing it opens a small popover: "This mark will mean the artist completed a one-time ID check." and "Preview: ID checks aren't live yet." Under the name: the first sentence of the bio in IBM Plex Mono, 14px, pale gray-blue, at most about 58 characters wide. Under that the tabs.
   - Tabs: "Videos", "Images", "About" in Archivo 15px semibold, white, 28px apart, on a thin steel line; the current tab is lime with a 3px lime underline. A tab only appears if it has something: Videos if there are featured videos, Images if there are featured images, About only if the bio has more than its first sentence. With nothing at all, only Videos shows. No counts on tabs.
   - Buttons, right (a 280px wide stack, right-aligned): row one has "Subscribe" (lime fill, Deep Steel text) and "Share profile" (white outline); row two has "Edit profile" (white outline, on the right half, links to the profile editor). Pressing Subscribe or Share shows a small line, "Preview: not live yet", under them. Buttons are 36px tall with 8px corners and bold 14px text.
   - Under the buttons, if the artist has any links: a mono caption "VISIT {FIRST NAME} ON" (11px, capitals, pale) and a row of 30px round outline icon buttons, one per link in this order: Instagram, YouTube, TikTok, X, Facebook, Website. Each opens in a new tab and shows its name on hover.
   On screens under 1100px the buttons drop under the text, flush left. Under 860px the photo and name share the first row and everything else runs full width underneath.

2. The work area, on the ice gray ground, 24px below the header.
   - A row of tools, right-aligned: a search field (34px tall, white, thin steel border, the little Saivd shield icon inside, placeholder "Search {first name}'s work", up to 320px wide) and a sort dropdown (same height, white) with "Newest first", "Oldest first" and "Title A to Z".
   - If there is more than one page, page controls: previous and next arrows, page position, and an items-per-page choice (10, 20 or 50; the default is 20).
   - The grid: tiles with a 16:9 thumbnail (6px corners, striped dark placeholder if there is none), 4 across on desktop, 3 under 1100px, 2 under 560px or so, 1 on the narrowest phones; gaps 18px down and 14px across. Each thumbnail has a small dark rounded badge at its bottom left, a play triangle for video or a picture icon for image, and for videos a length badge at the bottom right in mono, such as 1:24. Under the thumbnail the title in Archivo bold 14px, Deep Steel, one line cut with "...". On hover the thumbnail lifts 3px with a soft shadow and the title underlines.
   - Only pieces the artist has marked "On profile" appear, and only ones that have a watermarked copy. (In the viewer, the artist's pieces all show, featured ones first.) Pressing a tile opens that piece over the page: a video opens in the shared player; an image opens full screen on a dark 78% black backdrop with a "Close" button at the top. (This is the creator's "verified" view of the piece. In the viewer, a tile opens that piece's Validation page instead, /v/[id] or /i/[id].)
   - Words when empty: "Loading…"; "Nothing matches." with a "Clear search" link; "No videos registered yet." or "No images registered yet."

3. The About tab replaces the grid. A narrow column, up to 720px: the small mono eyebrow "ABOUT {FIRST NAME}" (lime square in front), then the first sentence of the bio large (Archivo bold, 26 to 40px, Deep Steel), then the rest of the bio at 17 to 20px, then after a thin rule, the note "In {first}'s own words. Saivd doesn't check what's written here."

4. Last, a quiet strip: on the left "Make work of your own?" (Archivo bold 16px) with "Bind it on Saivd before you post it. Your name and the date are bound to the exact file." under it; on the right an underlined link "Join as an artist →".

Where the data comes from on the creator side: the artist's display name, photo, bio, and links are real profile fields; featured pieces are the ones switched "On profile" in their library. There is no location, art form, website card, stats block or "Clips registered" count in the creator version.

What carries over as a look: the Deep Steel band, the circle photo (without the ring), the big white name, the mono one-line bio, the lime current-tab underline, the round outline social icons, the search and sort tools, the 16:9 thumbnail tiles with kind and length badges, the big-quote About page, and the quiet "Make work of your own?" strip. What differs from the creator version (the only two deliberate changes): the photo has no lime ring, and each tile opens that piece's Validation page (/v/[id] or /i/[id]) instead of opening it over the page.
