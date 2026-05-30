import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import puppeteer from "puppeteer";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const page = {
  width: 210,
  height: 297,
  marginX: 10,
  marginTop: 12,
  marginBottom: 12,
  headerHeight: 24,
};

const grid = {
  cols: 5,
  rows: 5,
  gapX: 3,
  gapY: 3,
};

const groups = [
  { name: "Lowercase", chars: "abcdefghijklmnopqrstuvwxyz".split("") },
  { name: "Uppercase", chars: "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") },
  { name: "Digits", chars: "0123456789".split("") },
  {
    name: "Punctuation",
    chars: [
      ".", ",", ":", ";", "!", "?", "'", "\"", "`", "‘", "’", "“", "”",
      "-", "–", "—", "_", "(", ")", "[", "]", "{", "}", "/", "\\", "|",
      "…", "•",
    ],
  },
  {
    name: "Symbols",
    chars: [
      "@", "#", "&", "*", "+", "=", "<", ">", "%", "‰", "€", "$", "£",
      "°", "§", "^", "~", "©", "®", "™", "×", "÷",
    ],
  },
  {
    name: "German and accents",
    chars: [
      "ä", "ö", "ü", "Ä", "Ö", "Ü", "ß", "é", "è", "ê", "á", "à", "â",
      "ó", "ò", "ô", "í", "ì", "î", "ñ", "ç", "É", "È", "Ê", "Á", "À",
      "Â", "Ó", "Ò", "Ô", "Í", "Ì", "Î", "Ñ", "Ç",
    ],
  },
  { name: "Spacing", chars: [" "] },
];

const sampleRows = [
  "Your name here",
  "Hamburgefonts",
  "minimum",
  "AVATAR",
  "Ill 11 OO 00",
  "Pack my box with five dozen liquor jugs.",
  "Victor jagt zwölf Boxkämpfer quer über den Sylter Deich.",
  "ÄÖÜ äöü ß éèê ñ ç",
  "0123456789 €$£ @#&",
];

function parseArgs(argv) {
  const options = {
    out: "templates",
    previewOut: "build/previews",
    basename: "handwriting-font-sheets",
    title: "Handwriting font sheet",
    subtitle: "write each glyph once in black ink",
  };

  for (let index = 2; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = argv[index + 1];
    if (arg === "--out") {
      options.out = next;
      index += 1;
    } else if (arg === "--preview-out") {
      options.previewOut = next;
      index += 1;
    } else if (arg === "--basename") {
      options.basename = next;
      index += 1;
    } else if (arg === "--title") {
      options.title = next;
      index += 1;
    } else if (arg === "--subtitle") {
      options.subtitle = next;
      index += 1;
    } else if (arg === "--help" || arg === "-h") {
      printHelp();
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return options;
}

function printHelp() {
  console.log(`Usage: node scripts/generate-sheet.mjs [options]

Options:
  --out <dir>          Output directory for PDF, HTML, and manifest
  --preview-out <dir>  Output directory for PNG previews
  --basename <name>    Base filename
  --title <text>       Header title
  --subtitle <text>    Header subtitle
`);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function codepoint(value) {
  return `U+${value.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}`;
}

function chunk(items, size) {
  const chunks = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

function glyphLabel(glyph) {
  return glyph === " " ? "space" : glyph;
}

function buildGlyphs() {
  return groups.flatMap((group) =>
    group.chars.map((glyph) => ({
      glyph,
      label: glyphLabel(glyph),
      codepoint: codepoint(glyph),
      group: group.name,
    })),
  );
}

function renderHeader(title, subtitle, pageNumber, totalPages) {
  return `
    <header class="sheet-header">
      <div>
        <h1>${escapeHtml(title)}</h1>
        <p>${escapeHtml(subtitle)}</p>
      </div>
      <div class="page-number">Page ${pageNumber} / ${totalPages}</div>
    </header>
  `;
}

function renderGlyphCell(glyph, index, metrics, pageNumber) {
  const col = index % grid.cols;
  const row = Math.floor(index / grid.cols);
  const x = page.marginX + col * (metrics.cellWidth + grid.gapX);
  const y = metrics.gridTop + row * (metrics.cellHeight + grid.gapY);
  const style = `left:${x}mm;top:${y}mm;width:${metrics.cellWidth}mm;height:${metrics.cellHeight}mm;`;

  return {
    html: `
      <section class="glyph-cell" style="${style}">
        <div class="glyph-label">${escapeHtml(glyph.label)}</div>
        <div class="glyph-code">${escapeHtml(glyph.codepoint)}</div>
        <div class="guide cap"></div>
        <div class="guide x-height"></div>
        <div class="guide baseline"></div>
        <div class="guide descender"></div>
        ${
          glyph.glyph === " "
            ? '<div class="space-brackets"><span></span><span></span></div><div class="space-note">leave blank</div>'
            : ""
        }
      </section>
    `,
    manifest: {
      page: pageNumber,
      glyph: glyph.glyph,
      label: glyph.label,
      codepoint: glyph.codepoint,
      group: glyph.group,
      boundsMm: {
        x: Number(x.toFixed(3)),
        y: Number(y.toFixed(3)),
        width: Number(metrics.cellWidth.toFixed(3)),
        height: Number(metrics.cellHeight.toFixed(3)),
      },
      guideLinesMmFromCellTop: {
        capHeight: 15,
        xHeight: 24,
        baseline: 34,
        descender: 41,
      },
    },
  };
}

function renderGlyphPage(glyphs, pageNumber, totalPages, metrics, options) {
  const groupsOnPage = [...new Set(glyphs.map((glyph) => glyph.group))].join(" / ");
  const cells = glyphs.map((glyph, index) => renderGlyphCell(glyph, index, metrics, pageNumber));
  return {
    html: `
      <article class="sheet-page" data-page="${pageNumber}">
        ${renderHeader(options.title, `${groupsOnPage} - ${options.subtitle}`, pageNumber, totalPages)}
        <div class="grid-layer">${cells.map((cell) => cell.html).join("")}</div>
      </article>
    `,
    manifestCells: cells.map((cell) => cell.manifest),
  };
}

function renderSamplePage(pageNumber, totalPages, metrics, options) {
  const rowTop = metrics.gridTop + 2;
  const gap = 4;
  const rowHeight = (page.height - rowTop - page.marginBottom - gap * (sampleRows.length - 1)) / sampleRows.length;

  const rows = sampleRows
    .map((label, index) => {
      const y = rowTop + index * (rowHeight + gap);
      return `
        <section class="sample-row" style="left:${page.marginX}mm;top:${y}mm;width:${page.width - page.marginX * 2}mm;height:${rowHeight}mm;">
          <div class="sample-label">${escapeHtml(label)}</div>
          <div class="sample-guide cap"></div>
          <div class="sample-guide x-height"></div>
          <div class="sample-guide baseline"></div>
          <div class="sample-guide descender"></div>
        </section>
      `;
    })
    .join("");

  return `
    <article class="sheet-page" data-page="${pageNumber}">
      ${renderHeader(options.title, "Spacing and rhythm samples - write the full text on each line", pageNumber, totalPages)}
      <div class="grid-layer">${rows}</div>
    </article>
  `;
}

function renderHtml(glyphPages, totalPages, metrics, options) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>${escapeHtml(options.title)}</title>
    <style>
      @page { size: A4; margin: 0; }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        background: #f1f1ee;
        color: #111;
        font-family: "Avenir Next", "Helvetica Neue", Arial, sans-serif;
      }
      .sheet-page {
        position: relative;
        width: ${page.width}mm;
        height: ${page.height}mm;
        margin: 0 auto 10mm;
        overflow: hidden;
        background: #fffdf8;
        page-break-after: always;
      }
      .sheet-header {
        position: absolute;
        left: ${page.marginX}mm;
        top: ${page.marginTop}mm;
        right: ${page.marginX}mm;
        height: ${page.headerHeight}mm;
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        border-bottom: 0.35mm solid #111;
      }
      .sheet-header h1 {
        margin: 0 0 2mm;
        font-size: 13pt;
        line-height: 1.1;
        letter-spacing: 0;
      }
      .sheet-header p {
        margin: 0;
        max-width: 132mm;
        color: #555;
        font-size: 7.5pt;
        line-height: 1.35;
      }
      .page-number {
        color: #555;
        font-size: 8pt;
        line-height: 1.2;
        white-space: nowrap;
      }
      .grid-layer { position: absolute; inset: 0; }
      .glyph-cell {
        position: absolute;
        border: 0.28mm solid #9d9a91;
        border-radius: 1.4mm;
        background:
          linear-gradient(90deg, transparent calc(50% - 0.1mm), rgba(120, 120, 120, 0.14) calc(50% - 0.1mm), rgba(120, 120, 120, 0.14) calc(50% + 0.1mm), transparent calc(50% + 0.1mm)),
          #fffefa;
      }
      .glyph-label {
        position: absolute;
        top: 2.2mm;
        left: 2.5mm;
        color: #6f6a60;
        font-size: 15pt;
        font-weight: 700;
        line-height: 1;
      }
      .glyph-code {
        position: absolute;
        top: 2.7mm;
        right: 2.5mm;
        color: #aaa69c;
        font-size: 5.6pt;
        line-height: 1;
      }
      .guide {
        position: absolute;
        left: 2.5mm;
        right: 2.5mm;
        border-top: 0.2mm solid rgba(80, 80, 80, 0.34);
      }
      .guide.cap { top: 15mm; }
      .guide.x-height {
        top: 24mm;
        border-top-style: dashed;
        border-top-color: rgba(80, 80, 80, 0.24);
      }
      .guide.baseline {
        top: 34mm;
        border-top-color: rgba(45, 45, 45, 0.48);
      }
      .guide.descender {
        top: 41mm;
        border-top-style: dashed;
        border-top-color: rgba(80, 80, 80, 0.22);
      }
      .space-brackets {
        position: absolute;
        top: 16mm;
        left: 7mm;
        right: 7mm;
        height: 20mm;
        display: flex;
        justify-content: space-between;
      }
      .space-brackets span {
        width: 0;
        height: 100%;
        border-left: 0.35mm solid rgba(80, 80, 80, 0.3);
      }
      .space-note {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 7mm;
        color: #aaa69c;
        font-size: 6pt;
        line-height: 1;
        text-align: center;
        text-transform: uppercase;
      }
      .sample-row {
        position: absolute;
        border: 0.28mm solid #9d9a91;
        border-radius: 1.4mm;
        background: #fffefa;
      }
      .sample-label {
        position: absolute;
        top: 1.8mm;
        left: 2.8mm;
        color: #817b70;
        font-size: 7.5pt;
        line-height: 1;
      }
      .sample-guide {
        position: absolute;
        left: 2.8mm;
        right: 2.8mm;
        border-top: 0.2mm solid rgba(80, 80, 80, 0.26);
      }
      .sample-guide.cap { top: 8mm; }
      .sample-guide.x-height {
        top: 13mm;
        border-top-style: dashed;
        border-top-color: rgba(80, 80, 80, 0.18);
      }
      .sample-guide.baseline {
        top: calc(100% - 9mm);
        border-top-color: rgba(45, 45, 45, 0.44);
      }
      .sample-guide.descender {
        top: calc(100% - 4mm);
        border-top-style: dashed;
        border-top-color: rgba(80, 80, 80, 0.18);
      }
      @media print {
        body { background: #fff; }
        .sheet-page { margin: 0; }
      }
    </style>
  </head>
  <body>
    ${glyphPages.map((entry) => entry.html).join("")}
    ${renderSamplePage(totalPages, totalPages, metrics, options)}
  </body>
</html>
`;
}

async function findBrowserExecutable() {
  const candidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // Try the next known browser path.
    }
  }
  return undefined;
}

async function renderPdfAndPreviews(htmlPath, pdfPath, previewDir) {
  const executablePath = await findBrowserExecutable();
  const browser = await puppeteer.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });

  try {
    const browserPage = await browser.newPage();
    await browserPage.setViewport({ width: 794, height: 1123, deviceScaleFactor: 2 });
    await browserPage.goto(pathToFileURL(htmlPath).href, { waitUntil: "networkidle0" });
    await browserPage.emulateMediaType("print");
    await browserPage.pdf({
      path: pdfPath,
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
    });

    const pages = await browserPage.$$(".sheet-page");
    for (let index = 0; index < pages.length; index += 1) {
      await pages[index].screenshot({
        path: path.join(previewDir, `sheet-page-${String(index + 1).padStart(2, "0")}.png`),
      });
    }
  } finally {
    await browser.close();
  }
}

async function main() {
  const options = parseArgs(process.argv);
  const outputDir = path.resolve(rootDir, options.out);
  const previewDir = path.resolve(rootDir, options.previewOut);
  const htmlPath = path.join(outputDir, `${options.basename}.html`);
  const pdfPath = path.join(outputDir, `${options.basename}.pdf`);
  const manifestPath = path.join(outputDir, `${options.basename}-manifest.json`);

  const metrics = {
    gridTop: page.marginTop + page.headerHeight,
    cellWidth: (page.width - page.marginX * 2 - grid.gapX * (grid.cols - 1)) / grid.cols,
    cellHeight:
      (page.height -
        (page.marginTop + page.headerHeight) -
        page.marginBottom -
        grid.gapY * (grid.rows - 1)) /
      grid.rows,
  };

  await fs.mkdir(outputDir, { recursive: true });
  await fs.mkdir(previewDir, { recursive: true });

  const glyphs = buildGlyphs();
  const pageChunks = chunk(glyphs, grid.cols * grid.rows);
  const totalPages = pageChunks.length + 1;
  const glyphPages = pageChunks.map((pageGlyphs, index) =>
    renderGlyphPage(pageGlyphs, index + 1, totalPages, metrics, options),
  );

  const manifest = {
    name: options.title,
    generatedAt: new Date().toISOString(),
    pageSizeMm: { width: page.width, height: page.height },
    grid: {
      columns: grid.cols,
      rows: grid.rows,
      cellWidthMm: Number(metrics.cellWidth.toFixed(3)),
      cellHeightMm: Number(metrics.cellHeight.toFixed(3)),
      gapXmm: grid.gapX,
      gapYmm: grid.gapY,
      topMm: metrics.gridTop,
      leftMm: page.marginX,
    },
    output: {
      html: path.relative(rootDir, htmlPath),
      pdf: path.relative(rootDir, pdfPath),
      previews: path.relative(rootDir, previewDir),
    },
    cells: glyphPages.flatMap((glyphPage) => glyphPage.manifestCells),
  };

  await fs.writeFile(htmlPath, renderHtml(glyphPages, totalPages, metrics, options));
  await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  await renderPdfAndPreviews(htmlPath, pdfPath, previewDir);

  console.log(`Wrote ${path.relative(rootDir, htmlPath)}`);
  console.log(`Wrote ${path.relative(rootDir, pdfPath)}`);
  console.log(`Wrote ${path.relative(rootDir, manifestPath)}`);
  console.log(`Wrote previews to ${path.relative(rootDir, previewDir)}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
