# Validation page look (plan item 2a, ASK ANDREW FIRST)

## What it's for
The public page for one piece, at /v/[id] and /i/[id]. Share links and QR codes open it. Elon owns the
routes; Andrew builds the look as a screen Elon mounts.

## Top to bottom
1. Slim dark bar: Saivd wordmark only.
2. The piece first: player 16:9 (or the image), with the credit line under it.
3. The credit line opens the registration panel: SaivdStamp, "Registered by {artist}", date and time, record
   ID in mono, file name, the rights line and its note, and the scope line.
4. Artist strip: circle photo, name, "See all work by {artist}" (to the Profile).
5. "More from {artist}": a row of the artist's other pieces.
6. Footer lines.
Download of the unwatermarked file never appears here.

## Build
As src/app/artists/_viewer/ValidationScreen.tsx taking all data through props, previewed signed in at
/artists/preview/validation/[id]. Elon mounts it on /v and /i.

## Needs from Elon
Mounting it; teaser or full clip (Andrew's pick); image fallback fix.
