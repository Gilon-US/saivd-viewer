# Artist pages in the viewer

Updated Dec 26, 2026 from `main` at 1997115. This replaces the Dec 17 inventory (plan item 0b, PR #20).
All paths are in this repo (Gilon-US/saivd-viewer). Code outside src/app/artists is named so nobody
edits it by accident.

## 1. How the pages are styled
- Artist pages use the shared look under src/app/artists/_components/: brand tokens, CSS modules, and
  the small pieces from plan item 0c (ArtistPhoto, lime and outline buttons, Preview line).
- Shared Shadcn primitives in src/components/ui are still used where a page needs them.
- Fonts: Archivo, IBM Plex Sans, IBM Plex Mono, loaded by the artist shell.
- Node: .nvmrc says 20.

## 2. Where the header nav lives
- File: src/app/artists/_components/ArtistHeader.tsx, mounted from src/app/artists/layout.tsx.
- Signed-in links: Studio (Binding Studio), Library, Profile, Discover, lime "Start binding".
- Account menu: Preferences, Billing, Pricing, Settings (staff), Log out.
- Phone: a menu button opens the same links.

## 3. Built pages
| Page | Address | Notes |
|---|---|---|
| Library | /artists/videos, /artists/images | Built. Restyle started in PR #23. Home /artists sends the artist here. |
| Profile | /artists/profile/[handle] | Built for the signed-in owner (PR #31). |
| Profile editor | /artists/profile/edit | Built, preview only (PR #34). Changes aren't saved yet. |
| Work pages | /artists/work/video/[id], /artists/work/image/[id] | Built, owner only (PR #35). |
| Claim | /artists/upload | Built, restyle (PR #36). Copy progress: PR #45. |
| Preferences | /artists/preferences | Built, restyle (PR #37). |
| Discover | /artists/discover | Built (PR #40). |
| Pricing | /artists/pricing | Built (PR #44). |

## 4. Other routes under src/app/artists
| Address | File | What it does today |
|---|---|---|
| /artists | page.tsx | Sends the visitor on to /artists/videos. |
| /artists/preview/follow | preview/follow/page.tsx | Follow control preview, including owner and visitor Profile buttons. |
| /artists/preview/claim | preview/claim/page.tsx | Claim progress preview. |
| /artists/billing | billing/page.tsx | Billing panel. Outside the page list above. |
| /artists/settings | settings/page.tsx | Sends the visitor on to /artists/settings/general. |
| /artists/settings/general, /users, /users/[id], /admins, /activity, /billing | settings/*/page.tsx | Re-export staff Settings pages. Never edit these (standing rule). |

## 5. Open items
- Public Profile without login. Signed-out visitors cannot open /artists/profile/[handle]. The page
  today shows only the signed-in owner's profile. Needs Elon: profile fields on the viewer side, and
  middleware.
- Validation page look. /v/[id] and /i/[id] are outside this folder. Plan item 2a is still open.
- Library limited to the first 20 videos and 20 images. useMediaLibrary reads useVideos and useImages
  with the default limit of 20, so pieces past the first 20 of each kind do not appear. PR #24 is still
  open.

## 6. Which routes are open to signed-out visitors
- None under src/app/artists. Middleware treats /artists and everything below it as auth-required.
- Opening Profile to visitors needs a middleware change, which is Elon's.

## 7. Data the built pages read
Shared hooks and contexts, read never edit: useMediaLibrary, useVideos, useImages, useVideoActions,
useImageActions, usePreferencesForm, useProfile, AuthContext, ProfileContext.
Library and Profile still see at most the first 20 videos and 20 images from those list hooks, unless
a page asks for a later page (Profile does; Library does not).
