/* ═══════════════════════════════════════════════════════════════
   Invoice layout constants shared between components and pages.
   Kept in a separate module so component files export only
   components (required for React fast refresh).
   ═══════════════════════════════════════════════════════════════ */

/** Preview choices: fixed widths, a full A4 sheet, a half sheet (A4 height ÷ 2), or fit-to-screen scaling. */
export type InvoiceWidthValue = 640 | 700 | 'a4' | 'half' | 'fit';

export const INVOICE_WIDTHS: { value: InvoiceWidthValue; label: string }[] = [
  { value: 'fit', label: 'Fit to screen' },
  { value: 'a4', label: 'A4 sheet' },
  { value: 'half', label: 'Half page' },
  { value: 640, label: '640px' },
  { value: 700, label: '700px' },
];

/** A4 at 96dpi: 210×297mm ≈ 794×1123px. */
export const A4_WIDTH = 794;
export const A4_HEIGHT = 1123;

/** Half sheet: same width as A4, height halved (≈210×148mm, A5 landscape). */
export const HALF_HEIGHT = Math.round(A4_HEIGHT / 2);

/** The letterhead renders full-bleed, so it spans the full invoice width. */
export const letterheadArea = (w: number) => Math.max(0, w);
