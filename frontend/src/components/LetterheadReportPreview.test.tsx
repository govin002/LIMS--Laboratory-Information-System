import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import LetterheadReportPreview from './LetterheadReportPreview';
import type { LetterheadReportData } from '../lib/letterheadPreview';

const sampleData: LetterheadReportData = {
  orgName: 'GOVINDA PATHOLOGY',
  patientId: '830001',
  labNo: '',
  patientName: 'Govinda Prasad Shrestha',
  collectedDate: 'f55555',
  ageSex: '69 Y/M',
  contactNo: '1111111',
  reportingDate: '31 Jul 2026',
  printedBy: 'Janga sharki',
  printedAt: '2026-07-31 23:07:11',
  departments: [
    {
      name: 'BIOCHEMISTRY',
      tests: [
        {
          name: 'Renal Function TEST (RFT)',
          results: [
            { isHeader: false, name: 'Urea', result: '0.6', unit: 'mg/dl', normalRange: '0.8-1.1', method: '' },
            { isHeader: false, name: 'calcium', result: '0.2', unit: 'mg/dl', normalRange: '0.8-1.1', method: '' },
          ],
        },
      ],
    },
  ],
  signatures: [
    { name: 'Mr. Janga Sharki', designation: 'MLT', regNo: 'B-13715' },
    { name: 'Mr. Harikant Bhandari', designation: 'MLT', regNo: 'B-13716' },
  ],
};

describe('LetterheadReportPreview', () => {
  it('renders the 4-column patient info grid labels and values', () => {
    render(<LetterheadReportPreview data={sampleData} />);
    for (const label of ['Patient ID', 'Lab Number', 'Patient Name', 'Collected Date', 'Age/Sex', 'Verified Date', 'Contact No', 'Reporting Date']) {
      expect(screen.getByText(new RegExp(label))).toBeTruthy();
    }
    expect(screen.getByText('830001')).toBeTruthy();
    expect(screen.getByText('Govinda Prasad Shrestha')).toBeTruthy();
    expect(screen.getByText('1111111')).toBeTruthy();
  });

  it('renders the department heading and test group row', () => {
    render(<LetterheadReportPreview data={sampleData} />);
    expect(screen.getByText('BIOCHEMISTRY')).toBeTruthy();
    expect(screen.getByText('Renal Function TEST (RFT)')).toBeTruthy();
  });

  it('renders result rows with inline (L) flag for low values', () => {
    render(<LetterheadReportPreview data={sampleData} />);
    expect(screen.getByText('Urea')).toBeTruthy();
    expect(screen.getByText('0.6 (L)')).toBeTruthy();
    expect(screen.getByText('0.2 (L)')).toBeTruthy();
    expect(screen.getByText('Bio-Reference Range')).toBeTruthy();
  });

  it('renders signature blocks with NHPC numbers', () => {
    render(<LetterheadReportPreview data={sampleData} />);
    expect(screen.getByText('Mr. Janga Sharki')).toBeTruthy();
    expect(screen.getByText('NHPC No. B-13715')).toBeTruthy();
    expect(screen.getByText('NHPC No. B-13716')).toBeTruthy();
  });

  it('renders the Printed Date / Printed By footer', () => {
    render(<LetterheadReportPreview data={sampleData} />);
    expect(screen.getByText(/Printed Date : 2026-07-31 23:07:11/)).toBeTruthy();
    expect(screen.getByText(/Printed By : Janga sharki/)).toBeTruthy();
  });

  it('hides parameters that have no entered result value', () => {
    const data: LetterheadReportData = {
      ...sampleData,
      departments: [
        {
          name: 'BIOCHEMISTRY',
          tests: [
            {
              name: 'Renal Function TEST (RFT)',
              results: [
                { isHeader: false, name: 'Urea', result: '0.6', unit: 'mg/dl', normalRange: '0.8-1.1', method: '' },
                { isHeader: false, name: 'Potassium', result: '', unit: 'mmol/L', normalRange: '3.5-5.0', method: '' },
              ],
            },
          ],
        },
      ],
    };
    render(<LetterheadReportPreview data={data} />);
    expect(screen.getByText('Urea')).toBeTruthy();
    // Un-entered parameter is ignored on the sheet
    expect(screen.queryByText('Potassium')).toBeNull();
  });

  it('skips departments where no parameter has an entered value', () => {
    const data: LetterheadReportData = {
      ...sampleData,
      departments: [
        {
          name: 'BIOCHEMISTRY',
          tests: [
            {
              name: 'Renal Function TEST (RFT)',
              results: [
                { isHeader: false, name: 'Urea', result: '0.6', unit: 'mg/dl', normalRange: '0.8-1.1', method: '' },
              ],
            },
          ],
        },
        {
          name: 'SEROLOGY',
          tests: [
            {
              name: 'Widal Test',
              results: [
                { isHeader: false, name: 'S. Typhi O', result: '', unit: '', normalRange: '', method: '' },
              ],
            },
          ],
        },
      ],
    };
    render(<LetterheadReportPreview data={data} />);
    expect(screen.getByText('BIOCHEMISTRY')).toBeTruthy();
    // Department with only un-entered parameters is omitted entirely
    expect(screen.queryByText('SEROLOGY')).toBeNull();
    expect(screen.queryByText('Widal Test')).toBeNull();
  });

  it('shows an empty-state message when no results exist', () => {
    render(<LetterheadReportPreview data={{ ...sampleData, departments: [] }} />);
    expect(screen.getByText(/No results entered yet/)).toBeTruthy();
  });

  it('hides the Unit / Ref Range / Method columns when the toggles are off', () => {
    render(
      <LetterheadReportPreview
        data={sampleData}
        showUnit={false}
        showRefRange={false}
        showMethod={false}
      />
    );
    expect(screen.queryByText('Unit')).toBeNull();
    expect(screen.queryByText('Bio-Reference Range')).toBeNull();
    expect(screen.queryByText('Method')).toBeNull();
    // Test/Result columns and the flag suffix are still rendered
    expect(screen.getByText('Urea')).toBeTruthy();
    expect(screen.getByText('0.6 (L)')).toBeTruthy();
  });

  it('hides the inline (L)/(H) flag suffix when showFlags is off', () => {
    render(<LetterheadReportPreview data={sampleData} showFlags={false} />);
    expect(screen.getByText('0.6')).toBeTruthy();
    expect(screen.queryByText('0.6 (L)')).toBeNull();
  });

  it('adds a serial number column with per-test row numbers when showSerialNum is on', () => {
    render(<LetterheadReportPreview data={sampleData} showSerialNum />);
    expect(screen.getByText('#')).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('shows the letterhead header by default and hides it with showLetterhead=false', () => {
    const { rerender } = render(<LetterheadReportPreview data={sampleData} />);
    // Text-letterhead fallback renders the org name; patient grid is always shown
    expect(screen.getByText(/Patient ID/)).toBeTruthy();
    expect(screen.getByText('GOVINDA PATHOLOGY')).toBeTruthy();

    rerender(<LetterheadReportPreview data={sampleData} showLetterhead={false} />);
    // Org header block is gone, but the patient grid still renders
    expect(screen.queryByText('GOVINDA PATHOLOGY')).toBeNull();
    expect(screen.getByText(/Patient ID/)).toBeTruthy();
  });

  it('reserves a blank gap where the pre-printed header sits when showLetterhead=false', () => {
    const { container, rerender } = render(
      <LetterheadReportPreview data={sampleData} showLetterhead={false} noHeaderGapPx={110} />,
    );
    // The spacer lives inside the repeating <thead> cell, before the patient grid
    const thead = container.querySelector('thead');
    const spacer = thead?.querySelector('div[aria-hidden="true"]');
    expect(spacer).toBeTruthy();
    expect((spacer as HTMLElement | null)?.style.height).toBe('110px');
    // The gap disappears when the header is shown again
    rerender(<LetterheadReportPreview data={sampleData} showLetterhead noHeaderGapPx={110} />);
    expect(container.querySelector('thead div[aria-hidden="true"]')).toBeNull();
  });

  it('renders no gap spacer when showLetterhead is false but gap is 0', () => {
    const { container } = render(
      <LetterheadReportPreview data={sampleData} showLetterhead={false} noHeaderGapPx={0} />,
    );
    expect(container.querySelector('thead div[aria-hidden="true"]')).toBeNull();
  });
});
