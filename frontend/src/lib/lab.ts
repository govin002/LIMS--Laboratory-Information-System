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
