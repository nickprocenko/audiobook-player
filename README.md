# Library

A personal media library that runs as a web app (add it to the home screen). For now it holds
audiobooks from a private Google Drive folder; movies, shows, comics and ebooks have tabs ready for later.

## What it does

- **Sign-in:** each listener signs in with their own Google account, read-only Drive access. The folder stays private and is shared by email. Google's sign-in lasts an hour; it is renewed quietly when a button is tapped in the last 25 minutes.
- **Auto-sort:** every audio file under the Audiobooks folder is matched to a book from its tags (ID3 / MP4), its file name and the folders around it. Loose separate books in one folder become separate books. Disc folders (CD 1, Part 2) join their parent. An online lookup (Open Library, then Google Books) fixes the author and title (folder "J martin" shows as George R. R. Martin), and adds a genre and a cover.
- **Chapters:** a book of many files has one chapter per file, named Chapter 1, 2… A single-file book uses its embedded chapter marks (M4B chapter track or Nero chapters, MP3 CHAP frames); with none it is one track with 30-second skips.
- **Covers:** an image in the book's Drive folder first (EmbeddedCover.jpg, cover.jpg, or one named like the audio file), otherwise Open Library or Google Books.
- **Playing:** resume per book, speed, sleep timer, lock-screen and headphone controls. About 100 minutes ahead is downloaded while signed in, so a locked phone keeps playing past the hour.
- **Corrections:** title, author, genre and which book a file belongs to can be changed in the app. They are saved on that phone only; Drive is never changed.

## Files

- `index.html` – page and styles
- `app.js` – library, auto-sort, lookups, player. Settings at the top: `CLIENT_ID`, `SOURCES` (the Audiobooks folder ID), `BOOKS_KEY` (optional Google Books key).
- `meta.js` – reads tags and chapter marks with small range requests, without downloading whole files
- `sw.js` – service worker: adds the sign-in to audio and cover requests, keeps downloaded audio and covers, and lets the app open offline
- `manifest.webmanifest`, `icon-*.png` – home-screen app

## Setup

1. Google Cloud: enable the Google Drive API; OAuth consent screen (External, Testing) with each listener as a test user; a Web application client with `https://nickprocenko.github.io` as an authorized JavaScript origin.
2. Share the Drive folder with the same people as Viewer.
3. GitHub Pages: deploy from `main`, root folder.
