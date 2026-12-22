<img src="img/icon-192.png" width="96" alt="Docora icon">

# Docora

A PDF reader, document scanner and PDF toolbox that runs in the browser. Files are processed on the device and are never uploaded.

- **Read and mark up:** search, thumbnails, contents, night reading, highlights, notes, drawing, text, shapes, signatures, form filling, redaction
- **Scan:** camera with automatic capture or photos, automatic edge finding, perspective correction, shadow removal, ID card layout, English text recognition
- **Share:** send a document as a full, original, smaller or password-locked PDF, pictures, Word or text, through the device's share menu (WhatsApp, Telegram, Viber, email and others). Where a browser cannot attach files, Docora saves the file and opens the app
- **Reading view:** the text of a page re-set to fit the screen, with adjustable size and reading aloud
- **Files:** folders, stars, search, sorting, bulk actions, backup and restore
- **Settings:** collapsible groups for appearance, reading, scanning, marks, sharing, files and privacy
- **Tools:** merge, split, organise, extract, crop, compress, PDF to and from JPG and Word, PDF to text, protect, unlock, watermark, page numbers, flatten

## Run it

There is no build step. Serve the folder and open it:

```
python3 -m http.server 8000
```

Then go to http://localhost:8000. The live camera needs `localhost` or HTTPS.

## Install it on a phone or computer

Docora is an installable web app that also works offline. It needs its own HTTPS address, for example GitHub Pages (Settings, Pages, deploy from the `main` branch, root folder). Then open that address and:

- **Android, Chrome or Edge:** tap "Install Docora on this device" on the home screen
- **iPhone or iPad:** in Safari, tap Share, then Add to Home Screen

After the first visit the app opens without a connection. Code changes reach people the next time they open it online. A new script or style file must also be listed in `CODE` in `sw.js`. If you change anything in `lib/`, `fonts/` or `img/`, raise `FIXED` in `sw.js` so installed copies fetch the new files.

## Layout

| Path | What it holds |
| --- | --- |
| `index.html`, `css/app.css`, `css/shell.css` | Screens and styling. `shell.css` holds navigation, home, files, settings and sheets |
| `js/core.js` | Storage, saving, and shared PDF operations |
| `js/viewer.js` | The reader and mark-up |
| `js/scan.js` | The scanner |
| `js/tools.js` | The toolbox |
| `js/share.js` | Share versions and hand-off to other apps |
| `js/flow.js` | Reading view |
| `js/files.js` | Home and Files screens |
| `js/settings.js` | Preferences and the Settings screen |
| `js/main.js` | Navigation, home screen, opening files |
| `js/ocr-worker.js` | Starts text recognition with the bundled English model |
| `js/install.js`, `sw.js`, `manifest.webmanifest` | Installing and offline use |
| `fonts/` | Inter and Montserrat |
| `img/` | Logo and icons. `icon-maskable-512.png` is for phones that cut their own icon shape |
| `lib/` | Third-party libraries, unmodified. See `THIRD-PARTY.md` |

The browser storage keys still start with `sheaf`, the app's first name. Renaming them would hide files people have already saved.
