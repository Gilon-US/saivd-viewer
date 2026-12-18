# Page map, viewer repo (proposed Dec 16; Library naming Dec 17)

Use these names, with the address the first time, in every report, plan and PR.

## Andrew's pages (src/app/artists/**)
| Name | Address | Who sees it | What it is |
|---|---|---|---|
| Library | /artists/videos and /artists/images (formerly My Media / Dashboard; labels only) | Signed-in artist | Every piece the artist has in the viewer, with search, filters and each piece's links |
| Work page | /artists/work/video/[id], /artists/work/image/[id] | Owner only | One piece: player, registration record, its links and their limits, remove from viewer |
| Profile | /artists/profile/[handle] | Public (signed in only until Elon opens it) | The artist's portfolio page: who they are and their work |
| Profile editor | /artists/profile/edit | Owner only | The form for the Profile's words, links and featured pieces |
| Claim page | /artists/upload (claim-link tab) | Signed-in artist | Brings a piece over from Binding Studio with a one-time link |
| Preferences | /artists/preferences | Signed-in artist | QR position and display choices |
| Header | every page above | | Saivd wordmark, Studio · Library · Profile · Discover, Start binding, account menu (Settings, Log out) |

## Elon's pages (outside src/app/artists, never edit)
| Name | Address | What it is |
|---|---|---|
| Validation page | /v/[id] (video), /i/[id] (image) | The public page for one piece. Share links and QR codes open it. Andrew builds its new look as a screen Elon mounts (plan item 2a). |
| Embed | /embed | The player inside other sites |
| Claim endpoint | /claim | The one-time link the creator side makes |

## Pairs that get mixed up
- Work page vs Validation page: both show one piece in a player. Work page = the owner's page, signed in,
  with links and limits. Validation page = what everyone else sees.
- Library vs Binding Studio: Binding Studio (creator.saivd.io) is the full repository (unwatermarked and
  watermarked files). The viewer Library holds only what was claimed into the viewer.
- Profile vs creator Profile: the viewer Profile is the public one. The creator Profile is retired once
  the viewer Profile is live (Andrew decides when).

## Later
Public discovery home, licensing request page, "Join as an artist" page, galleries holding several artists.
