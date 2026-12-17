# Header (plan item 1a)

## What it's for
The bar on top of every signed-in artist page in the viewer. Replaces the old "SAIVD Artists" header.

## Top to bottom, left to right
- Saivd wordmark with a small "for Artists" tag. Links to the Dashboard.
- Dashboard, Profile, Preferences.
- Right side: the account menu. It holds "Creator library" (plain link, opens creator.saivd.io in the same
  tab; signed-in artists only) and "Sign out". No creator library link in the top bar itself.
- Phones: wordmark and a menu button; the menu lists the same links.
- Rename every "My Media" label to "Dashboard". Leave the addresses as they are.

## Data
Real: the signed-in artist. Nothing new.

## Needs from Elon
Nothing, unless the header is a shared component outside src/app/artists. If it is, stop and report.

## How the creator version works
Read from the creator repo's artists layout and logo (origin/main). Description only.

The bar: a Deep Steel (#0f2e3f) strip across the full width with a thin steel line (#2f5a72) along its bottom edge. It sticks to the top of the screen while the page scrolls. Inside, the content is held to 1200px wide and centered, with side padding that grows from 16px on phones to 48px on wide screens. The bar is about 70px tall on desktop (a 42px logo plus 14px above and below).

Left, top to bottom of the group: the Saivd wordmark in white, 42px tall (the shield-and-lens mark followed by the letters, one drawing that takes the color of the text around it). Right after it, 10px of space, then a thin vertical steel line and the word "ARTISTS" in small mono capitals, 15px, letter-spaced, in lime (#c9ea6e). The wordmark and the tag are one link to the creator's artists home, which forwards to the Dashboard. Its accessible name is "Saivd for Artists home".

Middle-right, left to right, all 15px medium white text with 20px between them and a 44px tall click area:
- Discover (only for artist admins).
- Dashboard.
- Profile.
- Settings (only for artist admins).
The page you are on turns lime; the others are white and underline on hover. A link counts as "on" for its own address and anything below it.

Then one lime button, "Start binding", with a small upload arrow icon in front. It is 32px tall, 12px side padding, square-ish corners (4px), bold 14px Deep Steel text. It goes to the bind (upload) page.

Far right, set off by a thin vertical steel line: the account block. From 768px wide and up it shows the artist's display name (14px, semibold, white) with their email under it (12px, light gray-blue). It falls back to the sign-in email if there is no display name. Beside it is a ghost "log out" button (white text and icon, turns lime on hover, no background).

Phones (under 768px): the bar shrinks to a single 56px row, the logo drops to 33px and the "ARTISTS" tag is hidden. The links and account block disappear. A 40px square menu button with a thin white outline and a three-line icon sits on the right (it becomes an X when open). It opens a small Deep Steel panel under it, right-aligned, up to 260px wide, with the same links in the same order, "Start binding", then the name, email and log out. Pressing Escape or tapping outside closes it, and it closes by itself when you go to another page.

Under the bar the page body fills the screen, and a footer sits at the very bottom: a white strip with small gray centered text, "© {year} SAIVD Artists. All rights reserved. v{version}".

Fonts loaded for the whole section: Archivo (700, 800), IBM Plex Mono (500, 600), IBM Plex Sans (400 to 700).

What differs from this sheet's plan (so nobody copies the wrong thing): the creator bar says "Artists", not "for Artists"; it has a lime "Start binding" button in the bar; it has no Preferences link and no account menu (name, email and log out sit directly in the bar); it has no "Creator library" link. Use this sheet's list, not the creator's, for what goes in the viewer bar. What carries over as a look: the Deep Steel bar, the steel bottom line, the sticky behavior, the 1200px content width, the lime "on" color for the current page, the mono lime tag, the menu button and dropdown panel on phones.
