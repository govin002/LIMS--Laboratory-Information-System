import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TemplatesService {
  constructor(private prisma: PrismaService) {}

  async findAll(type?: string) {
    const where: any = {};
    if (type) where.type = type;
    return this.prisma.reportTemplate.findMany({
      where,
      orderBy: [{ type: 'asc' }, { category: 'asc' }],
    });
  }

  async findOne(id: string) {
    const template = await this.prisma.reportTemplate.findUnique({ where: { id } });
    if (!template) throw new NotFoundException(`Template ${id} not found`);
    return template;
  }

  async findByTypeAndCategory(type: string, category: string) {
    return this.prisma.reportTemplate.findUnique({
      where: { type_category: { type, category } },
    });
  }

  async getDefaultForType(type: string) {
    const defaultTemplate = await this.prisma.reportTemplate.findFirst({
      where: { type, isDefault: true },
    });
    if (defaultTemplate) return defaultTemplate;
    // Fallback to first one
    return this.prisma.reportTemplate.findFirst({
      where: { type },
    });
  }

  async upsert(data: {
    type: string;
    category: string;
    name: string;
    content?: any;
    isDefault?: boolean;
    pageSize?: string;
  }) {
    const { type, category, name, content, isDefault, pageSize } = data;
    const finalContent = content || {};

    // If setting as default, unset other defaults for this type
    if (isDefault) {
      await this.prisma.reportTemplate.updateMany({
        where: { type, isDefault: true },
        data: { isDefault: false },
      });
    }

    return this.prisma.reportTemplate.upsert({
      where: { type_category: { type, category } },
      create: {
        type,
        category,
        name,
        content: finalContent,
        isDefault: isDefault || false,
        pageSize: pageSize || 'A4',
      },
      update: {
        name,
        content: finalContent,
        isDefault: isDefault || false,
        pageSize: pageSize || 'A4',
      },
    });
  }

  async delete(id: string) {
    const template = await this.findOne(id);
    await this.prisma.reportTemplate.delete({ where: { id } });
    return { success: true };
  }

  /** Build a rich content object matching the frontend TemplateContent shape */
  private buildContent(type: string, category: string): any {
    const a4 = { width: 210, height: 297, label: 'A4 (210×297mm)' };
    const half = { width: 148, height: 210, label: 'Half A4 (148×210mm)' };
    const sticker = { width: 70, height: 40, label: 'Sticker (70×40mm)' };

    // ── Rich invoice template (no signature) ──────────────────
    if (type === 'bill' && category === 'invoice') {
      return {
        pageSize: a4,
        elements: [
          { id: 'inv-logo', type: 'image', x: 12, y: 10, width: 40, height: 40, section: 'header' },
          { id: 'inv-org-name', type: 'text', x: 58, y: 12, width: 100, height: 10, dynamicField: 'orgName', section: 'header', formatting: { fontSize: 18, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#0D9488', fontFamily: 'Arial' } },
          { id: 'inv-org-addr', type: 'text', x: 58, y: 23, width: 100, height: 5, dynamicField: 'orgAddress', section: 'header', formatting: { fontSize: 8, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#475569', fontFamily: 'Arial' } },
          { id: 'inv-org-contact', type: 'text', x: 58, y: 29, width: 100, height: 5, content: 'Phone: {orgPhone} | Email: {orgEmail}', section: 'header', formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#64748B', fontFamily: 'Arial' } },
          { id: 'inv-pan', type: 'text', x: 145, y: 12, width: 55, height: 5, content: 'PAN: {panNo}', section: 'header', formatting: { fontSize: 8, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'right', color: '#1E293B', fontFamily: 'Arial' } },
          { id: 'inv-barcode', type: 'barcode', x: 145, y: 18, width: 55, height: 16, dynamicField: 'billNo', section: 'header' },
          { id: 'inv-bill-meta', type: 'text', x: 145, y: 35, width: 55, height: 4, content: 'Bill: {billNo} | Date: {billDate}', section: 'header', formatting: { fontSize: 6, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'right', color: '#94A3B8', fontFamily: 'monospace' } },
          { id: 'inv-header-divider', type: 'line', x: 12, y: 52, width: 186, height: 1.5, section: 'header', backgroundColor: '#0D9488', borderRadius: 1 },
          { id: 'inv-title', type: 'text', x: 12, y: 56, width: 186, height: 10, content: 'TAX INVOICE', section: 'header', formatting: { fontSize: 14, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'center', color: '#0D9488', fontFamily: 'Arial' } },
          { id: 'inv-items-table', type: 'table', x: 12, y: 101, width: 186, height: 60, section: 'content', columns: [{ header: 'S.N.', width: '6%', dynamicField: 'sn', align: 'center' }, { header: 'Description', width: '40%', dynamicField: 'description', align: 'left' }, { header: 'Rate', width: '15%', dynamicField: 'rate', align: 'right' }, { header: 'Qty', width: '10%', dynamicField: 'qty', align: 'center' }, { header: 'Amount', width: '20%', dynamicField: 'amount', align: 'right' }] },
          { id: 'inv-totals-bg', type: 'rectangle', x: 120, y: 168, width: 78, height: 40, section: 'content', backgroundColor: '#F8FAFC', borderColor: '#E2E8F0', borderWidth: 1, borderRadius: 4 },
          { id: 'inv-net-amount', type: 'text', x: 126, y: 184, width: 66, height: 6, content: 'Net Amount', section: 'content', formatting: { fontSize: 9, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#1E293B', fontFamily: 'Arial' } },
          { id: 'inv-net-amount-val', type: 'text', x: 126, y: 184, width: 66, height: 6, dynamicField: 'netAmount', section: 'content', formatting: { fontSize: 9, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'right', color: '#1E293B', fontFamily: 'Arial' } },
          { id: 'inv-total', type: 'text', x: 126, y: 195, width: 66, height: 7, content: 'TOTAL', section: 'content', formatting: { fontSize: 11, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#0D9488', fontFamily: 'Arial' } },
          { id: 'inv-total-val', type: 'text', x: 126, y: 195, width: 66, height: 7, dynamicField: 'totalAmount', section: 'content', formatting: { fontSize: 11, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'right', color: '#0D9488', fontFamily: 'Arial' } },
          { id: 'inv-footer', type: 'text', x: 12, y: 260, width: 186, height: 10, content: 'Thank you for your visit.', section: 'footer', formatting: { fontSize: 8, fontWeight: 'normal', fontStyle: 'italic', textDecoration: 'none', textAlign: 'center', color: '#94A3B8', fontFamily: 'Arial' } },
        ],
      };
    }

    // ── Other bill types (simpler) ──────────────────────────────
    if (type === 'bill') {
      return {
        pageSize: a4,
        elements: [
          { id: `bill-org`, type: 'text', x: 15, y: 15, width: 130, height: 8, dynamicField: 'orgName', formatting: { fontSize: 16, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#0D9488', fontFamily: 'Arial' } },
          { id: `bill-patient`, type: 'text', x: 15, y: 40, width: 90, height: 5, dynamicField: 'patientName', formatting: { fontSize: 10, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#1E293B', fontFamily: 'Arial' } },
          { id: `bill-amount`, type: 'text', x: 120, y: 40, width: 70, height: 5, dynamicField: 'totalAmount', formatting: { fontSize: 10, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'right', color: '#1E293B', fontFamily: 'Arial' } },
        ],
      };
    }

    // ── Rich default report template ───────────────────────────
    if (type === 'report' && category === 'default') {
      return {
        pageSize: a4,
        elements: [
          // ── HEADER (y: 0–28) ────────────────────────────────
          // Letterhead image (full-width, top of page) — uses uploaded lab_letterhead from site settings
          { id: 'rep-letterhead', type: 'image', x: 0, y: 0, width: 210, height: 38, dynamicField: 'labLetterhead', section: 'header', hideWhenEmpty: true },
          // Logo image (left) — uses uploaded lab_logo from site settings
          { id: 'rep-logo', type: 'image', x: 12, y: 6, width: 32, height: 28, dynamicField: 'labLogo', section: 'header', hideWhenEmpty: true },
          { id: 'rep-header', type: 'text', x: 48, y: 6, width: 100, height: 9, dynamicField: 'orgName', section: 'header', formatting: { fontSize: 18, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#0D9488', fontFamily: 'Arial' } },
          { id: 'rep-addr', type: 'text', x: 48, y: 16, width: 100, height: 5, dynamicField: 'orgAddress', section: 'header', formatting: { fontSize: 8, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#475569', fontFamily: 'Arial' } },
          { id: 'rep-org-contact', type: 'text', x: 48, y: 22, width: 100, height: 4, content: 'Phone: {orgPhone} | Email: {orgEmail}', section: 'header', formatting: { fontSize: 6.5, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#64748B', fontFamily: 'Arial' } },
          { id: 'rep-barcode', type: 'barcode', x: 150, y: 6, width: 50, height: 16, dynamicField: 'reportNo', section: 'header' },
          { id: 'rep-bill-meta', type: 'text', x: 150, y: 23, width: 50, height: 4, content: 'Bill: {billNo} | {reportDate}', section: 'header', formatting: { fontSize: 6, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'right', color: '#94A3B8', fontFamily: 'monospace' } },

          // ── TITLE DIVIDER (y: 30–38) ─────────────────────────
          { id: 'rep-title-divider', type: 'line', x: 15, y: 30, width: 180, height: 1.5, section: 'header', backgroundColor: '#0D9488', borderRadius: 1 },
          { id: 'rep-title', type: 'text', x: 15, y: 33, width: 180, height: 7, content: 'CLINICAL LABORATORY REPORT', section: 'header', formatting: { fontSize: 14, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'center', color: '#1E293B', fontFamily: 'Arial' } },

          // ── PATIENT INFO CARD (y: 42–72) ─────────────────────
          { id: 'rep-info-bg', type: 'rectangle', x: 15, y: 42, width: 180, height: 28, section: 'content', backgroundColor: '#F8FAFC', borderColor: '#E2E8F0', borderWidth: 1, borderRadius: 4 },
          // Left column — Patient
          { id: 'rep-patient-label', type: 'text', x: 19, y: 44, width: 82, height: 3.5, content: 'PATIENT DETAILS', section: 'content', formatting: { fontSize: 7, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#64748B', fontFamily: 'Arial' } },
          { id: 'rep-patient', type: 'text', x: 19, y: 48.5, width: 82, height: 5, dynamicField: 'patientName', section: 'content', formatting: { fontSize: 9, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#1E293B', fontFamily: 'Arial' } },
          { id: 'rep-age', type: 'text', x: 19, y: 54.5, width: 40, height: 4, content: 'Age: {ageSex}', section: 'content', formatting: { fontSize: 7.5, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#475569', fontFamily: 'Arial' } },
          { id: 'rep-patient-id', type: 'text', x: 19, y: 59.5, width: 82, height: 4, dynamicField: 'patientId', section: 'content', formatting: { fontSize: 7.5, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#475569', fontFamily: 'Arial' } },
          { id: 'rep-refdoc', type: 'text', x: 19, y: 64.5, width: 82, height: 4, content: 'Dr: {refDoctor}', section: 'content', formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'italic', textDecoration: 'none', textAlign: 'left', color: '#64748B', fontFamily: 'Arial' } },
          // Vertical divider
          { id: 'rep-info-divider-v', type: 'line', x: 104, y: 44, width: 0.5, height: 24, section: 'content', backgroundColor: '#E2E8F0' },
          // Right column — Specimen / Bill
          { id: 'rep-specimen-label', type: 'text', x: 108, y: 44, width: 83, height: 3.5, content: 'SPECIMEN INFO', section: 'content', formatting: { fontSize: 7, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#64748B', fontFamily: 'Arial' } },
          { id: 'rep-bill-no', type: 'text', x: 108, y: 48.5, width: 83, height: 4.5, dynamicField: 'billNo', content: 'Bill: {billNo}', section: 'content', formatting: { fontSize: 8.5, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#0F766E', fontFamily: 'monospace' } },
          { id: 'rep-lab-no', type: 'text', x: 108, y: 54, width: 83, height: 4, content: 'Lab: {labNo}', section: 'content', formatting: { fontSize: 7.5, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#475569', fontFamily: 'monospace' } },
          { id: 'rep-collected', type: 'text', x: 108, y: 59, width: 83, height: 4, content: 'Collected: {collectedDate}', section: 'content', formatting: { fontSize: 7.5, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#475569', fontFamily: 'Arial' } },
          { id: 'rep-reported', type: 'text', x: 108, y: 64, width: 83, height: 4, content: 'Reported: {reportDate}', section: 'content', formatting: { fontSize: 7.5, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#475569', fontFamily: 'Arial' } },

          // ── RESULTS SECTION (y: 74–215) ──────────────────────
          { id: 'rep-results-divider', type: 'line', x: 15, y: 74, width: 180, height: 0.5, section: 'content', backgroundColor: '#E2E8F0' },
          { id: 'rep-results-heading', type: 'text', x: 15, y: 76, width: 180, height: 5, content: 'LABORATORY RESULTS', section: 'content', formatting: { fontSize: 9.5, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#0D9488', fontFamily: 'Arial' } },
          { id: 'rep-results-heading-line', type: 'line', x: 15, y: 81.5, width: 180, height: 0.5, section: 'content', backgroundColor: '#CCFBF1' },
          { id: 'rep-results', type: 'text', x: 15, y: 83, width: 180, height: 130, dynamicField: 'resultsTable', content: '{resultsTable}', section: 'content', formatting: { fontSize: 8, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#1E293B', fontFamily: 'Arial' } },

          // ── FOOTER (y: 220–260) ──────────────────────────────
          { id: 'rep-footer-divider', type: 'line', x: 15, y: 222, width: 180, height: 0.5, section: 'footer', backgroundColor: '#CBD5E1' },
          // ── 5 Signatures in one row ─────────────────────────
          { id: 'rep-sig1-line', type: 'line', x: 15, y: 225, width: 33, height: 0.5, section: 'footer', backgroundColor: '#1E293B' },
          { id: 'rep-sig1-label', type: 'text', x: 15, y: 226.5, width: 33, height: 10, dynamicField: 'signature1', section: 'footer', formatting: { fontSize: 6.5, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'center', color: '#475569', fontFamily: 'Arial' } },
          { id: 'rep-sig2-line', type: 'line', x: 52, y: 225, width: 33, height: 0.5, section: 'footer', backgroundColor: '#1E293B' },
          { id: 'rep-sig2-label', type: 'text', x: 52, y: 226.5, width: 33, height: 10, dynamicField: 'signature2', section: 'footer', formatting: { fontSize: 6.5, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'center', color: '#475569', fontFamily: 'Arial' } },
          { id: 'rep-sig3-line', type: 'line', x: 89, y: 225, width: 33, height: 0.5, section: 'footer', backgroundColor: '#1E293B' },
          { id: 'rep-sig3-label', type: 'text', x: 89, y: 226.5, width: 33, height: 10, dynamicField: 'signature3', section: 'footer', formatting: { fontSize: 6.5, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'center', color: '#475569', fontFamily: 'Arial' } },
          { id: 'rep-sig4-line', type: 'line', x: 126, y: 225, width: 33, height: 0.5, section: 'footer', backgroundColor: '#1E293B' },
          { id: 'rep-sig4-label', type: 'text', x: 126, y: 226.5, width: 33, height: 10, dynamicField: 'signature4', section: 'footer', formatting: { fontSize: 6.5, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'center', color: '#475569', fontFamily: 'Arial' } },
          { id: 'rep-sig5-line', type: 'line', x: 163, y: 225, width: 33, height: 0.5, section: 'footer', backgroundColor: '#1E293B' },
          { id: 'rep-sig5-label', type: 'text', x: 163, y: 226.5, width: 33, height: 10, dynamicField: 'signature5', section: 'footer', formatting: { fontSize: 6.5, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'center', color: '#475569', fontFamily: 'Arial' } },
          // ── Footer text ─────────────────────────────────────
          { id: 'rep-footer', type: 'text', x: 15, y: 240, width: 180, height: 8, dynamicField: 'footer', section: 'footer', formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'italic', textDecoration: 'none', textAlign: 'center', color: '#94A3B8', fontFamily: 'Arial' } },
        ],
      };
    }

    // ── Other report types (simpler department-specific) ───────
    if (type === 'report') {
      return {
        pageSize: category === 'half_a4' ? half : a4,
        elements: [
          { id: `${category}-org`, type: 'text', x: 15, y: 15, width: 130, height: 8, dynamicField: 'orgName', formatting: { fontSize: 16, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#0D9488', fontFamily: 'Arial' } },
          { id: `${category}-title`, type: 'text', x: 15, y: 28, width: 180, height: 7, content: `${category.toUpperCase()} REPORT`, formatting: { fontSize: 12, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'underline', textAlign: 'center', color: '#1E293B', fontFamily: 'Arial' } },
          { id: `${category}-patient`, type: 'text', x: 15, y: 42, width: 90, height: 5, dynamicField: 'patientName', formatting: { fontSize: 9, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#1E293B', fontFamily: 'Arial' } },
          { id: `${category}-results`, type: 'text', x: 15, y: 55, width: 180, height: 160, dynamicField: 'resultsTable', content: '{resultsTable}', formatting: { fontSize: 9, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#64748B', fontFamily: 'Arial' } },
        ],
      };
    }

    // ── Rich sticker template ──────────────────────────────────
    if (type === 'sticker' && category === 'default') {
      return {
        pageSize: sticker,
        elements: [
          { id: 'stk-patient-name', type: 'text', x: 3, y: 2, width: 42, height: 6, dynamicField: 'patientName', formatting: { fontSize: 10, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#1E293B', fontFamily: 'Arial' } },
          { id: 'stk-test-name', type: 'text', x: 47, y: 2, width: 20, height: 6, dynamicField: 'testName', formatting: { fontSize: 9, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'right', color: '#0D9488', fontFamily: 'monospace' } },
          { id: 'stk-patient-id', type: 'text', x: 3, y: 9, width: 30, height: 4, dynamicField: 'patientId', formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#475569', fontFamily: 'monospace' } },
          { id: 'stk-age-sex', type: 'text', x: 34, y: 9, width: 20, height: 4, dynamicField: 'ageSex', formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'right', color: '#475569', fontFamily: 'Arial' } },
          { id: 'stk-barcode', type: 'barcode', x: 3, y: 15, width: 64, height: 18, dynamicField: 'labNo' },
          { id: 'stk-labno-text', type: 'text', x: 3, y: 33, width: 64, height: 4, dynamicField: 'labNo', formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'center', color: '#475569', fontFamily: 'monospace' } },
          { id: 'stk-sample-id', type: 'text', x: 3, y: 37, width: 64, height: 3, dynamicField: 'sampleId', formatting: { fontSize: 6, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'center', color: '#64748B', fontFamily: 'monospace' } },
        ],
      };
    }

    // ── Other stickers (large / small_vial) ────────────────────
    return {
      pageSize: category === 'large' ? { width: 100, height: 60, label: 'Large Sticker (100×60mm)' } : sticker,
      elements: [
        { id: `${category}-name`, type: 'text', x: 3, y: 2, width: 50, height: 5, dynamicField: 'patientName', formatting: { fontSize: 8, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#1E293B', fontFamily: 'Arial' } },
        { id: `${category}-barcode`, type: 'barcode', x: 3, y: 12, width: 50, height: 14, dynamicField: 'labNo' },
      ],
    };
  }

  async seedDefaults() {
    const existing = await this.prisma.reportTemplate.count();
    if (existing > 0) return { seeded: false, reason: 'Already have templates' };

    const defaults = [
      // Report templates by department
      { type: 'report', category: 'default', name: 'Default Report', pageSize: 'A4', isDefault: true },
      { type: 'report', category: 'histopathology', name: 'Histopathology Report', pageSize: 'A4' },
      { type: 'report', category: 'microbiology', name: 'Microbiology Report', pageSize: 'A4' },
      { type: 'report', category: 'pathology', name: 'Pathology Report', pageSize: 'A4' },
      { type: 'report', category: 'hematology', name: 'Hematology Report', pageSize: 'A4' },
      { type: 'report', category: 'biochemistry', name: 'Biochemistry Report', pageSize: 'A4' },
      { type: 'report', category: 'serology', name: 'Serology Report', pageSize: 'A4' },
      { type: 'report', category: 'immunology', name: 'Immunology Report', pageSize: 'A4' },
      // Half-page report
      { type: 'report', category: 'half_a4', name: 'Half Page Report', pageSize: 'HALF_A4' },

      // Bill templates
      { type: 'bill', category: 'invoice', name: 'Invoice', isDefault: true },
      { type: 'bill', category: 'advance', name: 'Advance Receipt' },
      { type: 'bill', category: 'receipt', name: 'Payment Receipt' },
      { type: 'bill', category: 'proforma', name: 'Proforma Invoice' },

      // Sticker templates
      { type: 'sticker', category: 'default', name: 'Default Sticker', isDefault: true },
      { type: 'sticker', category: 'large', name: 'Large Sticker' },
      { type: 'sticker', category: 'small_vial', name: 'Small Vial Sticker' },
    ];

    for (const tpl of defaults) {
      await this.prisma.reportTemplate.create({
        data: {
          type: tpl.type,
          category: tpl.category,
          name: tpl.name,
          content: this.buildContent(tpl.type, tpl.category),
          isDefault: tpl.isDefault || false,
          pageSize: tpl.pageSize || 'A4',
        },
      });
    }

    return { seeded: true, count: defaults.length };
  }
}
