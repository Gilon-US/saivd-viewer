# Saivd for Artists: build plan, VIEWER repo (Gilon-US/saivd-viewer)

Version 3, Dec 16, 2026. Replaces the Dec 15 plan (v2), which assumed copying pages over from the creator repo.
After Andrew's Dec 16 call with Elon, nothing is copied over. Every viewer page is rebuilt here, in this
repo's own conventions, using the approved designs only as a picture to match.
This file lives at src/app/artists/BUILD_PLAN.md. The reference pack lives at src/app/artists/_reference/.
Its twin for the creator repo lives at src/app/artists/BUILD_PLAN.md in Gilon-US/saivd.

## How the two sides fit (Elon, Dec 14 and Dec 16)
- creator.saivd.io (saivd repo): the artist's full repository. Holds both the unwatermarked file and the
  watermarked copy. Binding, naming, verifying and sign-in. Nothing public may ever point there.
- viewer.saivd.io (this repo): what the world sees. Dashboard, Work page, Profile, Validation pages,
  galleries, licensed links. Every link that leaves Saivd is made here.
- Every link that reaches anyone outside Saivd, public or private, is made here. Never on the creator side.
- Two databases with an air gap. A file reaches the viewer by claim-by-link: the creator makes a one-time
  link, the viewer uses it once to copy the watermarked file across. So pages here read viewer data only.
  Never call the creator's database, API or site from this repo.
- Deleting a piece from the viewer revokes every link to it. The file stays safe on the creator side.
- Licensing links: basic limits only for now (end date, number of views, revoke). No buyer tracking, no
  payments, invoices or contracts: those go to a third-party tool later.
- The Profile is part of Andrew's build: the artist's public portfolio page on the viewer. A Wix tie-in for
  custom artist websites is separate and later. Discovery across artists comes later too.

## How to use this file (every session)
Opener: "Read src/app/artists/BUILD_PLAN.md and src/app/artists/_reference/README.md, then build the next
unchecked item."
1. Take the first item that is unchecked and not BLOCKED or ASK ANDREW FIRST.
2. Read the item's reference sheet in _reference/pages/ and the screenshots it names in _reference/screens/.
3. Branch from a freshly pulled main: cursor/artists-<short-name>. (The PR tool expects the cursor/ prefix.
   If this repo's docs say otherwise, follow them and tell Andrew.)
4. Build only that item. Match the reference for look and wording. Build it with this repo's own components,
   hooks, styling approach and data. Never copy files or code from the creator repo, never import from it.
5. Run lint and tsc. Start the dev server (Node version per .nvmrc) and check the page at 390px and 1440px.
6. Stop and report in plain words: what you built, the local URL, what is real data and what is sample data,
   any rule you couldn't follow, anything left out. Don't commit yet.
7. On Andrew's OK: commit, push, open the PR on his branch, report its number, the preview link and the
   result of the artists-only check. Check the repo docs for any push flag. Never merge. Stop.
8. After it's merged: tick the item ([x] and PR number) in the next PR.
9. One item per PR. If something blocks the item, stop, say what and who it waits on, add a BLOCKED line.
Away mode (only when Andrew says "I'm away... work in away mode"): up to 3 stacked DRAFT PRs, each branched
from the one before, titled "[away n/3] ...". Never merge, never mark ready, never push to main.

## Standing rules (these win over anything else here, including the reference pack)
Scope
- Edit only src/app/artists/**. The artists-only check blocks any PR of Andrew's that changes another file.
- Never touch: /v, /i, /embed, /claim, the API routes, middleware, lib, shared components and hooks,
  package.json, config, env files. Those are Elon's. If an item needs one, stop and report.
- Use the shared player and the shared hooks. Never write your own upload, claim, encryption, verification,
  watermarking or playback.
- No new database fields or tables. No npm audit fix. No new packages without Andrew's OK.
- Before using any table column, hook or API route, check in this repo that it exists. Never guess.
Sample data
- Where the viewer has no data yet (profile fields, link limits, reports), use a sample file in
  src/app/artists/_sample/, clearly named, and show one muted line on the page starting "Preview:".
  Every UI-only control shows its own "Preview:" line and calls no API.
Live data
- .env and .env.local point at a LIVE database. Read-only. Only Andrew's own test media.
- Never claim, delete, revoke or re-share anything while testing without Andrew's OK on the file.
- Stop the dev server when the session ends.
Wording, look
- _reference/WORDING.md and _reference/LOOK.md. In short: say "registered"; never authentic,
  verified, certified, certificate, official, Vault or "pilot"; "artist", not creator or user; sentence
  case, no emoji, no exclamation marks; one solid lime #c9ea6e button per view; deep steel #0f2e3f; Archivo,
  IBM Plex Sans, IBM Plex Mono; player 16:9. Where the mockup's words differ from WORDING.md, WORDING.md wins.
Facts
- Saivd records who registered a piece and when. It doesn't decide who made it.
- Verification is pixel-exact. Any edit or re-encode breaks it. Copies posted elsewhere aren't checked.
- Share only the watermarked copy. Nothing public may link to creator.saivd.io.
- Every external link comes from the viewer, private and limited links included (Andrew, Dec 16: one more
  layer between the outside world and the creator side). The creator side makes no links for the outside.

## Build order

### 0. Set up (do first)
- [ ] 0a. Install this plan and the reference pack (one PR). Done by the install prompt.
- [x] 0b. (PR #20) Inventory, read-only, written into src/app/artists/PAGES.md. List every route under src/app/artists/
      with its file, and what each one does today. Name the hooks and data each page reads (videos, images,
      claim, preferences, profile if any) and the fields they return. Say how this repo styles pages (CSS
      modules, Tailwind or other) and where the header nav lives. Say which routes are open to signed-out
      visitors. Report which Supabase project the env points at, by project ref only. Never print a key.
- [x] 0c. (PR #21) Shared look, one PR. Put the brand tokens from _reference/LOOK.md in one place under
      src/app/artists/_components/ (in this repo's styling approach), and build the small shared pieces the
      pages need: SaivdStamp, the circle artist photo, the lime button, the outline button, the "Preview:" line.
      Rebuild them from the reference; don't copy the creator versions.

### 1. Pages (one PR each, in this order)
- [x] 1a. (PR #22) Header nav and labels. Rename "My Media" to "Dashboard" everywhere, replace the old "SAIVD Artists"
      header with the new one (_reference/pages/HEADER.md). Links: Dashboard, Profile, Preferences. No creator
      library link in the top bar. Studio opens Binding Studio; account menu has Settings and Log out, signed-in
      artists only (Andrew, Dec 16).
- [x] 1b. (PR #23) Library: the existing My Media page (/artists/videos and /artists/images), restyled and
      extended, not a new page. Later Library layout PRs: #25, #26, #27, #29, #30. The page is named Library.
      Outline CTA opens Binding Studio. Real data: the pieces already in the viewer. The shared list hooks
      still return only the first 20 videos and 20 images (open item; PR #24).
- [x] 1c. (PR #31) Profile: the artist's portfolio page at /artists/profile/[handle]. Later layout and Follow
      PRs: #39, #46. Signed-in owner only today. Public Profile without login is still open (needs Elon:
      profile fields on the viewer side, and middleware).
- [x] 1d. (PR #34) Profile editor: /artists/profile/edit. Preview only. "Preview: changes aren't saved yet."
      No photo upload: the photo comes from the live portrait capture on the creator side.
- [x] 1e. (PR #35) Work page: one piece, owner only. /artists/work/video/[id] and /artists/work/image/[id].
      Player, registration record, the piece's links, remove from viewer. Link limits stay UI only until
      Elon ships the link and limit backend.
- [x] 1f. (PR #36) Claim page restyle: /artists/upload with its claim-link tab. Look and wording only.
      Copy-progress screen: PR #45.
- [x] 1g. (PR #37) Preferences restyle: /artists/preferences (QR position). Look and wording only.
      Preferences link in the account menu: PR #42. The QR display options list is still Andrew's to-do
      with Elon.
- [x] Discover. (PR #40) /artists/discover.
- [x] Pricing. (PR #44) /artists/pricing.

### 2. Validation page look (Elon's routes)
- [ ] 2a. ASK ANDREW FIRST. /v/[id] and /i/[id] are outside src/app/artists, so the artists-only check blocks
      edits there. Build the new look as a screen component in src/app/artists/_viewer/ValidationScreen.tsx
      that takes its data through props, preview it signed in at /artists/preview/validation/[id], and hand
      it to Elon to mount. Reference: _reference/pages/VALIDATION.md. Still open: Validation page look.

### Open items (on main, not done)
- Public Profile without login. /artists/profile/[handle] still needs a signed-in owner. Opening it to
  signed-out visitors needs Elon (profile fields on the viewer side, and middleware).
- Validation page look (item 2a).
- Library limited to the first 20 videos and 20 images. The shared hooks default to limit 20. PR #24
  (hooks and API, outside this folder) is still open.

### 3. Later (not now)
- Public discovery home, licensing request page, "Join as an artist" page, report a copy, takedown kit,
  subscribe. Galleries that hold several artists (Shutterstock, Agentic TV) come with Elon's gallery work.

## Elon handoffs (raise one at a time, only when it blocks)
- Stuck playback in the viewer: a piece doesn't change when you try to play another one (Elon's Dec 16 to-do).
- Where profile fields (name, photo, bio, website, socials) live on the viewer side.
- Opening /artists/profile/[handle] to signed-out visitors.
- Link limits backend: end date, view count, revoke, per piece.
- Automatic creator-to-viewer links and sign-in (Elon exploring).
- QR backend for display options; each piece's QR should open its Validation page.
- One free-text field for file details, sealed date and time, and the artist's remarks (Elon investigating).
- Mounting the new Validation page look (2a).
- Image fallback: /i/ must never fall back to the unwatermarked file.
- Who merges Andrew's viewer PRs.

## Open decisions (Andrew)
- Teaser or full clip on the Validation page. ID check provider. Real link limits and prices.
- Screen names: _reference/PAGE_MAP.md proposes them. Confirm with Elon (the notes left this unassigned).

## Before anything goes public (checklist, not an item to build)
- [ ] Playback works for signed-out visitors on the viewer.
- [ ] Image fallback fixed (Elon).
- [ ] "ID checked" connected to a real check, or removed.
- [ ] No banned words on any public page. Every UI-only feature carries its "Preview:" line, or is hidden.
- [ ] No sample data on a public page.
- [ ] Nothing public links to creator.saivd.io.
