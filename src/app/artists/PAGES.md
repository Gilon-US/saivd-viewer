# Artist pages in the viewer: inventory (plan item 0b)

Written Dec 17, 2026 from `main` at c6d339d (build plan PR #19 merged; it only added documents, so the
routes below are the same as before it). Read-only: nothing else was changed.
All paths are in this repo (Gilon-US/saivd-viewer). Where a page leans on code outside
src/app/artists, that code is named so nobody edits it by accident.

## 1. How the pages are styled
- Tailwind CSS 4 (classes written inline in the pages) plus the shared Shadcn primitives in
  src/components/ui (Button, Input, Label, Alert, loading spinner). Colors come from src/app/globals.css.
- No CSS modules anywhere in the repo, no styled-components. The artist pages use plain Tailwind classes such as
  bg-white, bg-gray-50, bg-sky-100 and the dark: variants.
- Fonts: the whole app loads Geist and Geist Mono (src/app/layout.tsx). Archivo, IBM Plex Sans and IBM Plex Mono,
  which the new look needs, are not loaded anywhere yet.
- Brand colors (Deep Steel, lime) are not defined anywhere yet. The pages use gray, sky and the default theme.
- The sky-blue page background on Videos and Images comes from two small layout files
  (images/layout.tsx and videos/layout.tsx), not from the main artist layout.
- Node: .nvmrc says 20. This Mac currently runs Node 26.14.0, so use nvm to switch before starting the server.

## 2. Where the header nav lives
- File: src/app/artists/layout.tsx. It is inside the artists folder, so Andrew can edit it, and nothing
  outside the folder owns it. The creator-style Dashboard (src/app/dashboard/layout.tsx) has its own separate
  header; the two are not shared.
- What it shows today: the words "SAIVD Artists" (a link to /artists), then on screens 768px and wider the links
  "My Media" (to /artists), "Preferences" (to /artists/preferences) and, for staff only, "Settings"
  (to /artists/settings). On the right: the artist's display name and email, and a Sign out button.
- On phones (under 768px) the links are hidden and there is no menu button, so phone users have no navigation.
- It uses shared pieces it cannot change: the Sign out button (src/components/auth/LogoutButton), the sign-in and
  profile contexts (src/contexts), and the staff check (src/lib/app-role). It only displays them.
- Under the header: a plain page area with 24px padding, then a footer line "(c) {year} SAIVD Artists. All
  rights reserved."
- The root layout (src/app/layout.tsx) adds no header. It only sets the fonts and wraps everything in the sign-in
  and profile providers. So the artist header can be replaced without touching anything outside the folder.

## 3. Every route under src/app/artists
| Address | File | What it does today |
|---|---|---|
| /artists | page.tsx | No page of its own. Sends the visitor on to /artists/videos. |
| /artists/videos | videos/page.tsx (+ videos/layout.tsx) | The "My Media" page on its Videos tab. The layout gives it the sky-blue background and the browser title "My Videos \| SAIVD Artists". |
| /artists/images | images/page.tsx (+ images/layout.tsx) | The same page on its Images tab. Browser title "My Images \| SAIVD Artists". |
| /artists/upload | upload/page.tsx | "Upload Video" page with two tabs: upload a .saivd file from disk, or paste a claim link (goes on to /claim/{token}). Shows a success card after a disk upload. |
| /artists/preferences | preferences/page.tsx | "Preferences": display name and the QR position choice, with a Save button and a "Back to My Media" link. |
| /artists/settings | settings/page.tsx | Sends the visitor on to /artists/settings/general. |
| /artists/settings/general, /users, /users/[id], /admins, /activity | settings/*/page.tsx | Each file just re-exports the staff Settings page from src/app/dashboard/settings. Never edit these (standing rule). |
| (settings frame) | settings/layout.tsx | Heading "Settings" and a settings tab bar. Server-side, it sends anyone who is not staff back to /artists. |
| (shared piece) | _components/ArtistMediaLibrary.tsx | The body of both My Media tabs: title, Refresh and Upload buttons, the My Videos / My Images tab buttons, the grids, the upload pop-up. |

There are no Work page, Profile, Profile editor, or claim restyle files yet. /artists/profile, /artists/work
and /artists/profile/edit do not exist today, so they would show the standard not-found page.

## 4. Hooks and data each page reads
All of these are shared code outside src/app/artists (read, never edit).

- My Media (Videos and Images tabs): the hook useMediaLibrary (src/hooks/useMediaLibrary.ts), which uses
  useVideos and useImages. The tab shown comes from the web address.
  - useVideos asks GET /api/videos (page, limit 20, newest first) and returns videos, loading, error, paging
    totals and a refresh. A video record has: id, filename, original_url (the storage key, not a link),
    playback_url (a short-lived link to the watermarked copy), original_thumbnail_url, preview_thumbnail_data,
    processed_url, processed_thumbnail_url, status (uploaded, processing, processed or failed), upload_date,
    and source_display_aspect.
  - useImages asks GET /api/images and returns images, loading, error, paging, refresh and delete. An image
    record has: id, user_id, filename, original_url, processed_url, file_size, content_type, status,
    created_at and updated_at.
  - The cards, playing, Copy link, Copy embed and Delete all live in the shared VideoGrid and ImageGrid and
    the hook useVideoActions (it calls /api/videos/{id}/play and /api/videos/{id}).
  - The Upload button opens the shared UploadModal (library uploader for .saivd files).
- Upload / claim page: the shared LibraryUploader (accepts only .saivd files, reports the kind and file name)
  and extractClaimToken (src/lib/claim-link.ts) which accepts a full claim link or a bare token. Pasting a link
  moves to /claim/{token}. That page (outside the artists folder) reads GET /api/claim/transfers/{token}, copies
  the watermarked file across, and then marks the link as used.
- Preferences: the hook usePreferencesForm, which uses the profile context (GET /api/profile). It reads and
  saves two fields: display_name (2 to 50 characters) and qr_overlay_position (top-right, top-left,
  bottom-right or bottom-left; default top-right).
- Header: the sign-in context (user email) and the profile context. The profile record the viewer holds has
  only: id, email, display_name, qr_overlay_position, role (user, admin, superuser, artist, artist_admin or
  network), created_at and updated_at.
- The viewer profile has no handle, no photo, no bio, no website and no social links. There is nothing yet to
  build a /artists/profile/[handle] address from. That is the "where profile fields live" question for Elon.

## 5. Which routes are open to signed-out visitors
- None under src/app/artists. The middleware (src/utils/supabase/middleware.ts, outside the folder) treats
  /artists and everything below it as auth-required: a signed-out visitor is sent to /login.
- Signed-in people who are not artists (role other than artist or artist_admin) are sent to /dashboard/videos.
  Artists who are not artist_admin are sent from /artists/settings back to /artists.
- Every new page added under /artists is auth-required automatically and open to any artist role. Opening one to
  visitors needs a middleware change, which is Elon's.
- For context, outside the artists folder: /v/[id], /i/[id] and /embed are the public viewing pages, and
  /claim/[token] is not behind the sign-in redirect, but its page asks the signed-in user to claim.
  /api/public/*, /api/oembed and /api/presentation/* are also open.

## 6. Which Supabase project the env points at (project ref only)
- .env.local (used first by Next.js, so this is the one the running app uses): qdeskgftcyeqihwnbipf.
  This is the same project the creator repo's .env.local points at.
- .env: olynenlvldvpqshbckzj. It is a different project. Next.js ignores it for any value that .env.local
  also sets, so it is not what a local server uses, but it is a trap if .env.local is ever missing.
- Both are live databases. Treat them as read-only, use only Andrew's own test media.

## 7. Things the later items need to know
- "My Media" appears in three places inside the folder: the header link (layout.tsx), the page heading
  (_components/ArtistMediaLibrary.tsx) and the "Back to My Media" link in preferences/page.tsx. "My Videos" and
  "My Images" appear as tab names, browser titles and in the upload page text; they are not "My Media" labels.
- The addresses /artists/videos and /artists/images stay as they are (plan), and /artists is the home
  address that sends people to /artists/videos.
- Phone navigation does not exist yet (see section 2).
- Header Profile link: with no handle field and no profile page, it can only point at /artists/profile/{something}
  and will show not-found until item 1c.
