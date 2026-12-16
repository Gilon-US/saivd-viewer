# Saivd for Artists: build plan, VIEWER repo (Gilon-US/saivd-viewer)

Written Dec 15, 2026 for the two-repo split.
This file lives at src/app/artists/BUILD_PLAN.md in Gilon-US/saivd-viewer. Its twin for the creator repo lives
at src/app/artists/BUILD_PLAN.md in Gilon-US/saivd. Build here only what this file lists.

## Which repo does what (Elon, Dec 14)
- viewer.saivd.io (this repo): dashboard, work cards, profiles, discovery, and every link that leaves Saivd
  (share links, QR, public pages). All external links are made here.
- creator.saivd.io (saivd): binding, naming, verifying and sign-in only. Never link to it from anything public.
- Elon's DRM concept (Dec 15): the viewer is licensed distribution run by gallery managers, with per-link
  licenses (dates, views, region, revoke, log). Galleries come first; the discovery platform comes later,
  once artists post into viewer galleries. Stage 1 leaves out the creator-to-gallery rights grant and
  identifying the audience.

## How to use this file (every session)
Opener: "Read src/app/artists/BUILD_PLAN.md, then build the next unchecked item."
1. Take the first item that is unchecked and not BLOCKED or ASK ANDREW FIRST.
2. Build only that item on its own branch (artists/<short-name>) from a freshly pulled main.
3. Run lint and tsc. Start the dev server (Node 20 per .nvmrc) and check the page loads.
4. Stop and report: what you built, the local URL, any rule you couldn't follow, anything left out. Don't commit yet.
5. On Andrew's OK: commit, push, open the PR, report its number, the preview link and the result of the
   artists-only check. Check the repo's docs for any push flag; don't assume the creator repo's. Stop.
6. After it's merged: tick the item ([x] and PR number) in the next PR.
7. One item per PR. If something blocks the item, stop, say what and who it waits on, add a BLOCKED line.
Away mode works as in the creator plan: up to 3 stacked DRAFT PRs, never merge, never push to main.

## Standing rules (these win over anything else here)
Scope
- Edit only src/app/artists/**. GitHub's artists-only check blocks any PR of Andrew's that changes another file.
- Never touch: /v, /i, /embed, /claim, /dashboard, the API routes, middleware, lib, shared components,
  package.json or config. Those are Elon's. If an item needs one, stop and report.
- Use the shared hooks and the shared player. Never write your own encryption, verification or playback.
- No new database fields or tables. No npm audit fix. No new packages without Andrew's OK.
Live data
- .env and .env.local point at the LIVE viewer database. Read-only. Only Andrew's own test media.
- Stop the dev server when the session ends.
Wording, look and data facts: the same as the creator plan. In short: say "registered"; never original,
protected, authentic, verified, certified, certificate, official, Vault or "pilot"; "artist", not creator or
user; sentence case, no emoji, no exclamation marks; one solid lime #c9ea6e button per view; deep steel #0f2e3f;
Archivo, IBM Plex Sans, IBM Plex Mono; player 16:9; verification is pixel-exact; check a column or route exists
before using it. Every UI-only feature shows one muted line starting "Preview:" and calls no API.

## Build order

### 0. Find out what's here (read-only, do first)
- [ ] 0a. Inventory. List every route under src/app/artists/ and what PR 11 brought in. Compare with the creator
      repo's Dashboard, Work page, Profile, Profile editor and src/app/artists/_components (SaivdStamp and the
      rest): what already exists here, what's missing. Report which Supabase project each repo's env points at,
      by project ref only. Never print a key. Write the result into PAGES.md in this repo (new file if none).
- [ ] 0b. BLOCKED until Andrew and Elon decide: how the owner pages move from the creator repo (Andrew ports
      them into src/app/artists/ here, or Elon moves them). Section 1 waits on this.

### 1. Owner pages, ported from the creator repo (one PR each, after 0b)
Port, don't redesign. Keep the look and wording already merged on the creator side.
- [ ] 1a. Profile and Profile editor (creator PRs 35, 36, 50, 52).
- [ ] 1b. Dashboard (locked design; creator PRs 34, 41, 42, 52, 57, 58, 60).
- [ ] 1c. Work page with the big SaivdStamp (creator PRs 39, 40, 47).
- [ ] 1d. Share controls on these pages, pointing at the viewer's Validation page. BLOCKED until Elon confirms
      public playback and the share address on viewer.saivd.io.

### 2. Visitor screens (built in src/app/artists/_viewer/, previewed signed in at /artists/watch/*)
The public routes themselves (/v, /i and new ones) are Elon's. Each screen takes its data through props or one
small data file, so Elon can mount it on a public route without changing it.
Viewer chrome (build with 2a): dark top bar with the Saivd wordmark, Discover, "Search artists and work",
Sign in, and a small "For artists" link. No Upload, Bind, Dashboard or Settings. A signed-in artist sees
"Open studio". Footer: "Trace it. Trust it." and "Saivd records who registered a piece and when. It doesn't
decide who made it, or whether what it shows is true."
- [ ] 2a. Validation page screen. /artists/watch/v/[id] and /artists/watch/i/[id]. Media first, 16:9 player.
      A newspaper-style credit line under it, "Video: {artist} / Saivd · Details" ("Photo:" for images), opens
      the registration panel: SaivdStamp, "Registered by {artist}", date and time, record ID in mono, file name,
      rights line "© {year} {holder}" with "As stated by {first} when registering...", and "What plays here is
      the file {first} registered. Copies posted elsewhere aren't checked." Artist strip with circle photo,
      Subscribe (UI only, free email account gate) and "See all work by {artist}". "Ask to license this clip".
      "Seen this clip somewhere else? Report a copy" (UI only). "More from {artist}". Original download for
      images only, never video. If playback fails even signed in, stop and report.
- [ ] 2b. Artist page, visitor view. /artists/watch/a/[handle-or-id]. The same layout as the Profile (reuse its
      components, don't fork them). Thumbnails open the Validation page. Subscribe is the one lime button, with
      the free email account gate. "Visit {first} on" socials. A quiet "Join as an artist" band. No "ID checked".
- [ ] 2c. Public discovery home. /artists/watch. Consumer tone. Featured 16:9 player with the credit line.
      Filters: category (the creator repo's categories.ts list; copy it into _viewer/), format (video or image),
      location (the artist's city). Sort newest first. Search by artist name (titles once the columns are
      confirmed). The visitor's pick is saved on the device with "Saved on this device". Rails: "New on Saivd",
      "New in {category}", "Artists to know". Featured list in _viewer/featured.ts, Andrew's test clips until he
      gives real ones. No ranking algorithm. "Preview: accounts, subscriptions and search aren't live yet."
- [ ] 2d. Licensing page. /artists/watch/license/[id]. Visitor gate, then three options with sample prices in
      _viewer/license-options.ts (Social repost $75, Podcast or web show $250, Ad or broadcast $600, marked as
      samples), a request form and an un-ticked checkbox: "I understand this is a request, not a license...".
      UI only, nothing sent or charged.
- [ ] 2e. Join as an artist page. /artists/watch/join. A short pitch, three points, one lime button to the existing
      sign-in (check which route, read-only). ID checks and payouts get a "Preview:" line.

### 3. Owner extras (UI only, after section 1)
- [ ] 3a. ASK ANDREW FIRST. Copy reports and license requests on the Dashboard (sample rows, Preview line).
- [ ] 3b. Takedown kit on the Work page: a ready notice per platform with the Saivd record attached; the artist
      reviews, signs and sends it themselves; nothing sent from the page.
- [ ] 3c. ASK ANDREW FIRST. Post to channels on the Work page (lowest priority).

Not Andrew's code: the player's display options (credit strip, panel that slides up while the clip keeps playing,
badge) are Ido's. The spec is with Andrew. Use the shared player as it is.

## Elon handoffs (BLOCKED until Elon does them; raise one at a time, only when it blocks)
- Public playback on the viewer's /v and /embed: it failed verification for visitors on the creator side Dec 10.
  Untested on the viewer.
- Mounting the _viewer screens on public routes and the final addresses (needs Andrew's pick).
- Sign-in on the creator side carrying through to the viewer (Elon is building it).
- QR target: each item's QR should open its Validation page on the viewer.
- Share previews (og:image and title). When they ship, rewrite the "How sharing works" text (SWAP_PLAN.md).
- Image fallback: /i/ must never fall back to the unwatermarked original.

## Open decisions (Andrew)
- How the owner pages move (0b). Teaser or full clip on the Validation page. ID check provider. Licensing flow and
  real prices. Final name and consumer address. Featured list at launch. Galleries-first scope from Elon's DRM paper.

## Before anything goes public (checklist, not an item to build)
- [ ] Public playback works for visitors on the viewer (Elon).
- [ ] Image fallback fixed (Elon).
- [ ] "ID checked" connected to a real check, or removed.
- [ ] Title, caption and category columns confirmed (Elon).
- [ ] No banned words on any public page. Every UI-only feature carries its "Preview:" line, or is hidden.
- [ ] Nothing public links to creator.saivd.io.
