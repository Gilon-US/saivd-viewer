# Dashboard (plan item 1b)

## What it's for
The artist's home in the viewer: everything they've brought over from the creator side, ready to share.
It is today's My Media page (/artists/videos and /artists/images), relabeled and given more function.
Not a new page. Keep everything that works today (playback, Copy link, the claim flow it opens).

## Top to bottom
1. Header row. Left: eyebrow "Dashboard" and the headline. Right: counts on one small muted line, and under
   them a search field with a clear (x) button.
2. Toolbar above the Videos and Images tabs. Left: Date filter. Right: Sort. Tabs show filtered counts,
   e.g. "Videos (3)". When filtered: "Showing {x} of {y}" and "Clear all".
3. Grid of cards at their real proportions. Each card: thumbnail (reserves its space), duration badge
   (mm:ss) if the record has one, title or file name, "Registered {date}", small SaivdStamp, Copy link,
   and the card opens the Work page.
4. The one lime button: "Add from my library". It opens the creator library (creator.saivd.io, same tab),
   where the artist picks work to send over. Beside it, an outline button "Paste a claim link" (opens the
   existing claim page, /artists/upload).
5. Empty state for a new artist: "Nothing here yet. Add work from your creator library to share it." with
   the same lime button.
Phones under 720px: headline, counts, search full width, filters wrap, sort on its own line.
Toolbar controls are outline buttons on deep steel; no lime in the toolbar.

## Real data and sample data
Real: the pieces the viewer hooks already return. Search, filter and sort run on that list in the browser.
No new API calls. Copy link is enabled only when a piece has its watermarked copy; otherwise
"Watermark this first to share it."

## Needs from Elon
Nothing for this item. Opening a card goes to the Work page (item 1e); until that exists, keep today's behavior.

## How the creator version works
Read from the creator repo's artists Dashboard (origin/main). Description only. The creator Dashboard works on the creator's own library (it can upload, watermark, delete and download); the viewer's does not, so only the look and the browsing behavior carry over.

Page ground and width: a plain white page under the Deep Steel bar. Content is held to 1200px, centered, with side padding of 16px (phones) up to 48px (wide screens). Sections are stacked with about 24px between them.

1. Header row. Left: a small mono eyebrow (12px, capitals, letter-spaced, steel blue, with a little lime square in front). It reads "{Display name} Dashboard", or just "Dashboard" if there is no name. Under it the headline "Everything you've bound, in one place." in Archivo extra bold, 32px on phones growing to 56px, tightly spaced, Deep Steel.
   Right, stacked and right-aligned: a small block that reads "Saivd Vault currently holds:" (13px gray) and under it, for example, "3 Videos • 2 Images" (it shows "…" while loading, and says "Video" or "Image" in the singular for 1). Under that a small underlined steel-blue link, "View profile". Under that the lime button "Start binding" (32px tall, upload icon).
   On phones (560px and under) the lime button moves out of this block and sits beside the search field instead.

2. Toolbar, one row, wrapping on narrow screens. A search field first, with a small Saivd shield icon inside it, the placeholder "Search your registered work", and a clear (x) button once something is typed. Then a labeled "Sort" dropdown (Newest first, Oldest first, Name A to Z, Name Z to A, Featured in Profile; the labels shorten to Newest, Oldest, A to Z, Z to A, Featured on small screens). Then a "Filter" button that opens a panel. On desktop a "View" switch with two buttons, "Compact" and "Full", sits at the end (it is hidden on phones, which always use Compact).
   The Filter panel, titled "Filters" (a dropdown on desktop, a sheet on phones, closes with Escape or a click outside) holds groups of choices: "File type" (built from the types actually present), "File size" (Under 10 MB, 10 to 100 MB, 100 MB to 1 GB, Over 1 GB), "Date" (All time, Last 7 days, Last 30 days, This year) and "Length" (Under 1 min, 1 to 5 min, 5 to 20 min, Over 20 min; only on the Videos tab and only if the records carry a length). It has a "Clear" button and a "Done" button at the bottom.

3. A row with, on the left, a "Select" button (checkbox icon). Pressed, it turns to "Done" and shows "Select this page", "Clear", "Add to profile", "Remove from profile" and "{n} selected". On the right, page controls: previous and next arrows, the page position, and an "Items per page" choice. Page size is 20 by default, with 10, 20 or 50 to choose from.
   When any search, filter or sort is active, a line appears: "Showing {x} of {y}" then a "Clear all" link.

4. Tabs "Videos" and "Images" (15px, dark text; the current tab is bold with a 3px dark underline; no counts on the tabs themselves; the counts live in the vault line above). Switching tabs clears any length filter.

5. The grid, in one of two views:
   Compact (the default): a dense wall of small square thumbnails, 8 across on wide screens, 6 under 1200px, 4 under 768px, 3 under 420px, 10px gaps (6 to 8px on small screens). Each tile shows the thumbnail with a small status chip in a corner and two tiny round icon buttons in the other: "more" (three dots) which expands the tile into a larger panel, and a link icon that is switched off and says "Public link coming soon". Under each tile: the file name (one line, cut with ...) and a small "On profile" switch. In select mode each tile gets a checkbox. An expanded tile shows the same content as a Full card, with a "Collapse" button.
   Full: cards at least 15rem wide, filling the row (auto-fit columns), 14px gaps, every card in a row the same height. Each card is a Deep Steel (#0f2e3f) box with a steel border, rounded 6px, 16px padding, light text. Top to bottom: the title (and a small detail line: length, file size, type, "Uploaded {date}") with a delete (trash) icon button at the right; the "On profile" switch; a colored status chip ("Watermarked", "Preparing", "Needs watermark" or "Failed"); the thumbnail in its real proportions (16:9 when unknown), with a duration badge such as 1:24 in a corner for videos; beside or below it the share panel with a "Public link coming soon" button (switched off) and an "Open work page" button, plus "Download watermarked .saivd" and a "more" menu (View original, Replace watermarked copy, Delete watermarked copy, Open work page). If a piece has no watermarked copy, the thumbnail area says "No watermarked copy yet" (or "Preparing…") and there is a "Create watermark" button.
   Clicking the thumbnail of a watermarked piece plays it in the shared player. The title of the card does not link anywhere; "Open work page" does.

6. Empty and error words. Loading: "Loading videos…" / "Loading images…". Nothing yet: "No videos yet" with "Upload your first video to get started." (and the image equivalent), plus an upload button. Nothing matches a search or filter: "No registered work matches." with a "Clear filters" link.

Things the viewer's Dashboard should not take from this page: upload, create or replace watermark, delete, download, featuring pieces on a profile, the "Start binding" button and the vault line. The viewer's own plan above wins. What carries over as a look: the white page, the one lime button, the eyebrow plus big headline, the outline toolbar controls, the Deep Steel cards on the light page, the tab underline style, the duration badge, and the compact thumbnail wall with its column counts.
