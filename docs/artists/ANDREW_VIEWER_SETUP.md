# Andrew: Artists UI in the viewer

Repo `Gilon-US/saivd-viewer` · live at https://viewer.saivd.io · your folder is `src/app/artists/`

The viewer is separate from the creator app: it has its own repo, accounts and database.

## Set up once

```bash
gh repo clone Gilon-US/saivd-viewer ~/code/saivd-viewer
cd ~/code/saivd-viewer
npm ci
```

Put the two files from Elon in `~/code/saivd-viewer/`, named exactly `.env` and `.env.local`. Never commit them.

```bash
npm run dev
```

Open http://localhost:3000 and sign in with your viewer account. You land on `/artists/videos`.
Your local app uses the **live** viewer database and storage, so use test media only.

In Cursor, open the folder `~/code/saivd-viewer`. The rule `.cursor/rules/artists-ui.mdc` loads by itself.

## Every change

```bash
git checkout main && git pull
git checkout -b artists/<short-name>
# work in src/app/artists/
npx eslint src/app/artists
npx tsc --noEmit | grep src/app/artists     # must print nothing
npx jest artists-boundary
git add src/app/artists
git commit -m "artists: <what changed>"
git push -u origin HEAD
gh pr create --base main --fill
```

Check the Netlify preview linked in the pull request, then merge it yourself. Merging puts it live.

## What you can change

You can merge a pull request when both required checks are green:

- **artists-only:** every file is under `src/app/artists/`, and those files contain screens only. Server code, API calls,
  environment variables and database or storage imports are refused.
- **netlify/saivdviewer/deploy-preview:** the app builds.

If you need anything else, ask Elon.

| Path | What it is |
|---|---|
| `layout.tsx` | Header, menu, footer |
| `page.tsx` | Which page artists see first |
| `_components/ArtistMediaLibrary.tsx` | My Videos and My Images |
| `upload/page.tsx`, `preferences/page.tsx` | Upload and claim, Preferences |
| `settings/layout.tsx` | Frame around the staff settings (Artist Admin only) |
