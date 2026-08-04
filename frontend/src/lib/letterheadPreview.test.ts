import { describe, it, expect } from 'vitest';
import { estimateHalfPageReportPx, fitsOnHalfPage, HALF_PAGE_PRINTABLE_PX } from './letterheadPreview';
import type { LetterheadReportData } from './letterheadPreview';

function dataWith(nRows: number, tests = 1): LetterheadReportData {
  const results = Array.from({ length: nRows }, (_, i) => ({
    isHeader: false as const,
    name: `param ${i + 1}`,
    result: String(10 + i),
    unit: 'mg/dl',
    normalRange: '0.8-1.1',
    method: '',
  }));
  return {
    orgName: 'TEST LAB',
    patientId: '830001',
    patientName: 'Govinda Prasad Shrestha',
    departments: [
      {
        name: 'BIOCHEMISTRY',
        tests: Array.from({ length: tests }, (_, i) => ({
          name: `Test ${i + 1}`,
          results: results.slice(
            Math.floor((i * nRows) / tests),
            Math.floor(((i + 1) * nRows) / tests),
          ),
        })),
      },
    ],
  };
}

describe('estimateHalfPageReportPx / fitsOnHalfPage', () => {
  // Calibrated against real A5-landscape headless-Chrome prints: with the
  // compact header, one 8-row test fits on a single half page; adding a 9th
  // row pushes the atomic signature footer onto a second page.
  it('treats a single 8-row test as fitting on one half page', () => {
    expect(fitsOnHalfPage(dataWith(8))).toBe(true);
  });

  it('treats a single 9-row test as NOT fitting (signature footer would spill)', () => {
    expect(fitsOnHalfPage(dataWith(9))).toBe(false);
  });

  it('accounts for the extra overhead of multiple tests (2×4 rows > 1×8 rows)', () => {
    expect(fitsOnHalfPage(dataWith(8, 2))).toBe(false);
  });

  it('stays well under the printable height for a tiny report', () => {
    expect(estimateHalfPageReportPx(dataWith(2))).toBeLessThan(HALF_PAGE_PRINTABLE_PX - 25);
  });

  it('ignores parameters with no entered value (same rule as the sheet)', () => {
    const data: LetterheadReportData = {
      ...dataWith(8),
      departments: [
        {
          name: 'BIOCHEMISTRY',
          tests: [
            { name: 'T', results: [{ isHeader: false, name: 'a', result: '1', unit: '', normalRange: '', method: '' }] },
            // this whole test is blank on the sheet → must not count
            { name: 'T2', results: [{ isHeader: false, name: 'b', result: '', unit: '', normalRange: '', method: '' }] },
          ],
        },
      ],
    };
    expect(fitsOnHalfPage(data)).toBe(true);
  });
});
