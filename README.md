# Library

A personal media library that runs as a web app (add it to the home screen). Each media type has its own
Google Drive folder, all inside one shared parent folder, **Media Library** (share that one folder with everyone). The app finds each type's folder there by name (Audiobooks, Music, Sheet Music, Movies, Shows, Comics, Ebooks); Audiobooks also keeps working from its old place. A media type menu at the top switches between types: Audiobooks always, the others once their folder has something in it. The last one used is remembered.
 Audiobooks, Music and Sheet Music work now; Movies, Shows, Comics and Ebooks have tabs that list
their folder until playback for them is added.

## What it does

- **Sign-in:** each listener signs in with their own Google account, read-only Drive access. The folder stays private and is shared by email. Google's sign-in lasts an hour; it is renewed quietly when a button is tapped in the last 25 minutes.
- **Auto-sort:** every audio file under the Audiobooks folder is matched to a book from its tags (ID3 / MP4), its file name and the folders around it. Loose separate books in one folder become separate books. Disc folders (CD 1, Part 2) join their parent. An online lookup (Open Library, then Google Books) fixes the author and title (folder "J martin" shows as George R. R. Martin), and adds a genre and a cover.
- **Folder names beat tags:** a book folder named "N - Title - Author - Year" and an author folder at the top of Audiobooks are trusted over the files' own tags, which often name the narrator or the uploader. A list number in front of a title ("042 - Dune", "3- Foundation") is not shown.
- **Mini player:** the player folds down to a slim bar (cover, title, play/pause, progress line) with the arrow button or a swipe down, so the library can be browsed while a book plays. Tap the bar or swipe up to open it again. The choice is remembered.
- **Group by and sort by** (under the filter icon): two separate menus. Group by sets the shelves: Genre, Release date (by decade), Author, Series (books in series order), Status (in progress / not started / finished) or None (one shelf). Sort by orders the books on each shelf: Title A to Z or Z to A (a leading "The", "A" or "An" is ignored), Recently played, Recently added (when the files appeared in Drive).
- **Series** come from tags (SERIES / SERIES-PART, MVNM / MVIN, a grouping tag like "Stormlight Archive, Book 1"), from titles like "A Game of Thrones (A Song of Ice and Fire, Book 1)" or "Mistborn, Book 2: The Well of Ascension", and from folders like `Author/Series/01 Book`. Series and number can be fixed in Edit details.
- **Chapters:** a book of many files has one chapter per file, named Chapter 1, 2… A single-file book uses its embedded chapter marks (M4B chapter track or Nero chapters, MP3 CHAP frames); with none it is one track with 30-second skips.
- **Covers:** an image in the book's Drive folder first (EmbeddedCover.jpg, cover.jpg, or one named like the audio file), otherwise Open Library or Google Books.
- **Playing:** resume per book, speed, sleep timer, lock-screen and headphone controls. Audio streams from Drive in 2 MB blocks; blocks on the phone are played from there.
- **Top bar:** the media type picker (every media type, always; an empty one says "Looks empty in here..." and names the Media Library folder to fill) with a gear for Settings next to it. In the top right corner, the totals: how much is downloaded on this phone, and how much of the smart downloads space is in use (with a thin progress line while downloading); tap them for the Downloads page.
- **Refresh, search and filter** are icons beside the stats. Search opens a search box (title, author, series or genre); tapping it again, or Esc, closes and clears it. Filter opens Group by, Sort by and the genre chips; a picked genre stays in force when it's closed (a dot on the icon and a "Showing … only. Show all" line). Music and Sheet music have the refresh and search icons.
- **Bookshelf:** each spine carries a band of its book's cover art (plain bands when there's no cover). Tapping a spine lifts the book off the shelf, tips it towards you and opens its page (straight away with reduced motion on). While the shelf of spines is being moved, the covers follow it: they show the book in the middle of the shelf and its neighbours, with "On the shelf", its genre and a short line (series, % heard or Not started, chapters); the spine in focus lifts. Swiping the covers then moves the shelf one book at a time. Five seconds after the shelf stops, the covers fade back to Continue reading and suggestions.
- **Downloads (the button in the top right):** one page for everything on the phone, in four sections.
  - *Playing now:* the book playing always downloads in full.
  - *Smart downloads:* books you've started and not finished, played in the last 60 days, most recent first, downloaded from the top until the size limit (a slider in Settings, 1 GB to start). A short description sits under the heading. Each one has Remove and Abandon.
  - *Downloaded for later:* books you tapped Download on. They stay outside the limit, even before you start them.
  - *Archived:* books pushed past the limit, removed by hand, or unplayed for 60 days. The place is kept and the audio removed, and they don't download again until you press Resume (or play them), which puts them back at the top of smart downloads.
  - *Abandon* (smart or archived) clears the place and sets the book back to Not started; Remove and Abandon show a short Undo.
  - Wi-Fi only unless mobile data is switched on; the app asks the browser for persistent storage.
- **On top of the shelf:** the shelf is one bookcase: covers stand face-out on its top board, the spines sit in the compartment below, and the details (reason, title, author, genre, Play or Resume) sit above the covers. Up to 10 covers. First the book you listened to last ("Continue reading"), then up to 4 other part-done books ("Pick up where you left off"), then today's suggestions: books you haven't started, chosen once a day. Best reasons first: the next book in a series you're reading or finished ("Next up in Mistborn"), the same author or genre as a book you finished or started ("Because you finished Foundation"), the season ("Feeling spooky?" in October, winter titles in December and January, adventures in summer), then new arrivals; at most two by one author. Swipe or tap the side covers to move; it slides on every 8 seconds while on screen (not while touched, and not with reduced motion on). Under the shelf: the reason, title, author, Play or Resume, and ✕ on suggestions to never see that book suggested again (with Undo). Settings can turn suggestions off (the part-done books stay) and bring back dismissed books.
- **Finishing:** a book counts as finished once it's in its last few minutes (the credits), or with the Mark finished button on its page. It shows "Finished" and the date, leaves smart downloads, and its audio is removed. Pressing play on a finished book asks "Listen again from the start?" and then it's in progress again, at the top of smart downloads. A Settings switch (off to start) also counts how many times each book was finished.
- **Corrections:** title, author, genre and which book a file belongs to can be changed in the app. The folder owner's fixes go to `library-corrections.json` in the Audiobooks folder, written with the `drive.file` permission (asked for on the first save only), so everyone the folder is shared with sees them. Other people's fixes stay on their own phone. Audio files are never changed.

- **Music:** albums from the Music folder (Artist / Album / songs works best; disc folders join their album, a cover.jpg in the album folder is its cover). Track titles, order, artist and year come from tags where present, otherwise from file and folder names. Albums play in the same player and mini player as audiobooks, one track after another, always at normal speed; no place is kept per track. An album can be downloaded for offline listening.
- **Sheet music:** PDFs anywhere in the Sheet Music folder (subfolders become sections). A score opens full screen with the screen kept awake; one page, or two side by side on a wide screen (button: Auto / 1 page / 2 pages). Turn pages by tapping the right side (forward) or left side (back), or with a Bluetooth page-turner pedal (arrow keys, Page Up/Down, Space or Enter). This app only shows the pages; MIDI and practice tools live in a separate music hub app, which can sign in through the same Google Cloud OAuth client by adding its web address as another authorized JavaScript origin. The last page is remembered, and opened scores are kept on the phone for offline use.

- **Updates:** reopening the app is enough to get a new version (no need to reinstall; reinstalling would wipe downloads). While the app is open, it checks for a new version when it comes back to the front and every 30 minutes, and shows "Update available, tap to reload". Nothing reloads until it's tapped, so playback isn't cut off; downloads, places and settings stay.

## Files

- `index.html` – page and styles
- `app.js` – library, auto-sort, lookups, player. Settings at the top: `CLIENT_ID`, `SOURCES` (one Drive folder ID per media type), `BOOKS_KEY` (optional Google Books key).
- `meta.js` – reads tags and chapter marks with small range requests, without downloading whole files
- `vendor/pdfjs/` – Mozilla pdf.js 4.10 (Apache 2.0), draws sheet music pages
- `sw.js` – service worker: adds the sign-in to audio and cover requests, keeps downloaded audio and covers, and lets the app open offline
- `manifest.webmanifest`, `icon-*.png` – home-screen app

## Setup

1. Google Cloud: enable the Google Drive API; OAuth consent screen (External, Testing) with each listener as a test user, and the scopes `drive.readonly` and `drive.file` under Data Access; a Web application client with `https://nickprocenko.github.io` as an authorized JavaScript origin.
2. Share the Drive folder with the same people as Viewer.
3. GitHub Pages: deploy from `main`, root folder.
