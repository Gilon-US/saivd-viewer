# Profile editor (plan item 1d)

## What it's for
The owner's form for the Profile: words, links and which pieces are featured.

## Address
/artists/profile/edit. Owner only.

## Top to bottom
1. "Edit your profile" with a "See your profile" link.
2. Photo: shown in its circle, read-only, with "Your photo is taken live on the creator side." No upload.
3. Fields: artist name, full bio, website, social links (add, remove, reorder). There are no separate fields
   for art form, location or a one-line description: the one-line bio shown on the Profile is the first
   sentence of the bio.
4. Featured: pick and order the pieces that show first, from the artist's viewer pieces.
5. "Save" is the one lime button. "Preview: changes aren't saved yet." until Elon confirms where they go.

## Real data and sample data
Real: the artist's viewer pieces for Featured. Sample: the field values, from _sample/profile.ts.

## Needs from Elon
Where these fields are saved on the viewer side.

## How the creator version works
Read from the creator repo's artists Profile editor (origin/main). Description only. The creator editor is a plain settings form on the creator's own profile data; it has no "Featured" picker (featuring is done from the Dashboard with an "On profile" switch).

Page: white ground under the Deep Steel bar, a single column held to 720px, centered, with 28px between its parts.

1. Header row. Left: mono eyebrow "PROFILE" (with the little lime square), the headline "Edit profile" (Archivo extra bold, big), and under it "Update your name, photo, bio and links." Right: a white-outline-style ghost button "Cancel" that returns to the Profile. While the profile loads, the same header shows with "Loading profile…" in place of the form.

2. The form, in one light ice-gray card (rounded 8px, 24px padding, 22px between fields). Every field has a label above it in 14px semibold Deep Steel; inputs are white, at least 44px tall, thin steel border, 6px corners.
   - "Email": shown but switched off, hint "Email cannot be changed."
   - "Display name": text, placeholder "Your display name", required, 2 to 100 characters.
   - "Profile photo": an 80px round picture (a person icon if none) with, beside it, a ghost button "Upload photo" (or "Change photo" if one exists) with an upload icon, a small text button "Remove photo" with an x icon (only if a photo exists), and the hint "JPEG, PNG, WebP or GIF. Max 50 KB." Picking a file uploads at once and the picture shows a busy overlay until done; errors show in red under the field.
   - "Creator logo": hint "Shown on the QR flip overlay. Defaults to the Saivd logo until you upload your own." Same layout as the photo: preview square, "Upload logo" or "Change logo", a "Reset to Saivd logo" text button when a custom one exists, and the same file hint.
   - "Bio": a four-row text box, placeholder "A short bio about you", limited to 500 characters, with a live count under it, "{count} / 500 characters".
   - "QR overlay": a switched-off ghost button "Public link coming soon" and the hint "Public profile QR on watermarked images is paused until viewer links ship."
   - A small heading "Social and links" over six URL fields in this order: "Twitter / X URL" (placeholder https://twitter.com/username), "Instagram URL", "Facebook URL", "YouTube URL" (https://youtube.com/@channel), "TikTok URL", "Website URL" (https://example.com). Plain text boxes; no add, remove or reorder.
3. Errors from the form or the server show as a red line above the buttons.
4. Buttons at the bottom, left to right: "Save changes" (lime, Deep Steel text; says "Saving…" while working and is switched off while saving or uploading) and a ghost "Cancel" link back to the Profile. Saving a good form returns to the Profile.

What carries over as a look: the narrow single column, the eyebrow plus big headline, the tinted card, the label and input styling, the round photo preview, the lime Save and the ghost Cancel. This sheet's plan wins for the fields (artist name, full bio, website, social list with add, remove and reorder, Featured picker, read-only photo with "Your photo is taken live on the creator side."). The creator form has no art form, location or one-line description fields, and neither does this one.
