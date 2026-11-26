/* ─────────────────────────────────────────────────────────────────
   Import test templates (Word .docx files in templates/) into the
   system's test catalog: parameters + units + reference ranges.

   Reads each .docx (raw zip + inflate, zero deps), extracts parameter
   table rows (name / unit / reference-range columns), maps the file to
   the matching seeded LaboratoryTest by name keywords, and POSTs
   parameters via the API (POST /tests/:id/parameters) as admin.

   DRY RUN by default:  node import-templates.mjs
   Apply for real:      node import-templates.mjs --apply
   Only some files:     node import-templates.mjs --apply CBC TFT
   ───────────────────────────────────────────────────────────────── */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { splitRange } from './scripts/range-splitter.mjs';

const APPLY = process.argv.includes('--apply');
const API = 'http://localhost:3000';
const TPL_DIR = path.resolve(import.meta.dirname, '../templates');
const ONLY = process.argv.slice(2).filter(a => !a.startsWith('--')); // argv[0]=node, argv[1]=script — only user args remain

// ─── docx text extraction (no deps) ────────────────────────────
function readDocxParagraphs(file) {
  const buf = fs.readFileSync(file);
  let p = 0;
  while (p < buf.length - 4) {
    if (buf.readUInt32LE(p) !== 0x04034b50) { p++; continue; }
    const nameLen = buf.readUInt16LE(p + 26);
    const extraLen = buf.readUInt16LE(p + 28);
    const name = buf.slice(p + 30, p + 30 + nameLen).toString();
    if (name === 'word/document.xml') {
      const size = buf.readUInt32LE(p + 18);
      const start = p + 30 + nameLen + extraLen;
      const xml = zlib.inflateRawSync(buf.slice(start, start + size)).toString('utf8');
      return xml.split('</w:p>').map(par =>
        (par.match(/<w:t[^>]*>([^<]*)<\/w:t>/g) || [])
          .map(t => t.replace(/<[^>]+>/g, '')).join('')
      ).filter(Boolean);
    }
    p += 30 + nameLen + extraLen;
  }
  throw new Error(`word/document.xml not found in ${file}`);
}

// ─── parameter-row parsing ─────────────────────────────────────
/** Skip everything before the results table starts — the template header
    (report title, patient name, age/sex, dates, column labels). */
function tableStartIndex(paras) {
  for (let i = 0; i < paras.length; i++) {
    if (/^(test|analyte)s?$/i.test(paras[i].trim())) return i + 1;
  }
  return 0;
}
const UNIT_ALIASES = {
  'g/dl': 'g/dL', 'mg/dl': 'mg/dL', 'µiu/ml': 'µIU/mL', 'uiu/ml': 'µIU/mL',
  'iu/ml': 'IU/L', 'mmol/l': 'mmol/L', 'u/l': 'U/L', 'pg/ml': 'pg/mL',
  'ng/dl': 'ng/dL', 'ng/ml': 'ng/mL', 'cells/cumm': 'Cells/cumm', '/mm3': 'Cells/μL',
  'cells/μl': 'Cells/μL', '%': '%', 'fl': 'fL', 'pg': 'pg', 'mil/cumm': 'Cells/cumm',
};

const HEADING_RE = /^(DIFFERENTIAL COUNT|MACROSCOPIC.*EXAMINATION|MICROSCOPIC.*EXAMINATION|COMPLETE BLOOD COUNT.*|RENAL FUNCTION TEST.*|LIVER FUNCTION TEST.*|LIPID PROFILE.*|COAGULATION.*)$/i;
const SKIP_RE = /^(test|result|units?|method|flag|reference range|patient|age|date|doctor|bill|hospital|technician|technologist|department of lab)/i;

/** Parse a paragraph stream into parameter rows. The docx tables flatten to
    one line per CELL in order: NAME, VALUE, UNIT, REFERENCE. Entered values
    (a lone number after the name) are dropped; unit and ref-range cells are
    classified by pattern. Sex-specific ranges like "M 13-17,F 12-15" span a
    single cell and stay intact. */
function parseRows(paras) {
  const isRefRange = (s) =>
    /^[MmFfNnPp]:?[-\s]/.test(s) ||            // M 13-17, F:-3.5-5.0
    /^\d[\d,.]*\s*[-–]\s*\d/.test(s) ||        // 4000-11,000 / 1,50,000-4,50,000
    /^\d+(\.\d+)?\s*[-–]\s*\d/.test(s) ||      // 0.6 - 1.3
    /\(\s*\d/.test(s) ||                        // Euthyroid Adults (0.55 - 4.78)
    /^(nil|normal|negative|not detected|absent)$/i.test(s);
  // A bare number ("44", "3.88") is an ENTERED VALUE, never a reference range.
  const isMethodCell = (s) => /^(clia|elisa|ia|cobas|eclia)$/i.test(s.trim());
  const isUnitCell = (s) =>
    !!UNIT_ALIASES[s.toLowerCase().replace(/\s+/g, '')] ||
    /^(g\/?dl|mg\/?dl|µ?iu\/?ml|mmol\/?l|ng\/?dl|ng\/?ml|pg\/?ml|u\/?l|mm3|cells\/?cumm|cells\/?μl|fL|pg|%|sec|ratio|min)$/i.test(s.trim());
  const isNumber = (s) => /^\d+[.,]?\d*$/.test(s.trim());

  const rows = [];
  let heading = null;
  let i = tableStartIndex(paras);
  while (i < paras.length) {
    const line = paras[i].trim();
    if (HEADING_RE.test(line)) { heading = line.toUpperCase(); i++; continue; }
    const looksLikeName =
      line.length > 1 &&
      !SKIP_RE.test(line) &&
      !/^\d/.test(line) &&
      !isRefRange(line) &&
      !isUnitCell(line) &&
      !/^(clia|elisa|ia|tsh|cobas|eclia)$/i.test(line);
    if (!looksLikeName) { i++; continue; }

    // Gather the following cells until the next plausible NAME or heading.
    // Cells in table order: NAME, VALUE, UNIT, [METHOD], REFERENCE.
    let unit;
    let refRange;
    let j = i + 1;
    while (j < paras.length) {
      const nx = paras[j].trim();
      if (!nx || HEADING_RE.test(nx) || SKIP_RE.test(nx)) break;
      const nameLike = nx.length > 2 && !isNumber(nx) && !isRefRange(nx) && !isUnitCell(nx) && !isMethodCell(nx);
      if (nameLike) break; // next row's parameter name
      if (!unit && isUnitCell(nx) && !isRefRange(nx)) { unit = nx; j++; continue; }
      if (!refRange && isRefRange(nx)) { refRange = nx; j++; continue; }
      // method names (CLIA) or stray entered values — skip without breaking
      j++;
    }
    // TSH-style templates stack multiple reference bands after the unit
    // (age bands, "Euthyroid Adults (...)"), with method names between;
    // keep capturing ref-range-looking cells into one string.
    while (j < paras.length) {
      const nx = paras[j].trim();
      if (!nx || isNumber(nx) || isUnitCell(nx) || isMethodCell(nx)) break;
      if (!isRefRange(nx) && !/^\(/.test(nx) && !/[\d)]\s*\(/.test(nx)) break;
      refRange = refRange ? `${refRange} ${nx}` : nx;
      j++;
    }
    // Drop rows with neither unit nor ref range (stray header leftovers)
    if (unit || refRange) rows.push({ name: line, unit, refRange, heading });
    i = j;
  }
  return rows;
}

/** Expand a parsed table row into one or more demographic rows. */
function expandRow(r) {
  return splitRange(r.refRange).map(p => ({ ...r, ...p }));
}

// ─── template file → test mapping ──────────────────────────────
// Only unambiguous master templates are mapped; patient-named files
// (e.g. "BIO  KEDAR  RFT.docx") are variants of the same masters.
const FILE_TO_TEST = [
  { file: 'CBC.docx', match: /complete blood count/i },
  { file: 'TFT.docx', match: /thyroid/i },
  { file: 'BIO.docx', match: /kidney function|rft|renal/i },
  { file: 'BIO lipid profile.docx', match: /lipid/i },
  { file: '24HRS URINE Protein.docx', match: /urine routine/i },
  { file: 'STOOL.docx', match: /stool/i },
  { file: 'DENGUE.docx', match: /dengue/i },
  { file: 'HBA1C.docx', match: /hba1c/i },
  { file: 'APTT.docx', match: /aptt|pt\b|prothrombin/i },
  { file: 'PT.docx', match: /aptt|pt\b|prothrombin/i },
  // NOTE: 'CRP & RA QUANTATIVE.docx' intentionally unmapped — no CRP/RF test in the
  // catalog yet; mapping it to serology would misfile Rheumatoid Factor under HBsAg.
];

// ─── API helpers (cookie + CSRF login) ─────────────────────────
let cookie = '';
let csrf = '';
async function req(method, urlPath, body) {
  const res = await fetch(`${API}${urlPath}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      ...(csrf && method !== 'GET' ? { 'X-CSRF-Token': csrf } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const sc = res.headers.getSetCookie?.() || [];
  if (sc.length) cookie = sc.map(c => c.split(';')[0]).join('; ');
  const data = await res.json().catch(() => ({}));
  if (data.csrfToken) csrf = data.csrfToken;
  if (!res.ok) throw new Error(`${method} ${urlPath} → ${res.status}: ${JSON.stringify(data).slice(0, 200)}`);
  return data;
}

// ═══ main ══════════════════════════════════════════════════════
await req('POST', '/auth/login', { username: 'admin', password: 'Admin@123' });
const tests = await req('GET', '/tests/active');
const units = await req('GET', '/test-units');
const unitByName = new Map(units.map(u => [u.name.toLowerCase(), u]));

let created = 0, skipped = 0, failed = 0;
const summary = [];

for (const { file, match } of FILE_TO_TEST) {
  if (ONLY.length && !ONLY.some(o => file.toLowerCase().includes(o.toLowerCase()))) continue;
  const full = path.join(TPL_DIR, file);
  if (!fs.existsSync(full)) { console.log(`⚠ missing file: ${file}`); continue; }

  const test = tests.find(t => match.test(t.name));
  if (!test) { console.log(`⚠ no matching test for ${file}`); continue; }

  const existing = new Set((test.parameters || []).map(p => p.name.toLowerCase()));
  const rows = parseRows(readDocxParagraphs(full)).flatMap(expandRow);
  const fresh = rows.filter(r => r.name && !existing.has(r.name.toLowerCase()));

  console.log(`\n═══ ${file} → ${test.name} (${test.code}) — ${rows.length} rows, ${fresh.length} new ═══`);
  let order = (test.parameters || []).length;
  for (const r of rows) {
    const unitName = r.unit ? UNIT_ALIASES[r.unit.toLowerCase().replace(/\s+/g, '')] : undefined;
    const unit = unitName ? unitByName.get(unitName.toLowerCase()) : undefined;
    const tag = r.gender !== 'General' ? ` <${r.gender}${r.ageMinMonths != null ? ` ${r.ageMinMonths}-${r.ageMaxMonths ?? '∞'} mo` : ''}>` : '';
    console.log(`  ${(r.heading ? `[${r.heading}] ` : '')}${r.name.padEnd(38)} ${((unitName || '-')).padEnd(12)} ref: ${r.refRange || '-'}${tag}`);
    if (!APPLY || !fresh.includes(r)) continue;
    try {
      await req('POST', `/tests/${test.id}/parameters`, {
        name: r.name.slice(0, 200),
        inputType: 'numeric',
        unitId: unit?.id,
        referenceRange: r.refRange?.slice(0, 200),
        gender: r.gender,
        ageMinMonths: r.ageMinMonths,
        ageMaxMonths: r.ageMaxMonths,
        sortOrder: ++order,
      });
      created++;
    } catch (e) {
      failed++;
      console.log('    ✗', e.message);
    }
  }
  summary.push(`${file}: ${fresh.length} to create`);
}

console.log(`\n${APPLY ? 'APPLIED' : 'DRY RUN'} — created: ${created}, failed: ${failed}`);
if (!APPLY) console.log('re-run with --apply to create the parameters');
