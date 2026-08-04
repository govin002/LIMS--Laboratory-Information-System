/* ═══════════════════════════════════════════════════════════════
   Barcode Configuration
   
   Pure config, types, and helper functions for barcode rendering.
   No React, no side effects — just barcode-specific utilities.
   ═══════════════════════════════════════════════════════════════ */

export interface TextFormatting {
  fontSize: number;       // in pt
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  textDecoration: 'none' | 'underline';
  textAlign: 'left' | 'center' | 'right';
  color: string;          // hex
  fontFamily: string;     // e.g. 'Arial', 'Times New Roman'
}

/* ─── Supported Barcode Formats ──────────────────────────── */

export type BarcodeFormat = 'CODE128' | 'CODE39' | 'EAN13';

export const BARCODE_FORMATS: BarcodeFormat[] = ['CODE128', 'CODE39', 'EAN13'];

export const DEFAULT_BARCODE_FORMAT: BarcodeFormat = 'CODE128';

/* ─── Module Estimation ──────────────────────────────────── */

/**
 * Estimate total modules for a barcode.
 * CODE128: ~11 modules per character + 40 overhead (start/stop/checksum)
 * CODE39: ~16 modules per character + 30 overhead
 */
export function estimateModules(textLength: number, format: BarcodeFormat = 'CODE128'): number {
  const overhead = format === 'CODE39' ? 30 : 40;
  const modulesPerChar = format === 'CODE39' ? 16 : 11;
  return textLength * modulesPerChar + overhead;
}

/* ─── Font Name Builder ──────────────────────────────────── */

/**
 * Build a bwip-js compatible font string from TextFormatting properties.
 * e.g. "monospace", "Arial Bold", "Times New Roman Bold Italic"
 */
export function buildFontName(
  family?: string,
  weight?: string,
  style?: string,
): string {
  let name = family || 'monospace';
  if (style === 'italic' && weight === 'bold') name += ' Bold Italic';
  else if (weight === 'bold') name += ' Bold';
  else if (style === 'italic') name += ' Italic';
  return name;
}

/* ─── Default Barcode Styling ────────────────────────────── */

export const DEFAULT_BARCODE_STYLE: Pick<TextFormatting, 'fontSize' | 'textAlign' | 'color' | 'fontFamily'> = {
  fontSize: 9,
  textAlign: 'center',
  color: '#1E293B',
  fontFamily: 'monospace',
};

/* ─── Label Visibility Threshold ─────────────────────────── */

/** Show human-readable text label when canvas height exceeds this (px) */
export const LABEL_MIN_HEIGHT = 24;

/** Maximum text size as proportion of container height */
export const TEXT_SIZE_RATIO = 0.18;
