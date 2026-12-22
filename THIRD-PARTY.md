# Third-party software in `lib/`

| Library | Version | Licence |
| --- | --- | --- |
| [PDF.js](https://github.com/mozilla/pdf.js) | 3.11.174 | Apache-2.0 |
| [@cantoo/pdf-lib](https://github.com/cantoo-scribe/pdf-lib) | 2.11.1 | MIT |
| [Tesseract.js](https://github.com/naptha/tesseract.js) | 5.1.1 | Apache-2.0 |
| [tesseract.js-core](https://github.com/naptha/tesseract.js-core) | 5.1.1 | Apache-2.0 |
| [English model, @tesseract.js-data/eng](https://github.com/naptha/tessdata) | 1.0.0 | MIT package; model from the Tesseract project, Apache-2.0 |
| [JSZip](https://github.com/Stuk/jszip) | 3.10.1 | MIT or GPL-3.0 (used under MIT) |
| [Mammoth](https://github.com/mwilliamson/mammoth.js) | 1.8.0 | BSD-2-Clause |

PDF.js must keep `isEvalSupported: false`, as set in `js/`: this version has a known script-injection flaw (CVE-2024-4367) when it is on.

# Fonts in `fonts/`

Inter and Montserrat, both under the SIL Open Font License 1.1. The licence texts are beside them.
