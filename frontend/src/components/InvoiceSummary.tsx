/* ═══════════════════════════════════════════════════════════════
   InvoiceSummary — static, template-free invoice view.
   Replaces the removed visual template-based InvoicePreview.
   Renders a simple bill/invoice with org header, patient info,
   items table, and totals from the Bill object + site settings.
   ═══════════════════════════════════════════════════════════════ */

import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Divider from '@mui/material/Divider';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { getPatientName, formatDate } from '../lib/utils';
import { amountToWords } from '../lib/amountToWords';
import type { Bill } from '../types';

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

interface InvoiceSummaryProps {
  bill: Bill;
  config?: Record<string, string> | null;
  maxWidth?: number;
  /** Title under the letterhead — e.g. 'Copy of Original (Preview)' or 'Copy of Original (Copy 2)'. */
  copyLabel?: string;
}

/**
 * Small toolbar to switch the invoice preview width so the letterhead/logo
 * can be compared across 640px, 700px and a full A4 sheet before choosing one.
 */
export function InvoiceWidthPicker({ value, onChange }: { value: InvoiceWidthValue; onChange: (w: InvoiceWidthValue) => void }) {
  const effectiveWidth = value === 'a4' || value === 'half' || value === 'fit' ? A4_WIDTH : value;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', justifyContent: 'center' }}>
      <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.6875rem' }}>
        Preview width:
      </Typography>
      <ToggleButtonGroup
        size="small"
        exclusive
        value={value}
        aria-label="Invoice preview width"
        onChange={(_, v) => { if (v !== null) onChange(v as InvoiceWidthValue); }}
        sx={{
          '& .MuiToggleButton-root': { textTransform: 'none', fontSize: '0.6875rem', fontWeight: 600, px: 1.5, py: 0.5 },
        }}
      >
        {INVOICE_WIDTHS.map(({ value: v, label }) => (
          <ToggleButton key={String(v)} value={v}>{label}</ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.625rem' }}>
        {value === 'fit'
          ? 'A4 sheet scaled to fit the preview area · no scrolling'
          : value === 'a4'
            ? 'A4 sheet · 210×297mm · full-bleed letterhead'
            : value === 'half'
              ? 'Half sheet · 210×148mm · same width, half height'
              : `Letterhead area: ${letterheadArea(effectiveWidth)}px wide`}
      </Typography>
    </Box>
  );
}

/**
 * Renders the invoice at the chosen width. 'fit' scales the full A4 sheet
 * (794×1123px portrait) down so it fits entirely inside the preview area
 * with no scrolling; 'a4' shows it at true print size; 'half' shows the same
 * width but half the height (≈210×148mm, A5 landscape).
 */
export function InvoicePreview({ bill, config, width, fitBox, copyLabel }: { bill: Bill; config?: Record<string, string> | null; width: InvoiceWidthValue; fitBox?: { width: number; height: number } | null; copyLabel?: string }) {
  if (width === 'fit') {
    const scale = fitBox
      ? Math.max(0.1, Math.min(1, (fitBox.width - 16) / A4_WIDTH, (fitBox.height - 16) / A4_HEIGHT))
      : 1;
    return (
      <Box sx={{ width: A4_WIDTH * scale, height: A4_HEIGHT * scale, flexShrink: 0 }}>
        <Box
          sx={{
            width: A4_WIDTH,
            height: A4_HEIGHT,
            bgcolor: 'background.paper',
            borderRadius: 1.5,
            boxShadow: '0 12px 32px rgba(15,23,42,0.18)',
            overflow: 'hidden',
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          <InvoiceSummary bill={bill} config={config} maxWidth={A4_WIDTH} copyLabel={copyLabel} />
        </Box>
      </Box>
    );
  }
  if (width === 'a4' || width === 'half') {
    return (
      <Box
        sx={{
          width: A4_WIDTH,
          height: width === 'half' ? HALF_HEIGHT : A4_HEIGHT,
          bgcolor: 'background.paper',
          borderRadius: 1.5,
          boxShadow: '0 16px 48px rgba(15,23,42,0.22)',
          flexShrink: 0,
          overflow: 'auto',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* No outer padding: the letterhead header is full-bleed (px 0) so it spans the sheet edge-to-edge. */}
        <InvoiceSummary bill={bill} config={config} maxWidth={A4_WIDTH} copyLabel={copyLabel} />
      </Box>
    );
  }
  return <InvoiceSummary bill={bill} config={config} maxWidth={width} copyLabel={copyLabel} />;
}

/**
 * Hidden-on-screen print area used by the preview dialogs' Print button.
 * Printing always renders the invoice at the selected print size — 'fit' is a
 * screen-only convenience and prints as full A4; 640px/700px keep their width.
 */
export function InvoicePrintArea({ bill, config, width, copyLabel }: { bill: Bill; config?: Record<string, string> | null; width: InvoiceWidthValue; copyLabel?: string }) {
  // 'fit' and 'a4' both print as a full A4 sheet; 'half' keeps A4 width; 640/700 keep their px width.
  const printWidth = width === 'fit' || width === 'a4' || width === 'half' ? A4_WIDTH : width;
  return (
    <Box id="invoice-print-area" sx={{ display: 'none' }}>
      <Box className="invoice-print-sheet print-adjusted" sx={{ width: '100%' }}>
        <InvoiceSummary bill={bill} config={config} maxWidth={printWidth} copyLabel={copyLabel} />
      </Box>
    </Box>
  );
}

/** Plain number format (no currency symbol) — e.g. 400, 800.00, 0.00. */
function fmtNum(n: number, decimals = 2): string {
  const value = Number.isFinite(Number(n)) ? Number(n) : 0;
  return value.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** Short age-unit label used on the bill: YRS/YEAR → Y, MON → M, WKS → W, DAYS → D. */
function shortAgeUnit(unit?: string): string {
  const u = (unit || 'YRS').toUpperCase();
  if (u.startsWith('Y')) return 'Y';
  if (u.startsWith('M')) return 'M';
  if (u.startsWith('W')) return 'W';
  if (u.startsWith('D')) return 'D';
  return u;
}

/** Short sex label: Male → M, Female → F, Others → O. Blank when unknown. */
function shortSex(sex?: string): string {
  const s = (sex || '').trim().toLowerCase();
  if (!s) return '';
  if (s.startsWith('f')) return 'F';
  if (s.startsWith('o')) return 'O';
  return 'M';
}

/** Shared styles for the header label/value rows. */
const labelSx = { fontSize: '0.75rem', color: 'text.secondary', whiteSpace: 'nowrap' as const };
const valueSx = { fontSize: '0.8rem', fontWeight: 600, color: 'text.primary' };

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'baseline', minWidth: 0 }}>
      <Typography variant="body2" sx={labelSx}>{label} :</Typography>
      <Typography variant="body2" sx={{ ...valueSx, minWidth: 0 }}>
        {value}
      </Typography>
    </Box>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.25 }}>
      <Typography variant="body2" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{label}</Typography>
      <Typography variant="body2" sx={{ fontSize: '0.75rem', color: 'text.primary', fontWeight: 600 }}>{value}</Typography>
    </Box>
  );
}

export default function InvoiceSummary({ bill, config, maxWidth = 640, copyLabel = 'Copy of Original' }: InvoiceSummaryProps) {
  const apiBase = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
  const orgName = config?.invoice_org_name || config?.orgName || 'Laboratory';
  const orgAddress = config?.invoice_org_address || config?.orgAddress || '';
  const orgPhone = config?.invoice_org_phone || config?.orgPhone || '';
  const orgEmail = config?.invoice_org_email || config?.orgEmail || '';
  const logoUrl = config?.lab_logo ? `${apiBase}/uploads/branding/${config.lab_logo}` : undefined;
  const letterheadUrl = config?.lab_letterhead ? `${apiBase}/uploads/branding/${config.lab_letterhead}` : undefined;
  const [letterheadFailed, setLetterheadFailed] = useState(false);

  // If a different letterhead is configured (or removed), retry rendering it.
  useEffect(() => { setLetterheadFailed(false); }, [letterheadUrl]);

  const showLetterhead = !!letterheadUrl && !letterheadFailed;
  const patient = bill.patient || {};
  const items = (bill.items || []).filter(i => i.status !== 'cancelled');
  const payments = bill.payments || [];
  const paidAmount = payments.reduce((s, p) => s + (p.amount || 0), 0);
  const lastPayment = payments[payments.length - 1];
  const payType = lastPayment?.paymentMode || 'Cash';
  const printedAt = formatDate(new Date());
  const sexShort = shortSex(patient.sex);
  const ageSex = `${patient.age ?? ''} ${shortAgeUnit(patient.ageUnit)}${sexShort ? `/${sexShort}` : ''}`.trim();

  const thSx = {
    fontSize: '0.6875rem',
    fontWeight: 700,
    color: 'text.secondary',
    border: '1px solid',
    borderColor: 'divider',
    py: 0.55,
    px: 1,
    whiteSpace: 'nowrap' as const,
    textAlign: 'center' as const,
  };

  const tdSx = {
    fontSize: '0.75rem',
    border: '1px solid',
    borderColor: 'divider',
    py: 0.55,
    px: 1,
    color: 'text.primary',
  };

  // No card border when a letterhead is shown — it renders full-bleed straight onto the page.
  return (
    <Box sx={{ width: '100%', maxWidth, bgcolor: 'background.paper', borderRadius: showLetterhead ? 0 : 2, border: showLetterhead ? 'none' : '1px solid', borderColor: 'divider', overflow: 'hidden' }}>
      {/* ── Org Header ── */}
      {/* Letterhead is full-bleed: no horizontal padding so it spans the whole page width; the logo fallback keeps the padded layout. */}
      <Box sx={{ px: showLetterhead ? 0 : 1, py: showLetterhead ? 0 : 2, textAlign: 'center', borderBottom: showLetterhead ? 'none' : '1px solid', borderColor: 'divider', overflow: 'hidden' }}>
        {showLetterhead ? (
          <Box component="img" src={letterheadUrl} alt="letterhead" onError={() => setLetterheadFailed(true)} sx={{ width: '100%', height: 'auto', display: 'block' }} />
        ) : (
          <>
            {logoUrl && <Box component="img" src={logoUrl} alt="logo" sx={{ height: 52, mb: 1, objectFit: 'contain' }} />}
            <Typography sx={{ fontWeight: 800, fontSize: '1.1rem', color: 'text.primary' }}>{orgName || 'Laboratory'}</Typography>
            {orgAddress && <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>{orgAddress}</Typography>}
            {(orgPhone || orgEmail) && (
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                {[orgPhone, orgEmail].filter(Boolean).join(' | ')}
              </Typography>
            )}
          </>
        )}
      </Box>

      <Box sx={{ p: 2.5 }}>
        {/* ── Copy of Original ── */}
        <Typography sx={{ textAlign: 'center', fontWeight: 700, fontSize: '0.85rem', letterSpacing: 0.5, color: 'text.primary', mb: 1.5 }}>
          {copyLabel}
        </Typography>

        {/* ── Bill / Patient Header Grid ── */}
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 3, rowGap: 0.75, mb: 2 }}>
          <Box sx={{ display: 'contents' }}>
            <MetaRow label="Hospital No" value={patient.patientId || '—'} />
            <MetaRow label="Bill No" value={bill.billNo || '—'} />
            <MetaRow label="Patient Name" value={getPatientName(patient) || '—'} />
            <MetaRow label="BillDate/Time" value={bill.billedAt ? formatDate(bill.billedAt) : ''} />
            <MetaRow label="Age/Sex" value={ageSex} />
            <MetaRow label="Contact No" value={patient.mobile || ''} />
            <Box sx={{ gridColumn: 2 }}>
              <MetaRow label="Pay Type" value={payType} />
            </Box>
          </Box>
        </Box>

        {/* ── Items ── */}
        <TableContainer sx={{ mb: 1.5, border: '1px solid', borderColor: 'divider', overflow: 'hidden' }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: 'action.hover' }}>
                <TableCell sx={{ ...thSx, width: 44 }}>S.N</TableCell>
                <TableCell sx={{ ...thSx, width: 64 }}>HS code</TableCell>
                <TableCell sx={{ ...thSx, textAlign: 'left' }}>Service</TableCell>
                <TableCell sx={{ ...thSx, width: 90 }}>Item Code</TableCell>
                <TableCell align="right" sx={{ ...thSx, width: 80 }}>Rate</TableCell>
                <TableCell align="right" sx={{ ...thSx, width: 48 }}>Qty</TableCell>
                <TableCell align="right" sx={{ ...thSx, width: 90 }}>Amount</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} sx={{ color: 'text.disabled', textAlign: 'center', py: 3, border: '1px solid', borderColor: 'divider' }}>
                    No billable items.
                  </TableCell>
                </TableRow>
              )}
              {items.map((item, idx) => (
                <TableRow key={item.id}>
                  <TableCell sx={{ ...tdSx, textAlign: 'center' }}>{idx + 1}</TableCell>
                  <TableCell sx={{ ...tdSx, textAlign: 'center', color: 'text.disabled' }}></TableCell>
                  <TableCell sx={{ ...tdSx, fontWeight: 600 }}>{item.test?.name || 'Unknown Test'}</TableCell>
                  <TableCell sx={{ ...tdSx, textAlign: 'center', fontFamily: 'monospace', fontSize: '0.6875rem', color: 'text.secondary' }}>
                    {item.test?.code || '—'}
                  </TableCell>
                  <TableCell align="right" sx={tdSx}>{fmtNum(item.price, 0)}</TableCell>
                  {/* BillItem has no qty field — each billed line is a single test order. */}
                  <TableCell align="right" sx={tdSx}>1</TableCell>
                  <TableCell align="right" sx={{ ...tdSx, fontWeight: 700 }}>{fmtNum(item.netAmount, 0)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        {/* ── Payment Method + Totals ── */}
        <Divider sx={{ my: 1 }} />
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}>
          <Box sx={{ mt: 0.5 }}>
            <Typography sx={{ fontSize: '0.75rem', color: 'text.primary', fontWeight: 600 }}>
              Payment Method : {payType}:{fmtNum(paidAmount)}
            </Typography>
          </Box>
          <Box sx={{ minWidth: 190, textAlign: 'right' }}>
            <TotalRow label="Sub Total" value={fmtNum(bill.subTotal || 0)} />
            <TotalRow label="Discount" value={fmtNum(bill.discount || 0)} />
            <TotalRow label="Taxable Total" value="0.00" />
          </Box>
        </Box>
        <Divider sx={{ my: 1 }} />

        {/* ── Amount in words + Total ── */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
          <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>
            In word[NPR]: <strong style={{ color: 'inherit' }}>{amountToWords(bill.totalAmount || 0).replace(/^Rupees\s+/, '')}</strong>
          </Typography>
          <Typography sx={{ fontWeight: 800, fontSize: '0.875rem', whiteSpace: 'nowrap' }}>
            Total: {fmtNum(bill.totalAmount || 0, 0)}
          </Typography>
        </Box>
        <Divider sx={{ my: 1 }} />

        {/* ── Printed Date/Time ── */}
        <Typography variant="caption" sx={{ color: 'text.disabled', display: 'block', textAlign: 'right' }}>
          Printed Date/Time: {printedAt}
        </Typography>
      </Box>
    </Box>
  );
}
