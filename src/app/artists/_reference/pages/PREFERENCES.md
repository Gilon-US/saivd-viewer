# Preferences restyle (plan item 1g)

## What it's for
The existing /artists/preferences page (QR position and similar choices).

## What changes
Look and wording only, to match LOOK.md. Keep every setting working as it does. Don't add QR display options:
Andrew and Elon agree that list first.

## How it works today
Read from this viewer repo's /artists/preferences page. Description only. It is still the old look (white card on the light gray-blue page).

Where it sits: a column up to about 672px wide, centered, with 24px between its parts. While the data loads, a large spinner is shown in the middle with nothing else.

Top to bottom:
1. Title "Preferences" (bold, 30px) and under it, in gray, "Manage how your presentation QR appears on watermarked media."
2. One white card (thin border, soft shadow, rounded, 24px padding, 24px between fields) holding a form:
   - "Display name": a label and a text box, 2 to 50 characters.
   - "QR overlay position": a small bold heading, the gray line "Where your presentation QR appears on watermarked videos and images.", then four choices as radio buttons in a 2 by 2 grid, each a bordered box with a round radio dot and its words: "Top right", "Top left", "Bottom right", "Bottom left". The chosen box gets a tinted border and background. If the stored value is not one of the four, a small gray line says "Using default: Top right."
   - Messages: a red box for errors ("Display name must be 2–50 characters" if the name is the wrong length, or "Failed to save preferences" if saving fails), and a plain box "Preferences saved." after a good save.
   - Two buttons side by side: a dark "Save preferences" (it reads "Saving..." and is switched off while saving) and an outline "Back to My Media", which links to /artists (to be relabeled "Dashboard" under the plan).
3. Everything in the form is switched off while it saves.

What works and must keep working: saving the display name and the QR position together with the same limits and messages; the four positions and their default (Top right). The plan says not to add any more QR options.
