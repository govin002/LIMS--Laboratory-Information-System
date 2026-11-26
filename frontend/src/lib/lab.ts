import type { TestParameter } from '../types';

// ─── Flag Helpers ────────────────────────────────────────────────

export type FlagLevel = 'normal' | 'high' | 'low' | 'critical_high' | 'critical_low' | 'unknown';

export function getFlagLevel(value: string, range: string | null): FlagLevel {
  if (!value || !range) return 'unknown';
  const num = parseFloat(value);
  if (isNaN(num)) return 'unknown';
  const m = range.match(/^([\d.]+)\s*-\s*([\d.]+)$/);
  if (m) {
    const lo = parseFloat(m[1]), hi = parseFloat(m[2]), sp = hi - lo;
    if (num < lo) return num <= lo - sp * 0.5 ? 'critical_low' : 'low';
    if (num > hi) return num >= hi + sp * 0.5 ? 'critical_high' : 'high';
    return 'normal';
  }
  return 'unknown';
}

export const FLAG_STYLES: Record<string, { label: string; light: { color: string; bg: string; border: string }; dark: { color: string; bg: string; border: string } }> = {
  high:         { label: 'HIGH',         light: { color: '#991B1B', bg: '#FEF2F2', border: '#FECACA' }, dark: { color: '#FCA5A5', bg: 'rgba(239,68,68,0.12)', border: '#FCA5A5' } },
  low:          { label: 'LOW',          light: { color: '#991B1B', bg: '#FEF2F2', border: '#FECACA' }, dark: { color: '#FCA5A5', bg: 'rgba(239,68,68,0.12)', border: '#FCA5A5' } },
  critical_high:{ label: 'CRITICAL ↑',   light: { color: '#7F1D1D', bg: '#FEE2E2', border: '#FCA5A5' }, dark: { color: '#FEE2E2', bg: 'rgba(239,68,68,0.25)', border: '#FCA5A5' } },
  critical_low: { label: 'CRITICAL ↓',   light: { color: '#7F1D1D', bg: '#FEE2E2', border: '#FCA5A5' }, dark: { color: '#FEE2E2', bg: 'rgba(239,68,68,0.25)', border: '#FCA5A5' } },
  normal:       { label: 'NORMAL',       light: { color: '#065F46', bg: '#ECFDF5', border: '#A7F3D0' }, dark: { color: '#86EFAC', bg: 'rgba(16,185,129,0.12)', border: '#86EFAC' } },
};

export function getFlagStyle(level: string, isDark: boolean): { label: string; color: string; bg: string; border: string } | null {
  const cfg = FLAG_STYLES[level];
  if (!cfg) return null;
  return { label: cfg.label, ...(isDark ? cfg.dark : cfg.light) };
}

export interface FlagDisplay {
  label: string;
  color: string;
  bg: string;
  icon: string;
}

export function getFlagDisplay(level: FlagLevel): FlagDisplay {
  switch (level) {
    case 'critical_high': return { label: 'CRITICAL HIGH', color: '#7F1D1D', bg: '#FEE2E2', icon: '🚨' };
    case 'critical_low': return { label: 'CRITICAL LOW', color: '#7F1D1D', bg: '#FEE2E2', icon: '🚨' };
    case 'high': return { label: 'HIGH', color: '#991B1B', bg: '#FEF2F2', icon: '↑' };
    case 'low': return { label: 'LOW', color: '#991B1B', bg: '#FEF2F2', icon: '↓' };
    case 'normal': return { label: 'NORMAL', color: '#065F46', bg: '#ECFDF5', icon: '✓' };
    default: return { label: '', color: '#94A3B8', bg: 'transparent', icon: '' };
  }
}

// ─── Parameter Helpers ───────────────────────────────────────────

/** Sex/age context used to pick the applicable parameter row. */
export interface DemographicContext {
  /** Patient sex: 'Male' | 'Female' (case-insensitive; first letter is used) */
  sex: string;
  /** Patient age as a number + unit ('DAYS'|'WEEKS'|'MONTHS'|'YRS'|'YEARS', case-insensitive) */
  age: number;
  ageUnit: string;
}

const AGE_UNIT_TO_MONTHS: Record<string, number> = {
  d: 0, day: 0, days: 0,
  w: 1 / 4, wk: 1 / 4, week: 1 / 4, weeks: 1 / 4,
  m: 1, mo: 1, month: 1, months: 1,
  y: 12, yr: 12, yrs: 12, year: 12, years: 12,
};

/** Convert an age + unit to months (days are sub-month precision → 0). */
export function ageToMonths(age: number, ageUnit: string): number {
  const per = AGE_UNIT_TO_MONTHS[String(ageUnit || '').trim().toLowerCase()] ?? 12;
  return age * per;
}

/** Normalise legacy/DB gender values into the four canonical buckets. */
function canonicalGender(g: string): 'General' | 'Male' | 'Female' | 'Children' {
  const t = (g || '').trim().toLowerCase();
  if (t === 'male' || t === 'm') return 'Male';
  if (t === 'female' || t === 'f') return 'Female';
  if (t === 'children' || t === 'child' || t === 'p' || t === 'pediatric') return 'Children';
  return 'General'; // 'General', 'Both', '' and anything else
}

/**
 * Pick the parameter row applicable to a patient's sex and age.
 *
 * Rows are tagged: gender = General (default) / Male / Female / Children, plus
 * optional ageMinMonths/ageMaxMonths bounds. Selection priority within a group
 * of sibling rows (same parameter name):
 *   1. row matching the patient's sex (or their Children age band) with age in range
 *   2. row matching sex / Children without age bounds
 *   3. General row (fallback — always defined so every patient has a row)
 * Headings pass through untouched; null/undefined context returns all rows.
 */
export function selectApplicableParameters<T extends { name?: string; isHeading?: boolean; gender?: string; ageMinMonths?: number | null; ageMaxMonths?: number | null }>(
  parameters: T[],
  ctx: DemographicContext | null | undefined,
): T[] {
  if (!ctx) return parameters;
  const sex = canonicalGender(ctx.sex);
  const patientSex = sex === 'Male' || sex === 'Female' ? sex : null;
  const ageMonths = ageToMonths(ctx.age, ctx.ageUnit);

  // Group sibling rows of the SAME parameter (same name, consecutive) so each
  // variant group (e.g. Hemoglobin M/F) resolves independently.
  const out: T[] = [];
  let group: T[] = [];
  const flush = () => {
    if (!group.length) return;
    out.push(pickApplicable(group, patientSex, ageMonths));
    group = [];
  };
  for (const p of parameters) {
    if (p.isHeading) { flush(); out.push(p); continue; }
    if (group.length && p.name !== group[0].name) flush();
    group.push(p);
  }
  flush();
  return out;
}

function pickApplicable<T extends { gender?: string; ageMinMonths?: number | null; ageMaxMonths?: number | null }>(
  group: T[],
  patientSex: 'Male' | 'Female' | null,
  ageMonths: number,
): T {
  const tag = (r: T) => canonicalGender(r.gender || 'General');
  const ageOk = (r: T) => {
    const min = r.ageMinMonths, max = r.ageMaxMonths;
    if (min == null && max == null) return true;
    if (min != null && ageMonths < min) return false;
    if (max != null && ageMonths > max) return false;
    return true;
  };

  const sameSex = patientSex ? group.filter(r => tag(r) === patientSex && ageOk(r)) : [];
  const childBand = group.filter(r => tag(r) === 'Children' && ageOk(r));
  const general = group.filter(r => tag(r) === 'General' && ageOk(r));

  return sameSex[0] || childBand[0] || general[0] || group[0];
}

export function parseOptions(opts: string | null): string[] {
  if (!opts) return [];
  try { const p = JSON.parse(opts); if (Array.isArray(p)) return p; } catch { /* fall through */ }
  return opts.split(',').map(s => s.trim()).filter(Boolean);
}

export function getInputType(p: TestParameter): string {
  if (p.isHeading) return 'heading';
  if (p.inputType === 'number' || p.inputType === 'numeric') return 'number';
  if (p.inputType === 'select' && p.options) return 'select';
  if (p.inputType === 'textarea') return 'textarea';
  return 'text';
}

// ─── Status Config ───────────────────────────────────────────────

export interface StatusCfg {
  label: string;
  color: string;
  bg: string;
  dot: string;
}

export const STATUS_CONFIG: Record<string, StatusCfg> = {
  pending: { label: 'Pending', color: '#92400E', bg: '#FFFBEB', dot: '#F59E0B' },
  collected: { label: 'Dept. Received', color: '#1E40AF', bg: '#EFF6FF', dot: '#3B82F6' },
  result_entered: { label: 'Findings Entered', color: '#166534', bg: '#F0FDF4', dot: '#22C55E' },
  completed: { label: 'Findings Entered', color: '#166534', bg: '#F0FDF4', dot: '#22C55E' },
  verified: { label: 'Verified', color: '#0F766E', bg: '#F0FDFA', dot: '#14B8A6' },
  authorized: { label: 'Authorized', color: '#6D28D9', bg: '#F5F3FF', dot: '#8B5CF6' },
  dispatched: { label: 'Dispatched', color: '#2563EB', bg: '#EFF6FF', dot: '#3B82F6' },
  cancelled: { label: 'Cancelled', color: '#7C3AED', bg: '#F5F3FF', dot: '#8B5CF6' },
};
