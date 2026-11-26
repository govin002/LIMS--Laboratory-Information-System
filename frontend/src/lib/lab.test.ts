import { describe, it, expect } from 'vitest';
import {
  selectApplicableParameters,
  ageToMonths,
  type DemographicContext,
} from './lab';
import type { TestParameter } from '../types';

/** Shorthand builder — gender defaults to General, no age bounds. */
function param(overrides: Partial<TestParameter> & { id: string }): TestParameter {
  return {
    testId: 't1',
    name: 'P',
    unitId: null,
    unit: null,
    defaultValue: null,
    inputType: 'numeric',
    options: null,
    gender: 'General',
    referenceRange: null,
    sortOrder: 0,
    isHeading: false,
    decimalPlaces: null,
    growthOptions: null,
    antibioticIds: null,
    trackGrowth: true,
    organismIds: null,
    ...overrides,
  };
}

const MALE: DemographicContext = { sex: 'Male', age: 30, ageUnit: 'YRS' };
const FEMALE: DemographicContext = { sex: 'Female', age: 30, ageUnit: 'YRS' };
const CHILD_10Y: DemographicContext = { sex: 'Male', age: 10, ageUnit: 'YRS' };
const INFANT_5M: DemographicContext = { sex: 'Female', age: 5, ageUnit: 'MONTHS' };
const NEWBORN_10D: DemographicContext = { sex: 'Male', age: 10, ageUnit: 'DAYS' };

describe('ageToMonths', () => {
  it('converts years, months, weeks, days', () => {
    expect(ageToMonths(30, 'YRS')).toBe(360);
    expect(ageToMonths(5, 'MONTHS')).toBe(5);
    expect(ageToMonths(4, 'WEEKS')).toBe(1);
    expect(ageToMonths(10, 'DAYS')).toBe(0);
  });

  it('defaults unknown units to years', () => {
    expect(ageToMonths(2, 'DECades')).toBe(24);
  });
});

describe('selectApplicableParameters', () => {
  it('returns all rows untouched when no context', () => {
    const rows = [param({ id: '1', gender: 'Male', referenceRange: '13-17' }), param({ id: '2', gender: 'Female', referenceRange: '12-15' })];
    expect(selectApplicableParameters(rows, null)).toHaveLength(2);
    expect(selectApplicableParameters(rows, undefined)).toHaveLength(2);
  });

  it('picks the sex-matching row (Hemoglobin M/F)', () => {
    const rows = [
      param({ id: 'm', name: 'Hemoglobin', gender: 'Male', referenceRange: '13-17' }),
      param({ id: 'f', name: 'Hemoglobin', gender: 'Female', referenceRange: '12-15' }),
    ];
    expect(selectApplicableParameters(rows, MALE)[0].id).toBe('m');
    expect(selectApplicableParameters(rows, FEMALE)[0].id).toBe('f');
  });

  it('falls back to a General row when no sex row exists (WBC)', () => {
    const rows = [
      param({ id: 'm', name: 'Hemoglobin', gender: 'Male', referenceRange: '13-17' }),
      param({ id: 'f', name: 'Hemoglobin', gender: 'Female', referenceRange: '12-15' }),
      param({ id: 'w', name: 'WBC', gender: 'General', referenceRange: '4000-11000' }),
    ];
    const out = selectApplicableParameters(rows, MALE);
    expect(out.map(r => r.id)).toEqual(['m', 'w']);
  });

  it('picks Children band by age bounds; adults fall back to General (TSH)', () => {
    const rows = [
      param({ id: 'g', name: 'TSH', gender: 'General', referenceRange: '0.4-4.0' }),
      param({ id: 'c', name: 'TSH', gender: 'Children', referenceRange: '0.87-6.15', ageMinMonths: 1, ageMaxMonths: 23 }),
    ];
    expect(selectApplicableParameters(rows, INFANT_5M)[0].id).toBe('c');
    expect(selectApplicableParameters(rows, MALE)[0].id).toBe('g');
    expect(selectApplicableParameters(rows, CHILD_10Y)[0].id).toBe('g'); // 120mo > 23mo band
  });

  it('newborn hits a Neonate band (0-1mo)', () => {
    const rows = [
      param({ id: 'g', name: 'Bili', gender: 'General' }),
      param({ id: 'n', name: 'Bili', gender: 'Children', ageMinMonths: 0, ageMaxMonths: 1, referenceRange: '2-6' }),
    ];
    expect(selectApplicableParameters(rows, NEWBORN_10D)[0].id).toBe('n');
  });

  it('respects age bounds on sex rows (out-of-range sex row is skipped)', () => {
    const rows = [
      param({ id: 'f-child', name: 'Hb', gender: 'Female', referenceRange: '13-19', ageMinMonths: 0, ageMaxMonths: 11 }),
      param({ id: 'f-adult', name: 'Hb', gender: 'Female', referenceRange: '12-15' }),
    ];
    expect(selectApplicableParameters(rows, INFANT_5M)[0].id).toBe('f-child');
    expect(selectApplicableParameters(rows, FEMALE)[0].id).toBe('f-adult');
  });

  it('keeps headings and resolves groups between them (CBC differential)', () => {
    const rows = [
      param({ id: 'hb-m', name: 'Hemoglobin', gender: 'Male', referenceRange: '13-17' }),
      param({ id: 'hb-f', name: 'Hemoglobin', gender: 'Female', referenceRange: '12-15' }),
      param({ id: 'head', name: 'DIFFERENTIAL COUNT', isHeading: true, inputType: 'heading' }),
      param({ id: 'neut', name: 'Neutrophils', gender: 'General', referenceRange: '40-75' }),
    ];
    const out = selectApplicableParameters(rows, FEMALE);
    expect(out.map(r => r.id)).toEqual(['hb-f', 'head', 'neut']);
  });

  it('never returns an empty group — last-resort is the first sibling', () => {
    const rows = [
      param({ id: 'x', name: 'Rare', gender: 'Male', referenceRange: '1-2', ageMinMonths: 600, ageMaxMonths: 601 }),
    ];
    expect(selectApplicableParameters(rows, FEMALE)).toHaveLength(1);
    expect(selectApplicableParameters(rows, FEMALE)[0].id).toBe('x');
  });
});
