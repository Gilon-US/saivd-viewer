# Reference pack: what the viewer pages should look and read like

Nothing in this folder is code. It's the picture Cursor matches when it rebuilds a page in this repo.
Next.js ignores this folder (its name starts with an underscore), so nothing here becomes a page.

## What's here
- PAGE_MAP.md: one name and one address per page. Use these names in every report and PR.
- LOOK.md: colors, type, spacing, buttons, the stamp, the circle photo.
- WORDING.md: the approved words. Wins over any words in the mockup or the creator repo.
- pages/*.md: one sheet per page. What it's for, what's on it, top to bottom, what's real data and what's
  sample data, and what it needs from Elon.
- screens/: screenshots of the approved pages, named per screens/README.md. Match these.
- mockups/saivd-for-artists-mockups.html: the full clickable mockup set (Dec 11). Open it in a browser.
  It is older than the screenshots and some of its words are out of date: screenshots and WORDING.md win.

## Which source wins when they disagree
1. BUILD_PLAN.md standing rules.
2. WORDING.md and the page sheet.
3. Screenshots in screens/.
4. The approved creator pages (read-only, see below).
5. The mockup HTML.

## The approved creator pages (look, don't copy)
The creator repo (Gilon-US/saivd, on Andrew's Mac, usually ~/code/saivd) has approved versions of the
Dashboard, Work page, Profile and Profile editor. Read them only to see layout, spacing, sizes and behavior.
Never copy a file, a component or a block of code from there, and never import from it. The viewer has its
own data, hooks and conventions, and the creator code depends on things the viewer doesn't have. Each page
sheet has a section "How the creator version works" that records what was read there.
