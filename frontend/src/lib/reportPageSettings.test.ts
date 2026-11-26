import { describe, it, expect, beforeEach } from 'vitest';
import {
  getReportPageSettings,
  buildPrintPageRule,
  getDefaultPrintSettings,
  loadPrintSettings,
  PRINT_SETTINGS_KEY,
} from './reportDataMapper';

describe('getReportPageSettings', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns the built-in defaults when nothing is configured', () => {
    const s = getReportPageSettings();
    expect(s).toEqual({
      marginYMm: 10,
      marginLeftMm: 12,
      marginRightMm: 12,
      halfMarginYMm: 8,
      halfMarginLeftMm: 10,
      halfMarginRightMm: 10,
      noHeaderGapPx: 110,
      noHeaderGapHalfPx: 40,
      signatureGapPx: 60,
    });
  });

  it('fills only the missing fields when settings are partially configured', () => {
    localStorage.setItem(
      PRINT_SETTINGS_KEY,
      JSON.stringify({ _version: 2, reportPage: { marginYMm: 0, noHeaderGapPx: 200 } }),
    );
    const s = getReportPageSettings();
    // Explicitly set values win — including a deliberate 0
    expect(s.marginYMm).toBe(0);
    expect(s.noHeaderGapPx).toBe(200);
    // Everything else falls back to defaults
    expect(s.marginLeftMm).toBe(12);
    expect(s.marginRightMm).toBe(12);
    expect(s.halfMarginYMm).toBe(8);
    expect(s.noHeaderGapHalfPx).toBe(40);
    expect(s.signatureGapPx).toBe(60);
  });

  it('treats an unset reportPage block as "all defaults"', () => {
    localStorage.setItem(PRINT_SETTINGS_KEY, JSON.stringify({ _version: 2 }));
    expect(getReportPageSettings()).toEqual(getDefaultPrintSettings().reportPage);
  });
});

describe('buildPrintPageRule', () => {
  const s = getReportPageSettings();

  it('emits A4 with independently configured left/right margins (top right bottom left)', () => {
    const rule = buildPrintPageRule('full', { ...s, marginYMm: 5, marginLeftMm: 20, marginRightMm: 3 });
    expect(rule).toBe('@page { size: A4; margin: 5mm 3mm 5mm 20mm; }');
  });

  it('emits A5 landscape for half page with its own margins', () => {
    const rule = buildPrintPageRule('half', { ...s, halfMarginYMm: 6, halfMarginLeftMm: 15, halfMarginRightMm: 2 });
    expect(rule).toBe('@page { size: A5 landscape; margin: 6mm 2mm 6mm 15mm; }');
  });

  it('uses the defaults verbatim when nothing is overridden', () => {
    expect(buildPrintPageRule('full', s)).toBe('@page { size: A4; margin: 10mm 12mm 10mm 12mm; }');
    expect(buildPrintPageRule('half', s)).toBe('@page { size: A5 landscape; margin: 8mm 10mm 8mm 10mm; }');
  });
});

describe('repeatSignatures setting', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('defaults to true (repeat on every page) when not configured', () => {
    expect(loadPrintSettings().repeatSignatures).toBe(true);
  });

  it('persists an explicit false (last page only)', () => {
    localStorage.setItem(PRINT_SETTINGS_KEY, JSON.stringify({ _version: 2, repeatSignatures: false }));
    expect(loadPrintSettings().repeatSignatures).toBe(false);
  });
});
