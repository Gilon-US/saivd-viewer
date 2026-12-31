# Artists design coverage audit

Audit of viewer `main` at `72c2336`. No code was changed.

A true `artist` is allowed on `/artists`. No routing rule sends that role to the old dashboard. The old “SAIVD Viewer” shell is what middleware serves when `profiles.role` is anything other than `artist` or `artist_admin`.

Local session used for a routing check: `artist_admin`. Opening `/dashboard/videos` landed on `/artists/videos`. A second account was not signed in.

## 1. Where role decides the UI

| File | Roles checked | Where each role goes |
|---|---|---|
| `src/lib/app-role.ts` `isArtistRole` | `artist`, `artist_admin` | These two count as artist UI roles. Every other value does not. |
| `src/lib/role-routing.ts` `homePath` | artist roles vs everyone else | `artist` / `artist_admin` → `/artists`. `user`, `admin`, `superuser`, `network`, unknown → `/dashboard/videos`. |
| `src/lib/role-routing.ts` `roleRedirectPath` | same split, plus settings | Non-artist on `/artists*` → `/dashboard/videos`. Artist roles on `/dashboard*` → matching `/artists*` for `/videos`, `/images`, `/upload`, `/preferences`; `/dashboard/settings*` → `/artists/settings*` only for `artist_admin`; any other `/dashboard*` → `/artists`. `/dashboard/testing` stays open to every signed-in role. `artist` on `/artists/settings*` → `/artists`. |
| `src/utils/supabase/middleware.ts` | reads `profiles.role` | Signed-in `/` and `/login` use `homePath`. `/dashboard*` and `/artists*` use `roleRedirectPath`. Missing profile → role `user`. Lookup error → stay put, except `/` which uses `homePath(null)` → `/dashboard/videos`. Bootstrap email `elon@saivd.io` is always `superuser` (viewer UI). |
| `src/middleware.ts` | none | Matcher covers `/`, `/login`, `/register`, `/dashboard/:path*`, `/artists/:path*`, `/videos/:path*`. `/claim`, `/pricing`, `/open-gallery` skip role routing. |
| `src/app/artists/settings/layout.tsx` | `requireStaff`: `admin`, `superuser`, `artist_admin` | Others → `/artists`. |
| `src/app/dashboard/settings/layout.tsx` | same staff set | Others → `/dashboard`. |
| `src/app/artists/_components/ArtistHeader.tsx` | `isStaffProfile` | Settings link only for staff. `artist_admin` is staff; `artist` is not. |
| `src/app/dashboard/layout.tsx` | `isStaffProfile` | Settings link only for staff. |
| Staff settings pages (`users`, `users/[id]`, `activity`, `admins`) | `isStaffProfile` | Non-staff → `/dashboard`. On `/artists/settings*` an `artist` never gets this far: middleware already sent them to `/artists`. |
| `src/lib/billing/change-plan.ts`, `src/app/api/billing/portal/route.ts` | artist roles | Return URL `/artists/billing` vs `/dashboard/billing`. |
| `src/app/page.tsx` | none | Client push to `/dashboard/videos`. Middleware on `/` normally runs first. |
| `src/components/auth/LoginForm.tsx` | none | After sign-in goes to `redirectTo` or `/`, then middleware picks home. |

**Rule that sends a plain artist away from `/artists`:** there isn’t one. `isArtistRole("artist")` is true, so `/artists*` stays. The rule that sends someone to the old UI is the opposite: any role other than `artist` or `artist_admin` on `/artists*` goes to `/dashboard/videos` (`roleRedirectPath` in `src/lib/role-routing.ts`, applied in middleware).

## 2–3. Pages and which shell each role gets

Assumes `profiles.role` is exactly `artist` or `artist_admin`. DESIGNED means artists header and artists styles. MIXED means artists header with an old or shared body. PLACEHOLDER means the old default UI.

| route | file | artist sees | artist_admin sees | designed? | owner |
|---|---|---|---|---|---|
| `/login` | `src/app/(auth)/login/page.tsx` | Old login | Old login | PLACEHOLDER | Elon |
| `/forgot-password` | `src/app/(auth)/forgot-password/page.tsx` | Old form | Old form | PLACEHOLDER | Elon |
| `/reset-password` | `src/app/(auth)/reset-password/page.tsx` | Old form | Old form | PLACEHOLDER | Elon |
| `/` | `src/app/page.tsx` | Middleware → `/artists` → `/artists/videos` | Same | DESIGNED after redirect | Elon (`/`) then Andrew (`/artists`) |
| `/artists` | `src/app/artists/page.tsx` | Redirect `/artists/videos` | Same | DESIGNED | Andrew |
| `/artists/videos` | `src/app/artists/videos/page.tsx` | Library, empty: “Nothing here yet…” | Same | DESIGNED | Andrew |
| `/artists/images` | `src/app/artists/images/page.tsx` | Same library, Images tab | Same | DESIGNED | Andrew |
| `/dashboard/videos` | `src/app/dashboard/videos/page.tsx` | Redirect `/artists/videos` | Same | PLACEHOLDER if reached | Elon |
| `/dashboard/images` | `src/app/dashboard/images/page.tsx` | Redirect `/artists/images` | Same | PLACEHOLDER if reached | Elon |
| `/dashboard` | `src/app/dashboard/page.tsx` | Redirect `/artists` | Same | PLACEHOLDER if reached | Elon |
| `/artists/upload` | `src/app/artists/upload/page.tsx` | Bind / claim-link screen | Same | DESIGNED | Andrew |
| `/dashboard/upload` | `src/app/dashboard/upload/page.tsx` | Redirect `/artists/upload` | Same | PLACEHOLDER if reached | Elon |
| `/claim/[token]` | `src/app/claim/[token]/page.tsx` | Old claim card; success → `/dashboard/videos` then middleware → `/artists/videos` | Same | PLACEHOLDER | Elon |
| `/artists/preview/claim` | `src/app/artists/preview/claim/page.tsx` | Designed claim preview | Same | DESIGNED | Andrew |
| `/artists/preferences` | `src/app/artists/preferences/page.tsx` | Designed preferences | Same | DESIGNED | Andrew |
| `/dashboard/preferences` | `src/app/dashboard/preferences/page.tsx` | Redirect `/artists/preferences` | Same | PLACEHOLDER if reached | Elon |
| `/artists/profile/me` and `/artists/profile/[own id]` | `src/app/artists/profile/[handle]/page.tsx` | Own profile | Same | DESIGNED | Andrew |
| `/artists/profile/[other]` | same | “This profile isn't available.” | Same | DESIGNED empty | Andrew |
| `/artists/profile/edit` | `src/app/artists/profile/edit/page.tsx` | Preview editor | Same | DESIGNED | Andrew |
| `/artists/work/video/[id]` | `src/app/artists/work/video/[id]/page.tsx` | Work page; missing → “This work page isn't available.” | Same | DESIGNED | Andrew |
| `/artists/work/image/[id]` | `src/app/artists/work/image/[id]/page.tsx` | Same for images | Same | DESIGNED | Andrew |
| `/artists/discover` | `src/app/artists/discover/page.tsx` | “Discover is opening soon.” | Same | DESIGNED | Andrew |
| `/artists/pricing` | `src/app/artists/pricing/page.tsx` | Designed pricing | Same | DESIGNED | Andrew |
| `/pricing` | `src/app/pricing/page.tsx` | Old storage pricing (artists account menu links here) | Same | PLACEHOLDER | Elon |
| `/artists/billing` | `src/app/artists/billing/page.tsx` | Artists header + shared BillingPanel | Same | MIXED | Andrew page, Elon panel |
| `/dashboard/billing` | `src/app/dashboard/billing/page.tsx` | Redirect `/artists` | Same | PLACEHOLDER if reached | Elon |
| `/artists/licenses` | `src/app/artists/licenses/page.tsx` | Artists header + shared SellerLicensesPanel | Same | MIXED | Andrew page, Elon panel |
| `/dashboard/licenses` | `src/app/dashboard/licenses/page.tsx` | Redirect `/artists` | Same | PLACEHOLDER if reached | Elon |
| `/artists/settings` | `src/app/artists/settings/page.tsx` | Middleware → `/artists` | Redirect `/artists/settings/general` | MIXED for admin | Andrew |
| `/artists/settings/general` | `src/app/artists/settings/general/page.tsx` | Sent to `/artists` | Artists header + staff General | MIXED | Andrew re-export, Elon page |
| `/artists/settings/users` | `src/app/artists/settings/users/page.tsx` | Sent to `/artists` | Staff Users | MIXED | same |
| `/artists/settings/users/[id]` | `src/app/artists/settings/users/[id]/page.tsx` | Sent to `/artists` | Staff user edit | MIXED | same |
| `/artists/settings/admins` | `src/app/artists/settings/admins/page.tsx` | Sent to `/artists` | Staff Admins | MIXED | same |
| `/artists/settings/activity` | `src/app/artists/settings/activity/page.tsx` | Sent to `/artists` | Staff Activity | MIXED | same |
| `/artists/settings/billing` | `src/app/artists/settings/billing/page.tsx` | Sent to `/artists` | Staff billing plans | MIXED | same |
| `/artists/settings/settlement` | `src/app/artists/settings/settlement/page.tsx` | Sent to `/artists` | Staff settlements | MIXED | same |
| `/artists/settings/licensing-agreement` | `src/app/artists/settings/licensing-agreement/page.tsx` | Sent to `/artists` | Staff license agreement | MIXED | same |
| `/dashboard/settings*` | `src/app/dashboard/settings/**` | Redirect `/artists` | Redirect matching `/artists/settings*` | PLACEHOLDER if reached | Elon |
| `/dashboard/testing` | `src/app/dashboard/testing/page.tsx` | Old test bench, dashboard header | Same | PLACEHOLDER | Elon |
| `/open-gallery` | `src/app/open-gallery/page.tsx` | Then `/dashboard/videos` → `/artists/videos` | Same | PLACEHOLDER then DESIGNED | Elon |
| `/artists/preview/follow` | `src/app/artists/preview/follow/page.tsx` | Follow preview | Same | DESIGNED | Andrew |
| unknown URL | Next default | Default not-found | Same | PLACEHOLDER | Elon |
| `/v/[id]`, `/i/[id]`, `/embed/*`, `/l/[token]`, `/buy/*`, `/library`, `/terms` | matching `src/app/.../page.tsx` | Public / shared pages, no artists header | Same | PLACEHOLDER | Elon |

**Same job, two UIs**

| Job | Old route | Artists route | `artist` gets | `artist_admin` gets |
|---|---|---|---|---|
| Home / library | `/dashboard/videos`, `/dashboard/images` | `/artists/videos`, `/artists/images` | artists | artists |
| Upload / bind | `/dashboard/upload` | `/artists/upload` | artists | artists |
| Preferences | `/dashboard/preferences` | `/artists/preferences` | artists | artists |
| Billing | `/dashboard/billing` | `/artists/billing` | artists MIXED | artists MIXED |
| Licenses | `/dashboard/licenses` | `/artists/licenses` | artists MIXED | artists MIXED |
| Pricing | `/pricing` | `/artists/pricing` | either; nav opens `/pricing` | same |
| Settings | `/dashboard/settings*` | `/artists/settings*` | neither (sent to `/artists`) | artists MIXED |
| Claim | `/claim/[token]` | preview only at `/artists/preview/claim` | old `/claim` | old `/claim` |

## Why artists see placeholders

Middleware chooses the shell from `profiles.role`. `artist` and `artist_admin` both belong on `/artists`. `artist_admin` is also staff, which only adds Settings.

If a signed-in “plain artist” is looking at the old SAIVD Viewer header, My Media, Upload, and Preferences, that session is on `/dashboard`. That happens when middleware does **not** read role `artist`:

- `profiles.role` is still the default `user`
- the profile row is missing, so middleware uses `user`
- the role lookup errors and the person is on `/` or already on `/dashboard`

A correctly stored `artist` who opens `/dashboard/videos` is moved to `/artists/videos`. Settings are the only `/artists` pages a plain artist cannot keep: those bounce to `/artists`, still inside the designed shell.

Even a correctly routed artist still hits PLACEHOLDER pages that sit outside `/artists`: login, `/claim/[token]`, `/pricing` (the account-menu Pricing link), `/dashboard/testing`, and public watch/buy pages.

## 4. Where the fix sits

The split is in Elon’s files: `src/lib/role-routing.ts`, `src/utils/supabase/middleware.ts`, `profiles.role` in the database, `/claim`, `/pricing`, `/dashboard/**`, and the staff settings pages. Andrew’s `src/app/artists/**` already serves both artist roles the designed Library, Profile, Upload, Preferences, Discover, and Pricing. Changing only that folder cannot put a `user`-roled account onto `/artists`, and cannot restyle `/claim` or `/pricing`.
