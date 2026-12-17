# Work page (plan item 1e)

## What it's for
The owner's page for one piece in the viewer: see it play, see its registration record, and control who can
open it through links with limits. Visitors never see this page.

## Address
/artists/work/video/[id] and /artists/work/image/[id]. Owner only.

## Top to bottom
1. Header: the large SaivdStamp, the title, "Registered by {artist} on {date}." (see screens/workpage-header-*).
2. Player, 16:9, the shared player only, with the credit line under it.
3. Registration record (eyebrow "Registration record"): Registered by, Registered on, File, Record ID (mono),
   and the scope line.
4. Links to this piece: a list of links, each with its limits (ends on, number of views, or no limit), views
   so far if available, Copy and Revoke. "Make a link" opens a small form for the limits. The one lime button
   on the page is "Make a link".
5. Copy the plain Validation page link (no limits) as an outline button.
6. At the bottom, quiet: "Remove from viewer" with its confirm step.
Images: the same, with the image instead of the player.

## Real data and sample data
Real: the piece, its record, its Validation page link. Sample: the link list and limits, from
_sample/links.ts, with "Preview: link limits aren't live yet." Make a link, Revoke and Remove from viewer are
UI only until Elon's backend exists: they show their Preview line and call nothing.

## Needs from Elon
- Link limits backend: end date, view count, revoke.
- Remove from viewer (revokes every link).
- Stuck playback fix in the viewer.
- The free-text details field (file details, sealed date and time, the artist's remarks), once he adds it.

## How the creator version works
Read from the creator repo's artists Work page (origin/main). Description only. The creator Work page has no link limits and no Remove button; only the header, stamp, player and record carry over as a look.

Page ground: a soft light gray-blue wash, fading from #e8eef1 at the top to #f3f5f6 in the middle and #eef1f3 at the bottom. Content is held to 1080px, centered, with 16px to 36px side padding. About 16px of space above the content and 40px below.

Layout: two columns from 900px wide upward, one column below that. In the two-column layout the left (record) column takes about two thirds (1.15 parts) and the right (player) column about one third (0.55 parts), 18px apart; on phones the record panel comes first and the player under it. (Check this against the approved screenshots: the proportions are as built, and the player column is the narrower one.)

Left: the record panel. A Deep Steel-ish dark teal box (#102a36), 4px corners, 16px/18px padding, with a 3px lime line along its top edge and a very faint ring pattern in lime at its top right. Light text (#e8eef2). Top to bottom:
- A heading block. Eyebrow "SAIVD" (mono, 11px, capitals, letter-spaced, lime). Title "Registered with Saivd" (Archivo extra bold, 20 to 24px, white). Under it "Video" or "Image" and " · Registered {short date}" in small faint text (e.g. "Video · Registered Dec 8, 2026").
  At the top right of the panel, the stamp: the seal at 72px (64px under 900px wide, 56px under that) with the word "Registered" under it in tiny lime mono capitals (10px).
- An identity link (the whole row goes to the Profile): a 64px round photo (a first-letter circle if there is no photo), then the artist's name large and white (20 to 26px) and under it "Registrant · {short date}" in small gray text.
- A statement in white 14px: "This file was registered by {name} on {date}." (without "on {date}" if the date is missing).
- A note in smaller text: "Saivd records the registrant and the time of registration for this exact file. An edited or re-encoded copy will not match this record."
- A thin line, then a link "All work by {name} →".
- An outline button across the full width (lime border, white text, 36px tall, 2px corners): "License this clip" (or "License this image"). It opens a small box saying "Licensing is not open yet. When it is, requests will start here. Nothing is charged until you accept." with the line "Preview: licensing isn't connected yet." and a "Close" text button.
- A fold-out titled "Record details". Open, it lists label and value rows (label in a narrow left column, about a third): Registered by; Registered on (full date and time); Title; Caption; File (file name); Type (Video or Image); Saivd status (Watermarked, Preparing, Needs watermark or Failed); C2PA (original) with status and issuer; Location; On profile (Yes or No). Empty values show a dash. Under the list: "C2PA reflects the original file at bind time. Saivd watermark status is separate and applies to your processed copy."

Right: the content column. Top to bottom:
- A tiny mono label, "REGISTERED CONTENT" (10px, capitals, gray).
- The stage: a 16:9 box with 4px corners and a soft shadow, near-black (#0b1c26). The file title sits in a small tag over its corner. A video shows its thumbnail with a round play button (44px disc with a play triangle) in the middle; clicking it opens the shared player. An image shows the picture itself. While loading, or if there is no watermarked copy yet, the box shows diagonal dark stripes and the word "Loading…" or the status name. A video with no thumbnail stays striped.
- Under it, the file's name (the title), a caption if one exists, and a small line like "Video · {first name} / Saivd · Watermarked copy" (or the status if not ready).
- Two outline buttons (dark border on the light ground, 36px tall): "Public link coming soon" (switched off) and "Download" (only when a watermarked copy is ready; it downloads the .saivd file).

If the piece cannot be found: "We couldn't find this registration record." with a "Back to dashboard" button.

What carries over as a look: the dark record panel with its lime top line and the stamp at 72px top right, the round artist photo with big name, the plain-sentence statement and its note, the 16:9 dark stage with the round play button, the tiny mono labels, and the light wash behind. Not carried over: the license panel, Record details extras like C2PA and Location, the disabled public link, the Download button (the viewer plan wins on all of those).
