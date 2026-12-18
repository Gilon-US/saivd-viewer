# Claim page restyle (plan item 1f)

## What it's for
The existing /artists/upload page and its claim-link tab: the artist pastes the one-time link Binding Studio
made, and the viewer copies the watermarked file across.

## What changes
Look and wording only, to match LOOK.md and the Library. Don't change how claiming works, what it calls, or
its steps. Title "Bring a piece over". Intro: "Paste the one-time link from Binding Studio. The
watermarked copy comes over; the unwatermarked file stays in Binding Studio." One lime button for the
main step. If the page also offers a direct upload, keep it working and ask Andrew whether to show it.

## Needs from Elon
Nothing for the restyle. Automatic creator-to-viewer links are his to explore; don't build them.

## How it works today
Read from this viewer repo's /artists/upload page. Description only. It is still the old look (plain white card on the light gray-blue page); nothing here has been restyled yet.

Where it sits: inside the artists layout. A content column up to about 768px wide, centered, 32px below the header.

Top to bottom:
1. A title row: a ghost square back-arrow button on the left (it goes back one step in the browser history) and the title "Upload Video" in bold 24px beside it. (The title says "Video" even though the page also takes images.)
2. A white card (rounded, soft shadow, 24px padding). At its top, two tab buttons side by side: "Upload from disk" (with a drive-upload icon) and "Claim from link" (with a link icon). The chosen tab is dark with white text; the other is outlined gray. "Upload from disk" is open first.
3. "Upload from disk" tab: the line "Select a .saivd file. An image inside it is saved in My Images. A video inside it is saved in My Videos. Size and type limits are set in Settings → General." Then a drag-and-drop box (the shared library uploader) that accepts only .saivd files. A wrong file gives "Please upload a .saivd file."
4. "Claim from link" tab: the line "Paste a claim link from Binding Studio to add their watermarked video to your library." Then one wide text box in a mono font, with the placeholder "https://viewer.saivd.io/claim/…", focused on arrival. If the text is not a usable link or token, a red line appears: "Paste a valid claim link (e.g. https://viewer.saivd.io/claim/…) or just the token." Below it a full-width dark button, "Open claim page" (with a link icon), switched off until something is typed. It takes you to the claim page for that token (/claim/{token}), where the copy actually happens. That page is outside src/app/artists and is not described here.
5. After a successful disk upload, the card is replaced by a centered success card: a green circle with a check, "Upload Complete!" in green, a sentence ("Your image has been uploaded and is now in your image library." or "Your video has been uploaded successfully and is now available in your video library."), a small gray box with "Video details" or "Image details" and "Filename: {name}", and two buttons: "Upload another file" (outline) and "View My Videos" or "View My Images" (dark), which go to /artists/videos or /artists/images.

What works and must keep working: the tab switch; the claim-link paste, its check and the move to the claim page; the .saivd upload and its limits; the success card and its two buttons. The plan's new title, intro and button words replace the words above. The plan says to ask Andrew whether to keep showing the direct disk upload.
