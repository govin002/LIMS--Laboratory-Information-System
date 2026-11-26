// ─────────────────────────────────────────────────────────────────
// Reference-range demographic splitter (shared).
//
// Lab templates and seeded data carry sex/age-specific ranges inside
// one text cell:
//   "M 13-17, F 12-15" · "M:-4.5-5.5, F:-3.5-5.0" · "M-40-54 F-35-45"
//   "1 - 23 Months (0.87 - 6.15)" · "Neonate: …, Child: …, Adult: …"
//
// splitRange() turns such text into one or more rows tagged with
// gender (General / Male / Female / Children) and, for age bands,
// ageMinMonths / ageMaxMonths. Text it cannot classify stays verbatim
// as a General row (the "special range" escape hatch).
// ─────────────────────────────────────────────────────────────────

const AGE_BANDS = [
  { re: /^(neonate|newborn)/i,  min: 0,   max: 1 },
  { re: /^infant/i,             min: 1,   max: 12 },
  { re: /^child/i,              min: 12,  max: 144 },
  { re: /^adult/i,              min: 144, max: null },
];

const MONTHS_PER = { day: 0, days: 0, week: 1 / 4, weeks: 1 / 4, month: 1, months: 1, year: 12, years: 12, yr: 12, yrs: 12 };

/** Split a reference-range cell into { gender, refRange, ageMinMonths, ageMaxMonths } rows.
    Handles three template shapes:
    1. Sex pairs:   "M 13-17, F 12-15" / "M:-4.5-5.5, F:-3.5-5.0"
    2. Age bands:   "1 - 23 Months (0.87 - 6.15)" / "Neonate: …, Child: …, Adult: …"
    3. Plain text:  kept verbatim as a General row ("special range"). */
export function splitRange(text) {
  const t = (text || '').trim();
  if (!t) return [{ gender: 'General', refRange: null, ageMinMonths: null, ageMaxMonths: null }];

  // Shape 2 — age bands with numeric ranges, e.g. "1 - 23 Months  (0.87 - 6.15)" or "Adult (0.55 - 4.78)"
  const bands = [...t.matchAll(/(?:^|[,;\s])((?:\d+\s*[-–]\s*\d+\s*)?(?:days?|weeks?|months?|years?|yrs?)\b|neonate|newborn|infant|child|adult|pediatric)[^()]*?\(([^)]+)\)/gi)];
  if (bands.length) {
    const rows = bands.map(([, label, range]) => {
      const num = label.match(/^(\d+)\s*[-–]\s*(\d+)/);
      let min = null, max = null;
      if (num) {
        const unit = (label.match(/days?|weeks?|months?|years?|yrs?/i) || ['months'])[0].toLowerCase();
        min = Math.round(Number(num[1]) * (MONTHS_PER[unit] ?? 1));
        max = Math.round(Number(num[2]) * (MONTHS_PER[unit] ?? 1));
      } else {
        const band = AGE_BANDS.find(b => b.re.test(label));
        if (band) { min = band.min; max = band.max; }
      }
      return { gender: 'Children', refRange: range.trim(), ageMinMonths: min, ageMaxMonths: max };
    });
    if (rows.length === 1 && rows[0].ageMinMonths === null && /adult/i.test(bands[0][1]))
      return [{ ...rows[0], gender: 'General' }]; // lone "Adult (…)" band = the general adult range
    return rows;
  }

  // Shape 1 — sex pairs. Tag must be a whole letter with a separator ("M:", "F-") or a
  // space before a digit ("M 13-17"); this keeps words like "Nil" from matching as N.
  // Segments are comma- or space-separated: "M: 0.6-1.3, F: 0.5-1.1" · "M-40-54 F-35-45".
  const segs = t.split(/[,;/](?=\s*(?:[MmFfNnPp]\s*[:\-]?)\s*[-+\d])|\s+(?=[MmFfNnPp]\s*[:\-]\s*[-+\d])/).map(s => s.trim()).filter(Boolean);
  const out = [];
  for (const seg of segs) {
    const m = seg.match(/^([MmFfNnPp])\s*(?:[:\-]\s*|\s+(?=[\d(]))(.+)$/);
    if (!m) { out.push(null); continue; }
    const tag = m[1].toUpperCase();
    // "F:-3.5-5.0" — the dash after the separator belongs to it, not to a negative range
    const range = m[2].trim().replace(/^-\s*(?=[\d.])/, '');
    if (tag === 'M') out.push({ gender: 'Male', refRange: range, ageMinMonths: null, ageMaxMonths: null });
    else if (tag === 'F') out.push({ gender: 'Female', refRange: range, ageMinMonths: null, ageMaxMonths: null });
    else {
      const band = AGE_BANDS.find(b => b.re.test(range)) || { min: 0, max: null }; // N=Neonate, P=Pediatric
      out.push({ gender: 'Children', refRange: range, ageMinMonths: band.min, ageMaxMonths: band.max });
    }
  }
  if (out.length && out.every(Boolean)) return out;
  return [{ gender: 'General', refRange: t, ageMinMonths: null, ageMaxMonths: null }]; // keep verbatim
}
