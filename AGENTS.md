# AGENTS.md

## Working Style

Use British English.

Be concise, direct, and technical. Prefer small, boring changes over clever rewrites.

## Project Purpose

This repo is a small kit for turning a filled handwriting sheet into a rough personal font.

The main workflow is:

1. Generate or download the blank PDF sheet.
2. Fill it digitally with black ink.
3. Export the filled sheet as a PDF.
4. Build `.ttf`, `.woff`, and `.woff2` font files from the filled PDF.

## Important Files

- `scripts/generate-sheet.mjs` creates the blank handwriting sheet PDF, HTML source, manifest, and previews.
- `scripts/build-font.py` extracts black vector ink from a filled PDF and builds font files.
- `templates/handwriting-font-sheets.pdf` is the ready-to-fill sheet.
- `templates/handwriting-font-sheets-manifest.json` is required by the font builder.
- `input/filled.pdf` is the default local input path and should not be committed.
- `build/` contains generated fonts and reports and should not be committed by default.

## Implementation Rules

- Keep scripts dependency-light and easy to run locally.
- Do not add a web app, backend, or hosted service unless explicitly requested.
- Do not commit filled handwriting PDFs or generated personal fonts unless the user explicitly wants to publish them.
- Preserve the manifest contract between the sheet generator and the font builder.
- Keep glyph-set changes explicit and regenerate the template PDF after changing them.

## Verification

Run:

```sh
npm run check
npm run generate:sheet
python3 scripts/build-font.py --help
```

For a real build, place a filled PDF at `input/filled.pdf`, then run:

```sh
npm run build:font
```

Inspect `build/font/*-specimen.html` and the JSON report before claiming the font is usable.
