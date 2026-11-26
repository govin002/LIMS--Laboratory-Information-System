import { inflateSync } from 'zlib';
import { PdfExportService } from './pdf-export.service';
import type { PdfReportData } from './pdf-export.service';

/**
 * PDFKit compresses content streams (FlateDecode) AND writes text as
 * hex-encoded strings inside TJ arrays (e.g. `<50417469656e74> TJ`).
 * Inflate every stream, decode the hex strings, and concatenate them so we
 * can assert on the rendered text.
 */
function pdfText(buf: Buffer): string {
  const s = buf.toString('latin1');
  const out: string[] = [];
  const streamRe = /stream\r?\n([\s\S]*?)endstream/g;
  let m: RegExpExecArray | null;
  while ((m = streamRe.exec(s)) !== null) {
    try {
      // Note: Buffer.from(str) defaults to UTF-8 — the stream bytes are latin1.
      const decoded = inflateSync(
        Buffer.from(m[1].replace(/\r?\n$/, ''), 'latin1'),
      ).toString('latin1');
      const hexRe = /<[0-9a-fA-F\s]+>/g;
      let hm: RegExpExecArray | null;
      while ((hm = hexRe.exec(decoded)) !== null) {
        out.push(
          Buffer.from(hm[0].replace(/[<>\s]/g, ''), 'hex').toString('latin1'),
        );
      }
    } catch {
      /* non-flate or binary stream — skip */
    }
  }
  return out.join('');
}

describe('PdfExportService — letterhead sheet layout', () => {
  let service: PdfExportService;

  beforeEach(() => {
    service = new PdfExportService();
  });

  const sampleData: PdfReportData = {
    patientId: '830001',
    patientName: 'Govinda Prasad Shrestha',
    ageGender: '69 Y/M',
    labNo: '',
    collectedDate: 'f55555',
    contactNo: '1111111',
    reportingDate: '31 Jul 2026',
    verifiedDate: '31 Jul 2026',
    printedBy: 'Janga sharki',
    printedAt: '2026-07-31 23:07:11',
    letterheadEnabled: false,
    tests: [
      {
        name: 'Renal Function TEST (RFT)',
        department: 'Biochemistry',
        results: [
          {
            isHeader: false,
            name: 'Urea',
            result: '0.6',
            unit: 'mg/dl',
            normalRange: '0.8-1.1',
            method: '',
          },
          {
            isHeader: false,
            name: 'calcium',
            result: '0.2',
            unit: 'mg/dl',
            normalRange: '0.8-1.1',
            method: '',
          },
          {
            isHeader: false,
            name: 'Potassium',
            result: '',
            unit: 'mmol/L',
            normalRange: '3.5-5.0',
            method: '',
          },
        ],
      },
    ],
    signatures: [
      {
        id: '1',
        label: 'Mr. Janga Sharki',
        role: 'MLT',
        regNo: 'B-13715',
        active: true,
        designation: 'MLT',
        roleLabel: 'LAB TECHNICIAN',
      },
    ],
  };

  it('generates a valid, non-empty PDF for the letterhead sheet', async () => {
    const buffer = await service.generateReport(sampleData);
    expect(buffer.length).toBeGreaterThan(1000);
    // PDF magic header
    expect(buffer.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('renders the letterhead table headers and patient grid labels', async () => {
    const buffer = await service.generateReport(sampleData);
    const text = pdfText(buffer);
    expect(text).toContain('Bio-Reference Range');
    expect(text).toContain('Patient ID');
    expect(text).toContain('Lab Number');
    expect(text).toContain('BIOCHEMISTRY');
  });

  it('handles empty results and no signatures gracefully', async () => {
    const buffer = await service.generateReport({
      patientName: 'Test Patient',
      letterheadEnabled: false,
      tests: [{ name: 'Empty Test', results: [] }],
      signatures: [],
    });
    expect(buffer.length).toBeGreaterThan(500);
    expect(buffer.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('includes the printed-by footer and NHPC signature block', async () => {
    const buffer = await service.generateReport(sampleData);
    const text = pdfText(buffer);
    expect(text).toContain('Printed Date :');
    expect(text).toContain('Printed By :');
    expect(text).toContain('NHPC No. B-13715');
    expect(text).toContain('clinical guidance');
  });

  it('hides parameters that have no entered result value', async () => {
    const buffer = await service.generateReport(sampleData);
    const text = pdfText(buffer);
    // 'Potassium' has result '' in sampleData — it must be ignored on the sheet
    expect(text).toContain('Urea');
    expect(text).not.toContain('Potassium');
  });

  it('hides the Unit / Ref Range / Method columns when the toggles are off', async () => {
    const buffer = await service.generateReport({
      ...sampleData,
      showUnit: false,
      showRefRange: false,
      showMethod: false,
    });
    const text = pdfText(buffer);
    expect(text).toContain('Test');
    expect(text).toContain('Result');
    expect(text).not.toContain('Unit');
    expect(text).not.toContain('Bio-Reference Range');
    expect(text).not.toContain('Method');
    // Data rows still render (values + units are simply omitted)
    expect(text).toContain('Urea');
  });

  it('adds a serial number column when showSerialNum is on', async () => {
    const buffer = await service.generateReport({
      ...sampleData,
      showSerialNum: true,
    });
    const text = pdfText(buffer);
    expect(text).toContain('#');
    expect(text).toContain('2'); // second parameter row serial
  });

  it('assigns the remaining width to the Test column regardless of the serial toggle', () => {
    const svc = service as unknown as {
      buildResultColumns: (
        w: number,
        o: {
          showSerialNum: boolean;
          showUnit: boolean;
          showRefRange: boolean;
          showMethod: boolean;
        },
      ) => Array<{ label: string; w: number }>;
    };
    // Default: no serial column → Test must be the first column and absorb the rest
    const def = svc.buildResultColumns(500, {
      showSerialNum: false,
      showUnit: true,
      showRefRange: true,
      showMethod: true,
    });
    expect(def[0].label).toBe('Test');
    expect(def[0].w).toBe(500 - (62 + 52 + 92 + 72));
    expect(def[1].label).toBe('Result');
    expect(def[1].w).toBe(62);
    // With the serial column → Test is second and still absorbs the rest
    const ser = svc.buildResultColumns(500, {
      showSerialNum: true,
      showUnit: true,
      showRefRange: true,
      showMethod: true,
    });
    expect(ser[0].label).toBe('#');
    expect(ser[1].label).toBe('Test');
    expect(ser[1].w).toBe(500 - (20 + 62 + 52 + 92 + 72));
    expect(ser[2].w).toBe(62);
  });

  it('hides the inline (H)/(L) flag suffix when showFlags is off', async () => {
    const buffer = await service.generateReport({
      ...sampleData,
      showFlags: false,
    });
    const text = pdfText(buffer);
    expect(text).toContain('0.6');
    expect(text).not.toContain('(L)');
  });
});
