/* ═══════════════════════════════════════════════════════════════
   Invoice Data Mapper
   
   Pure function that transforms a Bill + SiteSettings into
   a Record<string, string> map for the template renderer.
   No React, no side effects — just data transformation.
   ═══════════════════════════════════════════════════════════════ */

import type { Bill } from '../types';
import { getPatientName, formatNPR, formatShortDate } from './utils';
import { amountToWords } from './amountToWords';

/* ─── Site Settings Keys ──────────────────────────────────── */

function siteVal(settings: Record<string, string>, ...keys: string[]): string {
  for (const key of keys) {
    if (settings[key]) return settings[key];
  }
  return '';
}

/* ─── Build Items Table Data ──────────────────────────────── */

function buildItemsData(bill: Bill) {
  return (bill.items || []).map((item, idx) => ({
    sn: String(idx + 1),
    hisCode: item.test?.code || '—',
    description: item.test?.name || 'Unknown Test',
    itemCode: item.test?.code || '—',
    rate: formatNPR(item.price),
    qty: '1',
    amount: formatNPR(item.netAmount),
  }));
}

/* ─── Build Payment Summary ───────────────────────────────── */

function buildPaymentSummary(bill: Bill) {
  const totalPaid = (bill.payments || []).reduce((sum, p) => sum + p.amount, 0);
  const balance = bill.totalAmount - totalPaid;
  const lastPayment = (bill.payments || [])[(bill.payments || []).length - 1];
  const paymentStatus = totalPaid >= bill.totalAmount
    ? 'PAID'
    : totalPaid > 0
      ? 'PARTIAL'
      : 'UNPAID';

  return { totalPaid, balance, lastPayment, paymentStatus };
}

/* ─── Build Logo / Letterhead URLs ────────────────────────── */

function buildBrandingUrls(settings: Record<string, string>) {
  const apiBase = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
  const logoFilename = settings['lab_logo'];
  const letterheadFilename = settings['lab_letterhead'];

  return {
    logoUrl: logoFilename ? `${apiBase}/uploads/branding/${logoFilename}` : '',
    letterheadUrl: letterheadFilename ? `${apiBase}/uploads/branding/${letterheadFilename}` : '',
  };
}

/* ═══════════════════════════════════════════════════════════════
   Main Export: Build Invoice Template Data
   ═══════════════════════════════════════════════════════════════ */

export function buildInvoiceData(
  bill: Bill,
  siteSettings: Record<string, string>,
  footerText: string,
): Record<string, string> {
  const patient = bill.patient || {};
  const { totalPaid, balance, lastPayment, paymentStatus } = buildPaymentSummary(bill);
  const { logoUrl, letterheadUrl } = buildBrandingUrls(siteSettings);

  return {
    // ── Org info ─────────────────────────────────────────
    orgName: siteVal(siteSettings, 'orgName', 'organizationName'),
    orgAddress: siteVal(siteSettings, 'orgAddress', 'address'),
    orgPhone: siteVal(siteSettings, 'orgPhone', 'phone'),
    orgEmail: siteVal(siteSettings, 'orgEmail', 'email'),
    panNo: siteVal(siteSettings, 'panNo', 'pan_number'),
    labLogo: logoUrl,
    labLetterhead: letterheadUrl,

    // ── Invoice title ────────────────────────────────────
    invoiceTitle: 'TAX INVOICE / BILL OF SUPPLY',

    // ── Patient details ──────────────────────────────────
    patientName: getPatientName(patient),
    patientId: patient.patientId || '',
    ageSex: `${patient.age || ''}${patient.ageUnit || ''} / ${patient.sex || ''}`,
    patientAddress: patient.address || '',
    contactNo: patient.mobile || '',
    refDoctor: (patient as any).refDoctor || '',

    // ── Bill details ─────────────────────────────────────
    billNo: bill.billNo || '',
    billDate: formatShortDate(bill.billedAt),
    labNo: bill.labNo || '',

    // ── Items table (JSON for template table element) ────
    itemsData: JSON.stringify(buildItemsData(bill)),

    // ── Totals ───────────────────────────────────────────
    subTotal: formatNPR(bill.subTotal || 0),
    discount: formatNPR(bill.discount || 0),
    netAmount: formatNPR(bill.totalAmount || 0),
    totalAmount: formatNPR(bill.totalAmount || 0),
    amountInWords: amountToWords(bill.totalAmount || 0),

    // ── Payment info ─────────────────────────────────────
    paymentMode: lastPayment?.paymentMode || '—',
    paidAmount: formatNPR(totalPaid),
    balance: formatNPR(Math.max(0, balance)),
    paymentStatus,

    // ── QR / barcode content ─────────────────────────────
    qrCode: bill.billNo || bill.labNo || '',
    barcode: bill.labNo || bill.billNo || '',

    // ── Footer ───────────────────────────────────────────
    footer: footerText,
  };
}
