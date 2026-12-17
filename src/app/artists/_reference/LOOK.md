# Look (Saivd brand guidelines v2, Nov 13, 2026)

Put these in one place in this repo (plan item 0c) and use them everywhere. Match screens/ for layout.

## Colors
- Deep steel #0f2e3f (dark grounds, headings on light), steel blue #1e4a63 (header bar, labels),
  steel 800 #123649, steel 600 #2f5a72, steel 500 #4e7690.
- Ice gray #f5f6f8 (light page ground), white #ffffff (cards on light).
- Mist 100 #d9e2e8, mist 200 #c9d6de, mist 400 #9fb2bf (text and lines on dark).
- Slate 900 #2b3a44 (body text on light), slate 600 #4a5a66 (muted text), gray 300 #c3cdd4 and
  gray 100 #e1e6ea (lines).
- Lime #c9ea6e with deep steel text: the ONE solid action button per view. Nothing else is lime, except the
  artist's name on the Profile header and the stamp's accent.

## Type
- Archivo for headings and the artist's name. IBM Plex Sans for text. IBM Plex Mono for record IDs, dates,
  eyebrows and small labels. Body 16px, line height 1.6. Sentence case everywhere.

## Shape and spacing
- Radius 4px small, 6px buttons and fields, 8px cards. Page gutter clamp(16px, 4vw, 48px).
- One spacing scale and one type scale. Check every page at 390px and 1440px wide.
- Photos and thumbnails reserve their space while loading, so nothing jumps.
- Quiet motion only (cards lift a few pixels on hover, headers fade in), none with reduced motion on.
- Real hover, focus and pressed states on every link and button. Focus ring steel blue.

## Pieces
- Lime button: solid lime, deep steel text, one per view. Outline button: thin border, no fill.
- SaivdStamp: shows wherever something is registered. Large version in the Work page header, small on cards.
  Match screens/stamp-96.png and screens/workpage-header-*.png. Rebuild it; don't copy.
- Artist photo: a circle, no colored border. It's always the real person (live capture on the creator side;
  never an uploaded image).
- Player: 16:9, the shared player only. Under it, a newspaper-style credit line: "Video: {artist} / Saivd ·
  Details" ("Photo:" for images). Tapping it opens the registration panel.
- "Preview:" line: one muted line, small, under any control that isn't live.
