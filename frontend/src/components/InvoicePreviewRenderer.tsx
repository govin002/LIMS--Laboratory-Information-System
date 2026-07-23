import { useRef, useState, useCallback } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

import type { TemplateContent } from '../lib/templateTypes';
import { mmToPx } from '../lib/templateTypes';
import BarcodeRenderer from './BarcodeRenderer';

/* ─── Props ──────────────────────────────────────────────────── */

export interface InvoicePreviewRendererProps {
  template: TemplateContent;
  data?: Record<string, string>;
}

/* ─── Generic Preview Placeholder Data ───────────────────────── *
 * These values are only used as fallbacks when no data is passed  *
 * (e.g., when viewing the template in the builder).              *
 * Production usage should always pass actual API data.            */
const PLACEHOLDER_DATA: Record<string, string> = {
  orgName: '[Organization Name]',
  orgAddress: '[Address]',
  orgPhone: '[Phone]',
  orgEmail: '[Email]',
  panNo: '[PAN]',
  invoiceTitle: 'TAX INVOICE / BILL OF SUPPLY',
  patientName: '[Patient Name]',
  patientId: '[Patient ID]',
  ageSex: '-- / -',
  patientAddress: '[Address]',
  billNo: '[Bill No]',
  billDate: '[Date]',
  labNo: '[Lab No]',
  refDoctor: '[Referring Doctor]',
  contactNo: '[Contact]',
  itemsTable: '',
  subTotal: 'Rs. 0.00',
  discount: 'Rs. 0.00',
  netAmount: 'Rs. 0.00',
  totalAmount: 'Rs. 0.00',
  amountInWords: '---',
  paymentMode: '-',
  paidAmount: 'Rs. 0.00',
  balance: 'Rs. 0.00',
  paymentStatus: 'UNPAID',
  qrCode: '',
  footer: 'This is a computer-generated invoice.',
};

/* ─── Default Invoice Template ───────────────────────────────── */

export const DEFAULT_INVOICE_TEMPLATE: TemplateContent = {
  pageSize: { width: 210, height: 297, label: 'A4 (210×297mm)' },
  elements: [
    {
      id: 'inv-logo',
      type: 'image',
      x: 12, y: 10, width: 40, height: 40,
      section: 'header',
    },
    {
      id: 'inv-org-name',
      type: 'text',
      x: 58, y: 12, width: 100, height: 10,
      dynamicField: 'orgName',
      section: 'header',
      formatting: { fontSize: 18, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#0D9488', fontFamily: 'Arial' },
    },
    {
      id: 'inv-org-addr',
      type: 'text',
      x: 58, y: 23, width: 100, height: 5,
      dynamicField: 'orgAddress',
      formatting: { fontSize: 8, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#475569', fontFamily: 'Arial' },
      section: 'header',
    },
    {
      id: 'inv-org-contact',
      section: 'header',
      type: 'text',
      x: 58, y: 29, width: 100, height: 5,
      content: 'Phone: {orgPhone} | Email: {orgEmail}',
      formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#64748B', fontFamily: 'Arial' },
    },
    {
      id: 'inv-pan',
      type: 'text',
      x: 145, y: 12, width: 55, height: 5,
      section: 'header',
      content: 'PAN: {panNo}',
      formatting: { fontSize: 8, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'right', color: '#1E293B', fontFamily: 'Arial' },
    },
    {
      id: 'inv-barcode',
      type: 'barcode',
      x: 145, y: 18, width: 55, height: 16,
      dynamicField: 'billNo',
      section: 'header',
    },
    {
      id: 'inv-bill-meta',
      section: 'header',
      type: 'text',
      x: 145, y: 35, width: 55, height: 4,
      content: 'Bill: {billNo} | Date: {billDate}',
      formatting: { fontSize: 6, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'right', color: '#94A3B8', fontFamily: 'monospace' },
    },
    {
      id: 'inv-header-divider',
      type: 'line',
      x: 12, y: 52, width: 186, height: 1.5,
      section: 'header',
      backgroundColor: '#0D9488',
      borderRadius: 1,
    },
    {
      id: 'inv-title',
      type: 'text',
      x: 12, y: 56, width: 186, height: 10,
      dynamicField: 'invoiceTitle',
      content: 'TAX INVOICE / BILL OF SUPPLY',
      formatting: { fontSize: 14, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'center', color: '#0D9488', fontFamily: 'Arial' },
      section: 'header',
    },
    {
      id: 'inv-divider1',
      type: 'line',
      x: 12, y: 66, width: 186, height: 0.5,
      backgroundColor: '#E2E8F0',
      section: 'header',
    },
    {
      id: 'inv-patient-label',
      type: 'text',
      x: 12, y: 70, width: 90, height: 5,
      content: 'Patient Details',
      formatting: { fontSize: 8, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#64748B', fontFamily: 'Arial' },
      section: 'content',
    },
    {
      id: 'inv-bill-label',
      type: 'text',
      x: 110, y: 70, width: 88, height: 5,
      content: 'Bill Details',
      formatting: { fontSize: 8, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#64748B', fontFamily: 'Arial' },
      section: 'content',
    },
    {
      id: 'inv-patient-name',
      section: 'content',
      type: 'text',
      x: 12, y: 76, width: 90, height: 5,
      content: 'Patient: {patientName}',
      formatting: { fontSize: 8, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#1E293B', fontFamily: 'Arial' },
    },
    {
      id: 'inv-age-sex',
      type: 'text',
      x: 12, y: 82, width: 50, height: 4,
      dynamicField: 'ageSex',
      section: 'content',
      formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#475569', fontFamily: 'Arial' },
    },
    {
      id: 'inv-patient-addr',
      type: 'text',
      x: 12, y: 87, width: 90, height: 4,
      dynamicField: 'patientAddress',
      formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#475569', fontFamily: 'Arial' },
      section: 'content',
    },
    {
      id: 'inv-contact',
      section: 'content',
      type: 'text',
      x: 12, y: 92, width: 90, height: 4,
      content: 'Contact: {contactNo}',
      formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#475569', fontFamily: 'Arial' },
    },
    {
      id: 'inv-bill-no',
      type: 'text',
      x: 110, y: 76, width: 88, height: 4,
      content: 'Bill No: {billNo}',
      formatting: { fontSize: 8, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#1E293B', fontFamily: 'Arial' },
      section: 'content',
    },
    {
      id: 'inv-bill-date',
      type: 'text',
      x: 110, y: 81, width: 88, height: 4,
      dynamicField: 'billDate',
      formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#475569', fontFamily: 'Arial' },
      section: 'content',
    },
    {
      id: 'inv-lab-no',
      section: 'content',
      type: 'text',
      x: 110, y: 86, width: 88, height: 4,
      dynamicField: 'labNo',
      hideWhenEmpty: true,
      formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#475569', fontFamily: 'monospace' },
    },
    {
      id: 'inv-ref-doctor',
      type: 'text',
      x: 110, y: 91, width: 88, height: 4,
      dynamicField: 'refDoctor',
      formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'italic', textDecoration: 'none', textAlign: 'left', color: '#475569', fontFamily: 'Arial' },
      section: 'content',
    },
    {
      id: 'inv-table-divider',
      section: 'content',
      type: 'line',
      x: 12, y: 98, width: 186, height: 0.5,
      backgroundColor: '#E2E8F0',
    },
    {
      id: 'inv-items-table',
      type: 'table',
      x: 12, y: 101, width: 186, height: 60,
      content: 'Items Table',
      section: 'content',
      columns: [
        { header: 'S.N.', width: '6%', dynamicField: 'sn', align: 'center' },
        { header: 'HIS Code', width: '12%', dynamicField: 'hisCode', align: 'left' },
        { header: 'Service Description', width: '35%', dynamicField: 'description', align: 'left' },
        { header: 'Item Code', width: '12%', dynamicField: 'itemCode', align: 'left' },
        { header: 'Rate (Rs)', width: '12%', dynamicField: 'rate', align: 'right' },
        { header: 'Qty', width: '7%', dynamicField: 'qty', align: 'center' },
        { header: 'Amount (Rs)', width: '16%', dynamicField: 'amount', align: 'right' },
      ],
    },
    {
      id: 'inv-totals-bg',
      type: 'rectangle',
      x: 120, y: 164, width: 78, height: 52,
      backgroundColor: '#F8FAFC',
      borderColor: '#E2E8F0',
      borderWidth: 1,
      borderRadius: 4,
      section: 'content',
    },
    {
      id: 'inv-subtotal',
      section: 'content',
      type: 'text',
      x: 126, y: 168, width: 66, height: 5,
      content: 'Sub-Total',
      formatting: { fontSize: 8, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#64748B', fontFamily: 'Arial' },
    },
    {
      id: 'inv-subtotal-val',
      type: 'text',
      x: 126, y: 168, width: 66, height: 5,
      dynamicField: 'subTotal',
      section: 'content',
      formatting: { fontSize: 8, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'right', color: '#1E293B', fontFamily: 'Arial' },
    },
    {
      id: 'inv-discount',
      type: 'text',
      x: 126, y: 174, width: 66, height: 5,
      content: 'Discount: {discount}',
      section: 'content',
      formatting: { fontSize: 8, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#DC2626', fontFamily: 'Arial' },
    },
    {
      id: 'inv-netto-divider',
      type: 'line',
      x: 126, y: 181, width: 66, height: 0.5,
      section: 'content',
      backgroundColor: '#CBD5E1',
    },
    {
      id: 'inv-net-amount',
      type: 'text',
      x: 126, y: 184, width: 66, height: 6,
      content: 'Net Amount',
      section: 'content',
      formatting: { fontSize: 9, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#1E293B', fontFamily: 'Arial' },
    },
    {
      id: 'inv-net-amount-val',
      type: 'text',
      x: 126, y: 184, width: 66, height: 6,
      dynamicField: 'netAmount',
      section: 'content',
      formatting: { fontSize: 9, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'right', color: '#1E293B', fontFamily: 'Arial' },
    },
    {
      id: 'inv-total-divider',
      type: 'line',
      x: 126, y: 192, width: 66, height: 1,
      section: 'content',
      backgroundColor: '#94A3B8',
    },
    {
      id: 'inv-total',
      type: 'text',
      x: 126, y: 195, width: 66, height: 7,
      content: 'TOTAL',
      section: 'content',
      formatting: { fontSize: 11, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#0D9488', fontFamily: 'Arial' },
    },
    {
      id: 'inv-total-val',
      type: 'text',
      x: 126, y: 195, width: 66, height: 7,
      dynamicField: 'totalAmount',
      section: 'content',
      formatting: { fontSize: 11, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'right', color: '#0D9488', fontFamily: 'Arial' },
    },
    {
      id: 'inv-amount-in-words',
      type: 'text',
      x: 12, y: 168, width: 105, height: 8,
      content: 'Amount in words: {amountInWords}',
      section: 'content',
      formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'italic', textDecoration: 'none', textAlign: 'left', color: '#64748B', fontFamily: 'Arial' },
    },
    {
      id: 'inv-payment-divider',
      type: 'line',
      x: 12, y: 220, width: 186, height: 0.5,
      backgroundColor: '#E2E8F0',
      section: 'footer',
    },
    {
      id: 'inv-payment-info',
      section: 'footer',
      type: 'text',
      x: 12, y: 223, width: 60, height: 4,
      content: 'Payment Info',
      formatting: { fontSize: 8, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#64748B', fontFamily: 'Arial' },
    },
    {
      id: 'inv-payment-mode',
      type: 'text',
      x: 12, y: 229, width: 60, height: 4,
      dynamicField: 'paymentMode',
      section: 'footer',
      formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#1E293B', fontFamily: 'Arial' },
    },
    {
      id: 'inv-paid-amount',
      type: 'text',
      x: 76, y: 229, width: 55, height: 4,
      dynamicField: 'paidAmount',
      section: 'footer',
      formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#16A34A', fontFamily: 'Arial' },
    },
    {
      id: 'inv-balance',
      type: 'text',
      x: 136, y: 229, width: 55, height: 4,
      dynamicField: 'balance',
      section: 'footer',
      formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#1E293B', fontFamily: 'Arial' },
    },
    {
      id: 'inv-payment-status',
      type: 'text',
      x: 12, y: 235, width: 55, height: 5,
      dynamicField: 'paymentStatus',
      section: 'footer',
      formatting: { fontSize: 7, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#16A34A', fontFamily: 'Arial' },
    },
    {
      id: 'inv-qr',
      type: 'qr',
      x: 175, y: 223, width: 22, height: 22,
      dynamicField: 'qrCode',
      section: 'footer',
    },
    {
      id: 'inv-footer-divider',
      type: 'line',
      x: 12, y: 253, width: 186, height: 0.5,
      section: 'footer',
      backgroundColor: '#CBD5E1',
    },
    {
      id: 'inv-footer',
      type: 'text',
      x: 12, y: 257, width: 186, height: 10,
      dynamicField: 'footer',
      section: 'footer',
      content: 'Thank you for your visit. This is a computer-generated invoice.',
      formatting: { fontSize: 8, fontWeight: 'normal', fontStyle: 'italic', textDecoration: 'none', textAlign: 'center', color: '#94A3B8', fontFamily: 'Arial' },
    },

  ],
};

/* ─── Main Component ─────────────────────────────────────────── */

export default function InvoicePreviewRenderer({
  template,
  data = PLACEHOLDER_DATA,
}: InvoicePreviewRendererProps) {
  const printRef = useRef<HTMLDivElement>(null);
  const [printMode, setPrintMode] = useState<'full' | 'half' | null>(null);

  const PAGE_SIZES = {
    full: { css: 'size: A4; margin: 8mm 10mm;', label: 'Full Page (A4)' },
    half: { css: 'size: 148mm 210mm; margin: 5mm 8mm;', label: 'Half Page (A5)' },
  };

  const scale = 2.1; // px per mm (slightly compressed for invoice)

  const handlePrint = useCallback((mode: 'full' | 'half') => {
    const styleId = 'inv-renderer-print-rule';
    document.getElementById(styleId)?.remove();
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `@page { ${PAGE_SIZES[mode].css} }`;
    document.head.appendChild(style);
    setPrintMode(mode);
    requestAnimationFrame(() => {
      window.print();
      const cleanup = () => {
        document.getElementById(styleId)?.remove();
        setPrintMode(null);
        window.removeEventListener('focus', cleanup);
      };
      window.addEventListener('afterprint', cleanup, { once: true });
      window.addEventListener('focus', cleanup, { once: true });
      setTimeout(cleanup, 2000);
    });
  }, []);

  const resolveText = (field?: string, content?: string): string => {
    // Support inline placeholders like "{orgName}" in content strings
    if (field && data[field]) return data[field];
    if (content) {
      return content.replace(/\{(\w+)\}/g, (_, key) => data[key] || `{${key}}`);
    }
    return content || '';
  };

  const canvasW = mmToPx(template.pageSize.width, scale);
  const canvasH = mmToPx(template.pageSize.height, scale);

  return (
    <>
      {/* Print Controls */}
      {!printMode && (
        <Box sx={{ mb: 1.5, display: 'flex', gap: 1 }} className="print:hidden">
          <button
            onClick={() => handlePrint('full')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 text-white text-sm font-semibold shadow-sm hover:bg-teal-700 transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            Print Full Page (A4)
          </button>
          <button
            onClick={() => handlePrint('half')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border-2 border-teal-600 text-teal-700 text-sm font-semibold shadow-sm hover:bg-teal-50 transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            Print Half Page (A5)
          </button>
          <Typography variant="caption" sx={{ color: 'text.secondary', alignSelf: 'center', ml: 1 }}>
            {template.pageSize.width} × {template.pageSize.height}mm · {template.elements.length} elements
          </Typography>
        </Box>
      )}

      {/* Invoice Canvas */}
      <Box
        ref={printRef}
        sx={{
          width: canvasW,
          height: canvasH,
          position: 'relative',
          bgcolor: '#FFFFFF',
          border: printMode ? 'none' : '1px solid',
          borderColor: 'divider',
          borderRadius: 0.5,
          overflow: 'hidden',
          boxShadow: printMode ? 'none' : '0 4px 20px rgba(0,0,0,0.1)',
          fontFamily: 'Arial, sans-serif',
          mx: 'auto',
        }}
      >
        {/* Render elements */}
        {template.elements.map(el => {
          const fmt = el.formatting;
          const resolvedContent = resolveText(el.dynamicField, el.content);

          // Skip elements marked as hidden when their data is empty
          if (el.hideWhenEmpty && !resolvedContent) return null;

          const elStyle: React.CSSProperties = {
            position: 'absolute',
            left: mmToPx(el.x, scale),
            top: mmToPx(el.y, scale),
            width: mmToPx(el.width, scale),
            height: mmToPx(el.height, scale),
            overflow: 'hidden',
            ...(el.backgroundColor ? { backgroundColor: el.backgroundColor } : {}),
            ...(el.borderColor ? { border: `${el.borderWidth || 1}px solid ${el.borderColor}` } : {}),
            ...(el.borderRadius ? { borderRadius: el.borderRadius } : {}),
          };

          return (
            <Box key={el.id} style={elStyle}>
              {el.type === 'text' ? (
                <Typography
                  sx={{
                    fontSize: fmt?.fontSize ? `${fmt.fontSize}pt` : '10pt',
                    fontWeight: fmt?.fontWeight || 'normal',
                    fontStyle: fmt?.fontStyle || 'normal',
                    textDecoration: fmt?.textDecoration || 'none',
                    textAlign: fmt?.textAlign || 'left',
                    color: fmt?.color || '#000000',
                    fontFamily: fmt?.fontFamily || 'Arial, sans-serif',
                    lineHeight: 1.2,
                    width: '100%',
                    height: '100%',
                    overflow: 'hidden',
                    wordBreak: 'break-word',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {resolvedContent}
                </Typography>
              ) : el.type === 'line' ? (
                <Box
                  sx={{
                    width: '100%',
                    height: '100%',
                    backgroundColor: el.backgroundColor || '#CBD5E1',
                    borderRadius: 0.5,
                  }}
                />
              ) : el.type === 'rectangle' ? (
                <Box
                  sx={{
                    width: '100%',
                    height: '100%',
                    backgroundColor: el.backgroundColor || '#F8FAFC',
                    border: el.borderWidth ? `${el.borderWidth}px solid ${el.borderColor || '#E2E8F0'}` : 'none',
                    borderRadius: el.borderRadius ?? 4,
                  }}
                />
              ) : el.type === 'barcode' ? (
                <BarcodeRenderer
                  value={resolvedContent || ''}
                  format={el.barcodeFormat || 'CODE128'}
                  widthPx={mmToPx(el.width, scale)}
                  heightPx={mmToPx(el.height, scale)}
                  formatting={el.formatting}
                />
              ) : el.type === 'qr' ? (
                <Box sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(5, 1fr)',
                  gap: '1px',
                  width: '100%',
                  height: '100%',
                  p: 0.5,
                }}>
                  {Array.from({ length: 25 }).map((_, i) => (
                    <Box key={i} sx={{
                      bgcolor: [0, 1, 2, 3, 4, 5, 9, 10, 14, 15, 19, 20, 21, 22, 23, 24].includes(i) ? '#1e293b' : '#fff',
                      borderRadius: '1px',
                    }} />
                  ))}
                </Box>
              ) : el.type === 'table' ? (
                <Box sx={{ width: '100%', height: '100%', overflow: 'hidden', fontSize: '7px' }}>
                  <Box sx={{ display: 'flex', bgcolor: '#0D9488', color: '#fff', fontWeight: 700, fontSize: '6.5px' }}>
                    {(el.columns || []).map((col, i) => (
                      <Box key={i} sx={{ width: col.width, px: 0.75, py: 0.4, textAlign: col.align || 'left' }}>
                        {col.header}
                      </Box>
                    ))}
                  </Box>
                  {(() => {
                    // Try to parse items data from the data map
                    const tableDataKey = el.dynamicField || 'itemsData';
                    let itemsData: any[] = [];
                    try {
                      const raw = data[tableDataKey];
                      if (raw) itemsData = JSON.parse(raw);
                    } catch {}
                    const rows = itemsData.length > 0 ? itemsData : [1, 2, 3];
                    return rows.map((row: any, idx: number) => {
                      const isPlaceholder = typeof row === 'number';
                      return (
                        <Box key={idx} sx={{ display: 'flex', borderBottom: '1px solid #E2E8F0', bgcolor: idx % 2 === 0 ? '#F8FAFC' : '#FFFFFF' }}>
                          {(el.columns || []).map((col, i) => {
                            const cell = isPlaceholder
                              ? i === 0 ? idx + 1
                                : i === 1 ? '-'
                                : i === 2 ? 'Item description'
                                : i === 3 ? '-'
                                : i === 4 ? '0'
                                : i === 5 ? '1'
                                : i === 6 ? '0'
                                : '-'
                              : (row[col.dynamicField] ?? '—');
                            return (
                              <Box key={i} sx={{ width: col.width, px: 0.75, py: 0.4, textAlign: col.align || 'left', color: '#475569', fontSize: '6.5px' }}>
                                {cell}
                              </Box>
                            );
                          })}
                        </Box>
                      );
                    });
                  })()}
                </Box>
              ) : el.type === 'image' ? (
                <Box sx={{
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  bgcolor: '#f1f5f9',
                  borderRadius: 1,
                  color: '#94a3b8',
                  fontSize: '7px',
                  overflow: 'hidden',
                  position: 'relative',
                }}>
                  {el.imageSrc ? (
                    <Box
                      component="img"
                      src={el.imageSrc}
                      sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                      alt="Logo"
                    />
                  ) : (
                    <Box sx={{ textAlign: 'center', lineHeight: 1.2 }}>
                      <Typography sx={{ fontSize: '16px', fontWeight: 'bold', color: '#CBD5E1' }}>🏥</Typography>
                      <Typography sx={{ fontSize: '6px', color: '#94a3b8', mt: 0.25 }}>Logo</Typography>
                    </Box>
                  )}
                </Box>
              ) : (
                <Typography sx={{ fontSize: '7px', color: '#64748B' }}>{resolvedContent}</Typography>
              )}
            </Box>
          );
        })}

        {/* Empty state */}
        {template.elements.length === 0 && (
          <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Box sx={{ textAlign: 'center' }}>
              <Typography sx={{ fontSize: '12px', color: '#94a3b8', mb: 1 }}>Empty Invoice Template</Typography>
              <Typography sx={{ fontSize: '9px', color: '#CBD5E1' }}>Add elements using the Template Builder</Typography>
            </Box>
          </Box>
        )}
      </Box>
    </>
  );
}
