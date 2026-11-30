# Phase 0 — logo and typography comparison

This is a review artifact based on `staging` at `4a8b2ca6749833d8f2eef400966350b7bbf40c8d`. It does not change application typography or assets.

Open `index.html` through a local static server, for example from this directory: `python3 -m http.server 8788`, then visit `http://127.0.0.1:8788/`. All fonts and images are local. `comparison-1440.png` and `comparison-390.png` are captured previews.

## Logo verification

- The supplied PNG master and WebP are both 1400 × 1400 pixels. Decoding both to RGB yields identical pixels. Their SHA-256 file hashes differ because their encodings differ: PNG `c7a7d189d60ce85bd0542ef14aa9a1c5557e3b436deb353ffb07ba94dfae7296`; WebP `6004e29fc410a244f8aeac35475674577db9dfc2ab4626bac432ef350778c994`.
- Both supplied files have a fully opaque white background. WebP has an alpha channel but every alpha value is 255, so it is **not transparent**. The non-white artwork occupies pixel bounds `(172, 362)–(1227, 1037)` on the square canvas.
- The revised logo removes the extra Arabic word beneath the emblem that appears in the current `apps/web/public/midad-logo-transparent.png`. The emblem itself contains مداد; the English wordmark remains below. The raster image cannot establish an exact original font family or certify a vector original.
- `assets/midad-logo-cropped.webp` removes exterior white space only, with 28 pixels of padding, for this comparison. The unmodified supplied PNG and WebP remain alongside it. No crop or logo swap was applied to the app.

## Font specimen

The specimen shows the current IBM Plex Sans Arabic and Inter beside Noto Kufi Arabic, Alexandria, Readex Pro, Montserrat, and Outfit. Each Arabic or English group uses identical text, sizes, weights, spacing, and light/dark colors. It includes headings, long body copy, small labels, numerals, and Arabic diacritics. The downloaded files are actual WOFF2 fonts, not CSS fallbacks. Chromium loaded all seven families successfully; all sample Arabic and English characters were checked against the relevant font subsets with `fc-query`.

Noto Kufi Arabic has the clearest Kufi geometry in this comparison. Alexandria is compact and regular; Readex Pro is more rounded. Montserrat's uppercase shapes appear closest in spirit to the English wordmark; Outfit is softer. These are visual observations, **not approved font choices**. The logo lettering may be customized.

The candidate WOFF2 files come from `@fontsource-variable/*` version 5.3.0. The current-font specimens come from the already installed `@fontsource/*` version 5.3.0. Package metadata identifies each as SIL Open Font License 1.1; the complete package license texts are in `licenses/`. This artifact adds no app dependency or third-party runtime font request.

## Verification

- Chromium at 1440 and 390 px: seven comparison cards rendered, all seven families loaded, logo loaded, no document horizontal overflow.
- Both screenshots were captured from this standalone local HTML, not hosted TEST.
- No application code, route, workflow, permission, deployment configuration, or database file was changed.
