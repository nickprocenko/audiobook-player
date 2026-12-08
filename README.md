# Audiobook player

A small web page that plays audiobooks from a private Google Drive folder, chapter after chapter.

- Each listener signs in with their own Google account (read-only Drive access). The folder stays private and is shared by email.
- Any folder that holds audio files counts as a book. Its files play in name order (CD01, CD02 … CD10).
- Remembers your place in each book on each device, with speed, skip, sleep timer and lock-screen controls.

## Files

- `index.html` — the whole app. Settings at the top of its script: `CLIENT_ID` (Google OAuth web client) and `ROOT` (the Audiobooks folder ID).
- `sw.js` — service worker that adds the signed-in person's token to audio requests, so the `<audio>` element can stream from the Drive API with seeking.

## Setup

1. Google Cloud: enable the Google Drive API, set up the OAuth consent screen (External, Testing) with each listener as a test user, and create a Web application client with `https://nickprocenko.github.io` as an authorized JavaScript origin.
2. Put the client ID in `CLIENT_ID` in `index.html`.
3. Share the Drive folder with the same people as Viewer.
4. GitHub Pages: deploy from the `main` branch, root folder.

Google's browser sign-in lasts an hour. The page renews it on a tap after about 40 minutes; if it runs out mid-listen, the player pauses and shows a "Tap to keep listening" button.
