import { describe, it, expect } from 'vitest';
import { canTransitionTo } from '../../../shared/workflow';
import {
  normalizeGender,
  isParameterVisibleForSex,
  buildReportObject,
} from './reportHelpers';

describe('normalizeGender', () => {
  it('normalizes male formats', () => {
    expect(normalizeGender('M')).toBe('m');
    expect(normalizeGender('m')).toBe('m');
    expect(normalizeGender('Male')).toBe('m');
    expect(normalizeGender('male')).toBe('m');
  });

  it('normalizes female formats', () => {
    expect(normalizeGender('F')).toBe('f');
    expect(normalizeGender('f')).toBe('f');
    expect(normalizeGender('Female')).toBe('f');
    expect(normalizeGender('female')).toBe('f');
  });

  it('normalizes both / empty / unknown to both', () => {
    expect(normalizeGender('Both')).toBe('both');
    expect(normalizeGender('both')).toBe('both');
    expect(normalizeGender('')).toBe('both');
    expect(normalizeGender(undefined)).toBe('both');
    expect(normalizeGender('N/A')).toBe('both');
    expect(normalizeGender('weird-value')).toBe('both');
  });

  it('normalizes other', () => {
    expect(normalizeGender('Other')).toBe('o');
    expect(normalizeGender('O')).toBe('o');
  });
});

describe('isParameterVisibleForSex', () => {
  it('matches M/F params against Male/Female patients regardless of format', () => {
    expect(isParameterVisibleForSex('M', 'Male')).toBe(true);
    expect(isParameterVisibleForSex('Male', 'm')).toBe(true);
    expect(isParameterVisibleForSex('F', 'female')).toBe(true);
    expect(isParameterVisibleForSex('Female', 'F')).toBe(true);
  });

  it('hides other-sex params', () => {
    expect(isParameterVisibleForSex('M', 'Female')).toBe(false);
    expect(isParameterVisibleForSex('Female', 'Male')).toBe(false);
  });

  it('always shows both/unspecified params', () => {
    expect(isParameterVisibleForSex('Both', 'Male')).toBe(true);
    expect(isParameterVisibleForSex('', 'Female')).toBe(true);
    expect(isParameterVisibleForSex(undefined, 'Male')).toBe(true);
  });
});

describe('canTransitionTo', () => {
  it('allows forward transitions through the workflow', () => {
    expect(canTransitionTo('collected', 'completed')).toBe(true);
    expect(canTransitionTo('pending', 'completed')).toBe(true);
    expect(canTransitionTo('result_entered', 'verified')).toBe(true);
    expect(canTransitionTo('verified', 'authorized')).toBe(true);
    expect(canTransitionTo('authorized', 'dispatched')).toBe(true);
    expect(canTransitionTo('dispatched', 'completed')).toBe(true); // reopen
  });

  it('allows same-status saves for in-place edits', () => {
    expect(canTransitionTo('result_entered', 'completed')).toBe(true); // re-save entered
    expect(canTransitionTo('verified', 'verified')).toBe(true);
    expect(canTransitionTo('authorized', 'authorized')).toBe(true);
  });

  it('blocks backward transitions — an authorized report cannot be re-verified', () => {
    expect(canTransitionTo('authorized', 'verified')).toBe(false);
    expect(canTransitionTo('authorized', 'completed')).toBe(false);
    expect(canTransitionTo('dispatched', 'verified')).toBe(false);
    expect(canTransitionTo('dispatched', 'authorized')).toBe(false);
    expect(canTransitionTo('result_entered', 'authorized')).toBe(false);
  });

  it('treats unknown statuses as non-transitionable', () => {
    expect(canTransitionTo(undefined, 'verified')).toBe(false);
    expect(canTransitionTo('cancelled', 'verified')).toBe(false);
    expect(canTransitionTo('random', 'completed')).toBe(false);
  });
});

describe('buildReportObject gender filtering', () => {
  const bill = {
    billNo: 'B-1',
    patient: {
      patientId: '830001',
      firstName: 'Govinda',
      lastName: 'Shrestha',
      sex: 'Male',
      age: 69,
      ageUnit: 'Y',
    },
  };

  const item = {
    id: 'item-1',
    status: 'completed',
    test: {
      name: 'CBC',
      department: 'Hematology',
      parameters: [
        { id: 'p1', name: 'Hemoglobin (M)', gender: 'M', unit: 'g/dL', referenceRange: '13-17' },
        { id: 'p2', name: 'Hemoglobin (F)', gender: 'Female', unit: 'g/dL', referenceRange: '11-15' },
        { id: 'p3', name: 'WBC Count', gender: 'Both', unit: '/uL', referenceRange: '4000-11000' },
        { id: 'p4', name: 'Platelets', gender: '', unit: '/uL', referenceRange: '150-450' },
      ],
    },
  };

  it('keeps same-sex and both params, drops other-sex params', () => {
    const report = buildReportObject(bill, item, {
      p1: '15.5',
      p2: '12.0',
      p3: '6500',
      p4: '250',
    });
    const results = report.tests[0].results.map((r: { name: string }) => r.name);
    // Male patient: male + both + unspecified show; female-only param is hidden
    expect(results).toEqual(['Hemoglobin (M)', 'WBC Count', 'Platelets']);
  });
});
