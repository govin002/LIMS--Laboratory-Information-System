/* ─────────────────────────────────────────────────────────────────
   Sticker print verification (headless Chrome + pdfjs).
   Builds a harness page replicating the SampleCollectionPage print DOM
   (MUI Dialog → Paper → DialogTitle/DialogContent chrome + hidden
   .sticker-print-area), inlines the REAL @media print rules from
   frontend/src/index.css, prints it with headless Chrome, then checks
   the produced PDF: 1 page, only the label text, no dialog chrome text.
   Usage: node scripts/verify-sticker-print.mjs
   ───────────────────────────────────────────────────────────────── */
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const CSS_PATH = join(ROOT, 'frontend/src/index.css');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT_PDF = join(tmpdir(), `sticker-print-check-${Date.now()}.pdf`);
const HTML = join(tmpdir(), `sticker-print-check-${Date.now()}.html`);

const css = readFileSync(CSS_PATH, 'utf8');
const printCss = css.slice(css.indexOf('@media print'));

const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>${printCss}</style>
<style>
  /* MUI base styles the harness needs (screen-visuals only, print rules come from index.css) */
  .MuiDialog-container { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; }
  .MuiPaper-root { background: #fff; box-shadow: 0 4px 24px rgba(0,0,0,.2); border-radius: 10px; max-width: 900px; width: 900px; font-family: Arial; }
  .MuiDialogTitle-root { padding: 16px; font-weight: 700; display: flex; justify-content: space-between; }
  .MuiDialogContent-root { padding: 20px; display: flex; justify-content: center; background: #F8FAFC; }
  .screen-preview { width: 192px; border: 1.5px dashed #94A3B8; border-radius: 4px; padding: 8px; text-align: center; }
</style>
</head>
<body>
  <div id="app-header">SAMPLE COLLECTION PAGE CHROME</div>
  <div class="MuiDialog-container">
    <div class="MuiPaper-root">
      <div class="MuiDialogTitle-root">
        <span>Print Barcode Sticker</span>
        <span>&larr; Back &nbsp; Print &nbsp; &times;</span>
      </div>
      <div class="MuiDialogContent-root">
        <div class="screen-preview">
          <div style="font-weight:800;text-transform:uppercase">MR. GOVINDA SHRESTHA</div>
          <div>Lab: 100002 · 25YRS/Male</div>
          <div>Complete Blood Count (CBC) · Sep 25, 2026</div>
          <div style="letter-spacing:1px">|||| ||| || |||| |||</div>
        </div>
      </div>
      <div class="sticker-print-area" style="width:50.8mm;height:25.4mm">
        <div style="font-weight:800;text-transform:uppercase">MR. GOVINDA SHRESTHA</div>
        <div>Lab: 100002 · 25YRS/Male</div>
        <div>Complete Blood Count (CBC) · Sep 25, 2026</div>
        <div style="letter-spacing:1px">|||| ||| || |||| |||</div>
      </div>
    </div>
  </div>
</body>
</html>`;

writeFileSync(HTML, html);

// 1. Print with headless Chrome (no header/footer, background graphics on)
execSync(`"${CHROME}" --headless=new --disable-gpu --no-pdf-header-footer --print-to-background --print-to-pdf="${OUT_PDF}" "${HTML}"`, { stdio: 'pipe' });

// 2. Inspect the PDF with pdfjs
const { createRequire } = await import('node:module');
const require_ = createRequire(join(ROOT, 'frontend/package.json'));
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs').catch(() => require_('pdfjs-dist/legacy/build/pdf.mjs'));

const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(OUT_PDF)), useSystemFonts: true }).promise;
const page = await doc.getPage(1);
const text = (await page.getTextContent()).items.map(i => i.str).join(' ');
const numPages = doc.numPages;
const vp = page.getViewport({ scale: 1 });

console.log('pages:', numPages);
console.log('page size (pt):', Math.round(vp.width), 'x', Math.round(vp.height));
console.log('pdf text:', text.slice(0, 200));

const checks = [
  ['single page', numPages === 1],
  ['label present (patient name)', /GOVINDA SHRESTHA/i.test(text)],
  ['label present (lab no)', /100002/.test(text)],
  ['label present (test name)', /Complete Blood Count/i.test(text)],
  ['no dialog title', !/Print Barcode Sticker/i.test(text)],
  ['no Back/Print chrome', !/Back\s+Print/i.test(text)],
  ['no page chrome', !/SAMPLE COLLECTION PAGE CHROME/i.test(text)],
  ['no browser header (LIS)', !/\bLIS\b/.test(text)],
];

let fail = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? '✓' : '✗'} ${name}`);
  if (!ok) fail++;
}
console.log(fail === 0 ? '\nSTICKER PRINT: CLEAN' : `\nSTICKER PRINT: ${fail} CHECK(S) FAILED`);
process.exit(fail === 0 ? 0 : 1);
