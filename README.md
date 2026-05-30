# Handwriting Font Kit

Make a rough personal font from your own handwriting.

This is intentionally small: print or annotate the PDF sheet, write one glyph per box, export the filled PDF, then run a script that turns the black ink into font files.

[Download the blank handwriting sheet](templates/handwriting-font-sheets.pdf)

![First page of the blank handwriting sheet](assets/screenshots/sheet-page-01.png)

Example output from a filled sheet:

![Example generated handwriting font specimen](assets/screenshots/example-specimen.png)

## What You Get

- A 7-page A4 handwriting sheet with boxes for letters, numbers, punctuation, symbols, German characters, and common Latin accents.
- A script to regenerate the sheet and manifest.
- A script to build `.ttf`, `.woff`, and `.woff2` files from a filled PDF.
- A specimen HTML page and JSON build report after each font build.

This is not a professional type-design pipeline. It is a quick way to make a funny, personal handwriting font for a website, notes, zines, prototypes, or internal tools.

## Quick Start

Install the JavaScript dependency:

```sh
npm install
```

Set up the Python dependencies:

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Fill the PDF:

1. Open `templates/handwriting-font-sheets.pdf` on an iPad or tablet.
2. Use a black pen/marker tool.
3. Keep each glyph inside its box. Descenders like `g`, `p`, `q`, `j`, and `y` should go below the baseline but stay inside the box.
4. Export the result as a PDF, not as screenshots.
5. Save it as `input/filled.pdf`.

Build the font:

```sh
npm run build:font
```

The output lands in:

```text
build/font/
```

Default artefacts:

```text
build/font/my-handwriting.ttf
build/font/my-handwriting.woff
build/font/my-handwriting.woff2
build/font/my-handwriting-specimen.html
build/font/my-handwriting-build-report.json
```

If `.woff2` is skipped, install the Python `brotli` package and run the build again:

```sh
pip install brotli
```

## Custom Font Name

```sh
python3 scripts/build-font.py \
  --input input/filled.pdf \
  --family "Ada Handwriting" \
  --basename ada-handwriting
```

## Regenerate the Blank Sheet

The checked-in PDF is ready to use, but you can regenerate it:

```sh
npm run generate:sheet
```

That writes:

```text
templates/handwriting-font-sheets.pdf
templates/handwriting-font-sheets.html
templates/handwriting-font-sheets-manifest.json
build/previews/
```

The manifest is important. The font builder uses it to map each box on the page to the right Unicode character.

## Glyph Set

Included:

```text
a-z
A-Z
0-9
. , : ; ! ? ' " ` ‘ ’ “ ” - – — _ ( ) [ ] { } / \ | … •
@ # & * + = < > % ‰ € $ £ ° § ^ ~ © ® ™ × ÷
ä ö ü Ä Ö Ü ß é è ê á à â ó ò ô í ì î ñ ç
É È Ê Á À Â Ó Ò Ô Í Ì Î Ñ Ç
space
```

## How It Works

The sheet generator writes a PDF and a JSON manifest. Each glyph box has exact coordinates.

The font builder reads the filled PDF, extracts black vector ink paths, assigns each path to the matching manifest cell, converts the curves to TrueType outlines, and writes the font files.

Because of that, export quality matters. A vector PDF export works best. If your app exports the handwriting as a flat raster image, the current builder will probably not extract the glyphs correctly.

## Tips For Better Results

- Write naturally, but keep the glyph centred in the box.
- Use consistent stroke width.
- Keep marks black. Avoid grey, pencil, highlights, or coloured ink.
- Do not draw over the printed character label in the corner.
- Leave the `space` box blank.
- Expect the first build to be charming rather than typographically polished. Spacing and kerning are intentionally basic.

## Repository Layout

```text
assets/screenshots/       README images
input/                    local filled PDFs, ignored by git
scripts/generate-sheet.mjs
scripts/build-font.py
templates/                blank PDF, HTML source, and manifest
build/                    generated fonts and previews, ignored by git
```

## Publishing Notes

Do not commit someone else's filled handwriting sheet without asking them. A handwriting font is personal source material.

The scripts are MIT licensed. Fonts generated with the kit are yours.
