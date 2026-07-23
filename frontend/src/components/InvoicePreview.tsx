import { useRef, useState, useCallback } from 'react';

/* ─── Types ──────────────────────────────────────────────────── */

export interface InvoiceItem {
  sn: number;
  hisCode: string;
  description: string;
  itemCode: string;
  rate: number;
  qty: number;
  amount: number;
}

export interface PatientInfo {
  billNo: string;
  hospitalNo: string;
  patientName: string;
  ageSex: string;
  address: string;
  patientType: string;
  payType: string;
  billDateTime: string;
  contactNo: string;
  refDoctor?: string;
}

export interface InvoiceMeta {
  orgName: string;
  orgAddress: string;
  orgPhone: string;
  orgEmail: string;
  panNo: string;
  transactionId: string;
  transactionDate: string;
  title: string;
}

export interface InvoiceTotals {
  subTotal: number;
  discount: number;
  discountLabel?: string;
  netAmount: number;
  total: number;
}

export interface PaymentInfo {
  mode: string;
  paidAmount: number;
  balance: number;
  status: 'PAID' | 'UNPAID' | 'PARTIAL';
}

export interface FooterInfo {
  consultingDoctor: string;
  operator: string;
  username: string;
  printedOn: string;
  closingNote: string;
}

export interface InvoicePreviewProps {
  items: InvoiceItem[];
  patient: PatientInfo;
  meta: InvoiceMeta;
  totals: InvoiceTotals;
  payment: PaymentInfo;
  footer: FooterInfo;
  amountInWords?: string;
  columnHeaders?: string[];
}

/* ─── Barcode Placeholder ────────────────────────────────────── */

function BarcodePlaceholder() {
  return (
    <div className="flex items-center gap-[1.5px]">
      {Array.from({ length: 28 }).map((_, i) => (
        <div
          key={i}
          className="bg-gray-800"
          style={{
            width: i % 3 === 0 ? 3 : i % 5 === 0 ? 2.5 : 1.5,
            height: i % 7 === 0 ? 36 : i % 4 === 0 ? 30 : 24,
          }}
        />
      ))}
    </div>
  );
}

/* ─── QR Code Placeholder ────────────────────────────────────── */

function QRPlaceholder() {
  const darkCells = [0, 1, 2, 3, 4, 5, 9, 10, 14, 15, 19, 20, 21, 22, 23, 24];
  return (
    <div className="grid grid-cols-5 gap-[1.5px] w-[76px] h-[76px]">
      {Array.from({ length: 25 }).map((_, i) => (
        <div
          key={i}
          className={`rounded-[1px] ${
            darkCells.includes(i) ? 'bg-gray-900' : 'bg-white'
          }`}
        />
      ))}
    </div>
  );
}

/* ─── Status Badge ───────────────────────────────────────────── */

function StatusBadge({ status }: { status: PaymentInfo['status'] }) {
  const styles: Record<string, string> = {
    PAID: 'bg-green-100 text-green-800 [&>span]:bg-green-600',
    UNPAID: 'bg-red-100 text-red-800 [&>span]:bg-red-600',
    PARTIAL: 'bg-amber-100 text-amber-800 [&>span]:bg-amber-600',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${styles[status]}`}
    >
      <span className="w-1.5 h-1.5 rounded-full" />
      {status}
    </span>
  );
}

/* ─── Empty Invoice State ────────────────────────────────────── */

function EmptyInvoice() {
  return (
    <div className="text-center py-12 text-gray-400">
      <svg className="w-16 h-16 mx-auto mb-3 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-3-3v6m-7 4h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
      <p className="text-sm font-medium">No Invoice Data</p>
      <p className="text-xs mt-1">Provide invoice data to preview the document</p>
    </div>
  );
}

/* ─── Main Component ─────────────────────────────────────────── */

export default function InvoicePreview({
  items,
  patient,
  meta,
  totals,
  payment,
  footer,
  amountInWords,
  columnHeaders = ['S.N.', 'HIS Code', 'Service Description', 'Item Code', 'Rate (Rs)', 'Qty', 'Amount (Rs)'],
}: InvoicePreviewProps) {
  const printRef = useRef<HTMLDivElement>(null);
  const [printMode, setPrintMode] = useState<'full' | 'half' | null>(null);

  const PAGE_SIZES = {
    full: { css: 'size: A4; margin: 10mm 12mm;', label: 'Full Page (A4)' },
    half: { css: 'size: 148mm 210mm; margin: 5mm 8mm;', label: 'Half Page (A5)' },
  };

  const handlePrint = useCallback((mode: 'full' | 'half') => {
    const styleId = 'invoice-print-page-rule';
    // Remove any existing print page rule
    document.getElementById(styleId)?.remove();
    // Inject the page rule for the selected mode
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `@page { ${PAGE_SIZES[mode].css} }`;
    document.head.appendChild(style);
    setPrintMode(mode);
    // Trigger print after a tiny delay for the style to apply
    requestAnimationFrame(() => {
      window.print();
      // Clean up after print dialog closes
      const cleanup = () => {
        document.getElementById(styleId)?.remove();
        setPrintMode(null);
        window.removeEventListener('focus', cleanup);
      };
      // Safari/Firefox fire 'focus' when print dialog closes; Chrome fires 'afterprint'
      window.addEventListener('afterprint', cleanup, { once: true });
      window.addEventListener('focus', cleanup, { once: true });
      // Fallback timeout
      setTimeout(cleanup, 2000);
    });
  }, []);

  // If no items or patient data, show empty state
  if (!items?.length || !patient) {
    return (
      <>
        <div className="mb-4 print:hidden flex items-center gap-2">
          <button className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gray-300 text-gray-500 text-sm font-semibold cursor-not-allowed" disabled>
            Print Full Page (A4)
          </button>
          <button className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border-2 border-gray-300 text-gray-400 text-sm font-semibold cursor-not-allowed" disabled>
            Print Half Page (A5)
          </button>
        </div>
        <EmptyInvoice />
      </>
    );
  }

  return (
    <>
      {/* ─── Print Controls ────────────────────────────────────── */}
      <div className="mb-4 print:hidden flex items-center gap-2">
        <button
          onClick={() => handlePrint('full')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-600 text-white text-sm font-semibold shadow-sm hover:bg-teal-700 active:bg-teal-800 transition-colors cursor-pointer"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
          </svg>
          Print Full Page (A4)
        </button>
        <button
          onClick={() => handlePrint('half')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border-2 border-teal-600 text-teal-700 text-sm font-semibold shadow-sm hover:bg-teal-50 active:bg-teal-100 transition-colors cursor-pointer"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
          </svg>
          Print Half Page (A5)
        </button>
      </div>

      {/* ─── Invoice Document ──────────────────────────────────── */}
      <div
        ref={printRef}
        className={`mx-auto bg-white text-gray-800 shadow-lg print:shadow-none print:mx-0 print:max-w-none print-adjusted ${
          printMode === 'half' ? 'max-w-[130mm]' : 'max-w-[210mm]'
        }`}
      >
        {/* ═══════════════ HEADER ══════════════════════════════════ */}
        <div className="border-b-2 border-teal-700 px-6 pt-6 pb-4 print-adjusted">
          <div className="flex items-start justify-between">
            {/* Left: Logo + Institution Info */}
            <div className="flex items-start gap-4">
              {/* Logo Placeholder */}
              <div className="w-16 h-16 rounded-lg bg-teal-50 border-2 border-teal-200 flex items-center justify-center flex-shrink-0 print-adjusted">
                <svg className="w-8 h-8 text-teal-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.438 60.438 0 0 0-.491 6.347A48.62 48.62 0 0 1 12 20.904a48.62 48.62 0 0 1 8.232-4.41 60.46 60.46 0 0 0-.491-6.347m-15.482 0a50.636 50.636 0 0 0-2.658-.813A59.906 59.906 0 0 1 12 3.493a59.903 59.903 0 0 1 10.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.717 50.717 0 0 1 12 13.489a50.702 50.702 0 0 1 7.74-3.342" />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900 leading-tight">
                  {meta.orgName}
                </h1>
                <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">
                  {meta.orgAddress}
                </p>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Phone: {meta.orgPhone} &nbsp;|&nbsp; Email: {meta.orgEmail}
                </p>
              </div>
            </div>

            {/* Right: PAN + Barcode + Meta */}
            <div className="text-right flex flex-col items-end gap-2">
              <div className="text-xs text-gray-500">
                <span className="font-semibold text-gray-700">PAN No:</span> {meta.panNo}
              </div>
              <BarcodePlaceholder />
              <div className="flex items-center gap-3 text-[10px] text-gray-400">
                <span>Transaction: {meta.transactionId}</span>
                <span className="inline-block w-1 h-1 rounded-full bg-gray-300" />
                <span>Date: {meta.transactionDate}</span>
              </div>
            </div>
          </div>
        </div>

        {/* ═══════════════ TITLE ═══════════════════════════════════ */}
        <div className="text-center py-3 bg-gray-50 border-b border-gray-200 print-adjusted">
          <h2 className="text-lg font-bold tracking-[0.2em] text-teal-700 uppercase">
            {meta.title}
          </h2>
        </div>

        {/* ═══════════════ PATIENT & BILL DETAILS ══════════════════ */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="grid grid-cols-2 gap-x-8 gap-y-1.5 text-xs">
            <div className="space-y-1">
              <DetailRow label="Bill No" value={patient.billNo} />
              <DetailRow label="Hospital No" value={patient.hospitalNo} />
              <DetailRow label="Patient Name" value={patient.patientName} bold />
              <DetailRow label="Age / Sex" value={patient.ageSex} />
              <DetailRow label="Address" value={patient.address} />
            </div>
            <div className="space-y-1">
              <DetailRow label="Patient Type" value={patient.patientType} />
              <DetailRow label="Pay Type" value={patient.payType} />
              <DetailRow label="Bill Date / Time" value={patient.billDateTime} />
              <DetailRow label="Contact No" value={patient.contactNo} />
              {patient.refDoctor && (
                <DetailRow label="Ref. Doctor" value={patient.refDoctor} />
              )}
            </div>
          </div>
        </div>

        {/* ═══════════════ ITEMS TABLE ═════════════════════════════ */}
        <table className="w-full border-collapse">
          <colgroup>
            <col className="w-[5%]" />
            <col className="w-[12%]" />
            <col className="w-[33%]" />
            <col className="w-[12%]" />
            <col className="w-[13%]" />
            <col className="w-[8%]" />
            <col className="w-[17%]" />
          </colgroup>
          <thead>
            <tr className="bg-teal-700 text-white print-adjusted">
              {columnHeaders.map((h) => (
                <th
                  key={h}
                  className="px-2.5 py-2 text-[11px] font-semibold tracking-wider uppercase text-left print-adjusted"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr
                key={item.sn}
                className={`text-xs ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'} border-b border-gray-100`}
              >
                <td className="px-2.5 py-2 text-gray-500 text-center">{item.sn}</td>
                <td className="px-2.5 py-2 font-mono text-gray-600">{item.hisCode}</td>
                <td className="px-2.5 py-2 font-medium text-gray-800">{item.description}</td>
                <td className="px-2.5 py-2 font-mono text-gray-500">{item.itemCode}</td>
                <td className="px-2.5 py-2 text-right tabular-nums">{item.rate.toLocaleString()}</td>
                <td className="px-2.5 py-2 text-center">{item.qty}</td>
                <td className="px-2.5 py-2 text-right font-semibold tabular-nums">{item.amount.toLocaleString()}</td>
              </tr>
            ))}
            {/* Fill rows to maintain minimum table height */}
            {items.length < 6 &&
              Array.from({ length: 6 - items.length }).map((_, i) => (
                <tr key={`empty-${i}`} className="border-b border-gray-50">
                  <td colSpan={7} className="py-1.5" />
                </tr>
              ))}
          </tbody>
        </table>

        {/* ═══════════════ TOTALS ═════════════════════════════════ */}
        <div className="flex justify-end px-6 py-3 border-b border-gray-200">
          <div className="w-64 space-y-1 text-xs">
            <TotalRow label="Sub-Total" value={totals.subTotal} />
            <TotalRow
              label={totals.discountLabel || 'Discount'}
              value={-totals.discount}
              className="text-red-600"
            />
            <div className="border-t border-dashed border-gray-300 my-1" />
            <TotalRow label="Net Amount" value={totals.netAmount} bold />
            <div className="border-t border-gray-400 my-1" />
            <TotalRow label="Total" value={totals.total} bold className="text-teal-700 text-sm" />
            {amountInWords && (
              <div className="pt-1 text-right">
                <span className="text-[10px] text-gray-400 italic">
                  Amount in words:{' '}
                  <span className="not-italic font-medium text-gray-600">{amountInWords}</span>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* ═══════════════ PAYMENT INFO ════════════════════════════ */}
        <div className="px-6 py-3 border-b border-gray-200">
          <div className="grid grid-cols-4 gap-4 text-[11px]">
            <div>
              <span className="text-gray-400">Payment Mode:</span>
              <span className="ml-1.5 font-semibold text-gray-700">{payment.mode}</span>
            </div>
            <div>
              <span className="text-gray-400">Paid Amount:</span>
              <span className="ml-1.5 font-semibold text-green-700">
                Rs. {payment.paidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div>
              <span className="text-gray-400">Balance:</span>
              <span className="ml-1.5 font-semibold text-gray-700">
                Rs. {payment.balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div>
              <span className="text-gray-400">Status:</span>
              <span className="ml-1.5">
                <StatusBadge status={payment.status} />
              </span>
            </div>
          </div>
        </div>

        {/* ═══════════════ FOOTER ═════════════════════════════════ */}
        <div className="px-6 py-4">
          <div className="flex justify-between gap-6">
            {/* Left: Credentials */}
            <div className="flex-1 space-y-2.5 text-[11px]">
              <div className="grid grid-cols-2 gap-x-6 gap-y-2">
                <div>
                  <span className="text-gray-400">Consulting Dr:</span>
                  <div className="mt-0.5 font-medium text-gray-700">{footer.consultingDoctor}</div>
                </div>
                <div>
                  <span className="text-gray-400">User / Operator:</span>
                  <div className="mt-0.5 font-medium text-gray-700">{footer.operator}</div>
                </div>
                <div>
                  <span className="text-gray-400">Username:</span>
                  <div className="mt-0.5 font-mono text-gray-600">{footer.username}</div>
                </div>
                <div>
                  <span className="text-gray-400">Password:</span>
                  <div className="mt-0.5 font-mono text-gray-600">{'•'.repeat(8)}</div>
                </div>
              </div>
              <div className="text-gray-400">
                Printed on: <span className="text-gray-600">{footer.printedOn}</span>
              </div>
            </div>

            {/* Right: QR Code */}
            <div className="flex flex-col items-end justify-between">
              <QRPlaceholder />
              <span className="text-[9px] text-gray-400 mt-1">Scan to verify</span>
            </div>
          </div>

          {/* ─── Closing Note ──────────────────────────────────── */}
          <div className="mt-4 pt-3 border-t border-gray-200 text-center">
            <p className="text-sm font-bold tracking-wide text-teal-800">
              {footer.closingNote}
            </p>
            <p className="text-[10px] text-gray-400 mt-1 italic">
              This is a computer-generated invoice and does not require a physical signature.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

/* ─── Helper Sub-Components ──────────────────────────────────── */

function DetailRow({
  label,
  value,
  bold,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <div className="flex">
      <span className="text-gray-400 min-w-[88px] flex-shrink-0">{label}:</span>
      <span className={`text-gray-800 ${bold ? 'font-semibold' : ''}`}>{value}</span>
    </div>
  );
}

function TotalRow({
  label,
  value,
  bold,
  className,
}: {
  label: string;
  value: number;
  bold?: boolean;
  className?: string;
}) {
  const prefix = value < 0 ? '- ' : '';
  const absValue = Math.abs(value);
  return (
    <div className={`flex justify-between items-center ${className || ''}`}>
      <span className={`text-gray-500 ${bold ? 'font-semibold text-gray-700' : ''}`}>{label}</span>
      <span className={`${bold ? 'font-bold' : 'font-medium'} tabular-nums`}>
        {prefix}Rs. {absValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
      </span>
    </div>
  );
}
