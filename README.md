<img src="img/icon-192.png" width="96" alt="Docora icon">

# Docora

A PDF reader, document scanner and PDF toolbox that runs in the browser. Files are processed on the device and are never uploaded.

- **Read and mark up:** search, thumbnails, contents, night reading, highlights, notes, drawing, text, shapes, signatures, form filling, redaction
- **Scan:** camera or photos, automatic edge finding, perspective correction, shadow removal, ID card layout, English text recognition
- **Tools:** merge, split, organise, extract, crop, compress, PDF to and from JPG and Word, PDF to text, protect, unlock, watermark, page numbers, flatten

## Run it

There is no build step. Serve the folder and open it:

```
python3 -m http.server 8000
```

Then go to http://localhost:8000. The live camera needs `localhost` or HTTPS.

## Layout

| Path | What it holds |
| --- | --- |
| `index.html`, `css/app.css` | Screens and styling |
| `js/core.js` | Storage, saving, and shared PDF operations |
| `js/viewer.js` | The reader and mark-up |
| `js/scan.js` | The scanner |
| `js/tools.js` | The toolbox |
| `js/main.js` | Navigation, home screen, opening files |
| `js/ocr-worker.js` | Starts text recognition with the bundled English model |
| `img/` | Logo and icons. `icon-maskable-512.png` is for phones that cut their own icon shape |
| `lib/` | Third-party libraries, unmodified. See `THIRD-PARTY.md` |

The browser storage keys still start with `sheaf`, the app's first name. Renaming them would hide files people have already saved.
