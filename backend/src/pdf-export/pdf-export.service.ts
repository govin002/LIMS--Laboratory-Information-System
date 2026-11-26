import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import type {
  TemplateContent,
  TemplateElement,
  TextFormatting,
} from './template-types';

export interface PdfReportData {
  /** Bill item UUIDs covered by this report. Required for print-rule enforcement. */
  billItemIds?: string[];
  patientName?: string;
  ageGender?: string;
  labNo?: string;
  reportNo?: string;
  entryDate?: string;
  refBy?: string;
  sampleType?: string;
  status?: string;
  patientId?: string;
  remarks?: string;
  themeColor?: string;
  reportTitle?: string;
  letterheadEnabled?: boolean;
  letterheadImage?: string | null;
  showFlags?: boolean;
  boldFlags?: boolean;
  showUnit?: boolean;
  showRefRange?: boolean;
  showMethod?: boolean;
  showSerialNum?: boolean;
  // Letterhead sheet fields (match the on-screen preview)
  contactNo?: string;
  collectedDate?: string;
  verifiedDate?: string;
  reportingDate?: string;
  printedBy?: string;
  printedAt?: string;
  footerNote?: string;
  /** Blank space (px @96dpi) reserved above the signature block for
      handwritten comments / endnotes. Converted to pt for the PDF layout. */
  signatureGapPx?: number;
  /** Report content-layout flags (mirrors the frontend reportLayout
      settings). All optional — omitted flags fall back to true/defaults
      so older frontend payloads keep rendering exactly as before. */
  reportLayout?: {
    showAgeSex?: boolean;
    showContactNo?: boolean;
    showCollectedDate?: boolean;
    showVerifiedDate?: boolean;
    showReportingDate?: boolean;
    showPrintedBy?: boolean;
    showFooterNote?: boolean;
    showEndMarker?: boolean;
    groupByDepartment?: boolean;
  };
  // Branding from site settings
  orgName?: string;
  orgAddress?: string;
  orgEmail?: string;
  orgPhone?: string;
  signatures?: Array<{
    id: string;
    label: string;
    name?: string;
    role: string;
    regNo: string;
    active: boolean;
    designation?: string;
    roleLabel?: string;
  }>;
  tests?: Array<{
    name: string;
    department?: string;
    method?: string;
    results?: Array<{
      isHeader?: boolean;
      name: string;
      result?: string;
      unit?: string;
      normalRange?: string;
      method?: string;
      flag?: string | null;
    }>;
  }>;
  // Template-based rendering
  template?: TemplateContent;
  templateData?: Record<string, string>;
}

// ─── mm → pt conversion ──────────────────────────────────────
const MM_PER_INCH = 25.4;
const PT_PER_INCH = 72;

// Footer disclaimer shown under the Printed Date/By line (matches preview).
const DEFAULT_FOOTER_NOTE =
  'Note: The results of this test should be interpreted together with other laboratory ' +
  "findings and the patient's clinical condition. This report is for clinical guidance " +
  'only and not for legal purpose.';
function mmToPt(mm: number): number {
  return (mm * PT_PER_INCH) / MM_PER_INCH;
}

// ─── Font family mapping ─────────────────────────────────────
function pdfFont(family?: string, weight?: string, style?: string): string {
  const f = (family || 'Arial').toLowerCase();
  const w = weight || 'normal';
  const s = style || 'normal';
  if (f.includes('times'))
    return s === 'italic'
      ? 'Times-Italic'
      : w === 'bold'
        ? 'Times-Bold'
        : 'Times-Roman';
  if (f.includes('courier'))
    return s === 'italic'
      ? 'Courier-Oblique'
      : w === 'bold'
        ? 'Courier-Bold'
        : 'Courier';
  // Default to Helvetica
  if (s === 'italic' && w === 'bold') return 'Helvetica-BoldOblique';
  if (s === 'italic') return 'Helvetica-Oblique';
  if (w === 'bold') return 'Helvetica-Bold';
  return 'Helvetica';
}

@Injectable()
export class PdfExportService {
  generateReport(data: PdfReportData): Promise<Buffer> {
    // ═══ If a template is provided, render using the template ═══
    if (data.template && data.templateData) {
      return this.generateFromTemplate(data.template, data.templateData, data);
    }

    // ═══ Otherwise, use the hardcoded layout (legacy) ═══
    return this.generateHardcoded(data);
  }

  // ─── Template-based PDF generation ───────────────────────────
  private generateFromTemplate(
    template: TemplateContent,
    templateData: Record<string, string>,
    data: PdfReportData,
  ): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const pageW = mmToPt(template.pageSize.width);
      const pageH = mmToPt(template.pageSize.height);

      const doc = new PDFDocument({
        size: [pageW, pageH],
        margins: { top: 0, bottom: 0, left: 0, right: 0 },
        info: {
          Title: data.reportTitle || 'Pathology Report',
          Author: 'LIS',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err) => reject(err));

      const renderPage = (startIdx: number): number => {
        let currentY = 0;
        let i = startIdx;

        while (i < template.elements.length) {
          const el = template.elements[i];
          const elBottom = mmToPt(el.y + el.height);

          // If element doesn't fit on current page, add a new page
          if (elBottom > pageH - 20 && currentY > 10) {
            // We've gone past the page — elements above this should be on current page,
            // but this one and subsequent go on next page. This logic is simplified;
            // for a complete implementation, we'd need to split elements across pages.
            doc.addPage();
            currentY = 0;
            i++;
            continue;
          }

          this.renderElement(doc, el, templateData);
          currentY = elBottom;
          i++;
        }

        return i;
      };

      // Render all elements, adding pages as needed
      renderPage(0);

      doc.end();
    });
  }

  // ─── Render a single template element ───────────────────────
  private renderElement(
    doc: PDFKit.PDFDocument,
    el: TemplateElement,
    data: Record<string, string>,
  ): void {
    const x = mmToPt(el.x);
    const y = mmToPt(el.y);
    const w = mmToPt(el.width);
    const h = mmToPt(el.height);

    // Resolve content
    let content = el.content || '';
    if (el.dynamicField && data[el.dynamicField] !== undefined) {
      content = data[el.dynamicField] || '';
    }
    // Resolve {placeholder} patterns in content
    if (content && !el.dynamicField) {
      content = content.replace(
        /\{(\w+)\}/g,
        (_, key: string) => data[key] || `{${key}}`,
      );
    }

    // Skip hidden / empty elements
    if (el.isHidden) return;
    if (el.hideWhenEmpty && !content) return;

    const fmt = el.formatting;

    switch (el.type) {
      case 'text':
      case undefined:
        this.renderTextElement(doc, el, content, fmt, x, y, w, h);
        break;
      case 'line':
        doc
          .rect(x, y, w, h)
          .fillColor(el.backgroundColor || '#CBD5E1')
          .fill();
        break;
      case 'rectangle':
        this.renderRectangle(doc, el, x, y, w, h);
        break;
      case 'image':
        this.renderImage(doc, el, content, x, y, w, h);
        break;
      case 'signature':
        this.renderSignature(doc, el, content, fmt, x, y, w, h, data);
        break;
      case 'chart':
        // Chart elements are complex SVG — skip for PDF
        break;
      case 'barcode':
      case 'qr':
        // Barcode/QR require external lib — skip for now
        break;
      case 'table':
        // Table elements are for invoices — simplified text fallback
        if (content) {
          doc.fontSize(8).font('Helvetica').fillColor('#1E293B');
          doc.text(content, x + 2, y + 2, { width: w - 4 });
        }
        break;
    }
  }

  // ─── Text element ────────────────────────────────────────────
  private renderTextElement(
    doc: PDFKit.PDFDocument,
    el: TemplateElement,
    content: string,
    fmt: TextFormatting | undefined,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    // Special handling for resultsTable
    if (el.dynamicField === 'resultsTable' && content) {
      this.renderResultsTable(doc, content, x, y, w, h, el);
      return;
    }

    if (!content) return;

    const fontSize = fmt?.fontSize || 10;
    const color = fmt?.color || '#1E293B';
    const align = fmt?.textAlign || 'left';
    const font = pdfFont(fmt?.fontFamily, fmt?.fontWeight, fmt?.fontStyle);

    doc.fontSize(fontSize).font(font).fillColor(color);

    // Handle underline
    if (fmt?.textDecoration === 'underline') {
      doc.text(content, x, y, { width: w, align, underline: true });
    } else {
      doc.text(content, x, y, { width: w, align });
    }
  }

  // ─── Results Table (TSV → PDF table) ────────────────────────
  private renderResultsTable(
    doc: PDFKit.PDFDocument,
    tsv: string,
    x: number,
    y: number,
    w: number,
    h: number,
    el: TemplateElement,
  ): void {
    const rows = tsv
      .split('\n')
      .filter(Boolean)
      .map((l) => l.split('\t'));
    if (rows.length === 0) return;

    const resultsColumns = el.resultsColumns || {};
    const showFlags = resultsColumns.flag !== false;
    const showUnit = resultsColumns.unit !== false;
    const showRefRange = resultsColumns.refRange !== false;
    const showMethod = resultsColumns.method !== false;

    // Column widths
    let colCount = 2; // name + result
    if (showFlags) colCount++;
    if (showUnit) colCount++;
    if (showRefRange) colCount++;
    if (showMethod) colCount++;

    // Use resultsColumns to determine which columns to show
    // Default: all columns visible
    const headerTexts: string[] = ['Parameter', 'Result'];
    if (showFlags) headerTexts.push('Flag');
    if (showUnit) headerTexts.push('Unit');
    if (showRefRange) headerTexts.push('Biol. Ref. Range');
    if (showMethod) headerTexts.push('Method');

    const colW = w / colCount;
    const rowH = Math.max(13, Math.min(h / rows.length, 16));
    const headerH = 14;
    const fontSize = Math.min(7, Math.max(5.5, rowH * 0.6));

    let currentY = y;

    // Helper to check page space
    const needNewPage = (needH: number) => {
      if (currentY + needH > doc.page.height - 20) {
        doc.addPage();
        currentY = doc.page.margins.top;
        return true;
      }
      return false;
    };

    // Check if we need to split the table across pages
    // If the table is taller than remaining space, we need a new page
    if (currentY + headerH + rows.length * rowH > doc.page.height - 20) {
      // This element won't fit on the current page — for now render what fits
      // Full page-break handling is complex; we render what fits
    }

    // Draw header
    doc.rect(x, currentY, w, headerH).fillColor('#F1F5F9').fill();

    for (let ci = 0; ci < colCount; ci++) {
      const cx = x + ci * colW;
      doc.fontSize(fontSize).font('Helvetica-Bold').fillColor('#475569');
      doc.text(headerTexts[ci] || '', cx + 2, currentY + 3, {
        width: colW - 4,
        align: 'center',
      });
      if (ci < colCount - 1) {
        doc
          .moveTo(cx + colW, currentY)
          .lineTo(cx + colW, currentY + headerH)
          .strokeColor('#CBD5E1')
          .stroke();
      }
    }
    doc
      .moveTo(x, currentY + headerH)
      .lineTo(x + w, currentY + headerH)
      .strokeColor('#334155')
      .stroke();
    currentY += headerH;

    // Draw data rows
    let dataRowNum = 1;
    for (const cols of rows) {
      const isGroupHeader = cols.length < 2;
      if (isGroupHeader) {
        dataRowNum = 1;
        if (needNewPage(18)) {
          /* continue on new page */
        }
        doc.rect(x, currentY, w, 16).fillColor('#F0FDFA').fill();
        doc.fontSize(fontSize).font('Helvetica-Bold').fillColor('#1E3A5F');
        doc.text(cols[0] || '', x + 4, currentY + 3, { width: w - 8 });
        doc
          .moveTo(x, currentY + 16)
          .lineTo(x + w, currentY + 16)
          .strokeColor('#CCFBF1')
          .stroke();
        currentY += 18;
        continue;
      }

      if (needNewPage(rowH)) {
        /* continue on new page */
      }

      const name = cols[0] || '';
      const value = cols[1] || '';
      const range = cols[2] || '';
      const unit = cols[3] || '-';
      const method = cols[4] || '-';

      const isEven = dataRowNum % 2 === 0;
      const flagStatus = this.getFlag(value, range);
      const isAbnormal = flagStatus === 'HIGH' || flagStatus === 'LOW';

      // Row background
      doc
        .rect(x, currentY, w, rowH)
        .fillColor(isEven ? '#FFFFFF' : '#F8FAFC')
        .fill();

      let ci = 0;

      // Parameter
      doc.fontSize(fontSize).font('Helvetica-Bold').fillColor('#1E293B');
      doc.text(name, x + 2 + ci * colW, currentY + 2, { width: colW - 4 });
      ci++;

      // Result
      doc
        .fontSize(fontSize)
        .font('Helvetica')
        .fillColor(isAbnormal ? '#BE123C' : '#1E293B');
      doc.text(value, x + 2 + ci * colW, currentY + 2, {
        width: colW - 4,
        align: 'center',
      });
      ci++;

      if (showFlags) {
        const flagText = isAbnormal
          ? flagStatus === 'HIGH'
            ? '↑ HIGH'
            : '↓ LOW'
          : '-';
        const flagColor = isAbnormal ? '#BE123C' : '#94A3B8';
        doc.fontSize(fontSize).font('Helvetica-Bold').fillColor(flagColor);
        doc.text(flagText, x + 2 + ci * colW, currentY + 2, {
          width: colW - 4,
          align: 'center',
        });
        ci++;
      }

      if (showUnit) {
        doc.fontSize(fontSize).font('Helvetica').fillColor('#64748B');
        doc.text(unit, x + 2 + ci * colW, currentY + 2, {
          width: colW - 4,
          align: 'center',
        });
        ci++;
      }

      if (showRefRange) {
        doc.fontSize(fontSize).font('Helvetica').fillColor('#64748B');
        doc.text(range || '-', x + 2 + ci * colW, currentY + 2, {
          width: colW - 4,
          align: 'center',
        });
        ci++;
      }

      if (showMethod) {
        doc.fontSize(fontSize).font('Helvetica').fillColor('#64748B');
        doc.text(method, x + 2 + ci * colW, currentY + 2, {
          width: colW - 4,
          align: 'center',
        });
        ci++;
      }

      // Row bottom border
      doc
        .moveTo(x, currentY + rowH)
        .lineTo(x + w, currentY + rowH)
        .strokeColor('#E2E8F0')
        .stroke();
      doc
        .moveTo(x, currentY)
        .lineTo(x, currentY + rowH)
        .strokeColor('#E2E8F0')
        .stroke();
      doc
        .moveTo(x + w, currentY)
        .lineTo(x + w, currentY + rowH)
        .strokeColor('#E2E8F0')
        .stroke();

      currentY += rowH;
      dataRowNum++;
    }

    // Table bottom border
    doc
      .moveTo(x, currentY)
      .lineTo(x + w, currentY)
      .strokeColor('#CBD5E1')
      .stroke();
  }

  // ─── Rectangle element ───────────────────────────────────────
  private renderRectangle(
    doc: PDFKit.PDFDocument,
    el: TemplateElement,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    if (el.backgroundColor) {
      doc.rect(x, y, w, h).fillColor(el.backgroundColor).fill();
    }
    if (el.borderColor && el.borderWidth) {
      doc
        .rect(x, y, w, h)
        .lineWidth(el.borderWidth)
        .strokeColor(el.borderColor)
        .stroke();
    }
  }

  // ─── Image element ──────────────────────────────────────────
  private renderImage(
    doc: PDFKit.PDFDocument,
    el: TemplateElement,
    srcOrContent: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    const src = el.imageSrc || srcOrContent;
    if (!src) return;

    try {
      // Support both URL and base64 data
      if (src.startsWith('data:') || src.startsWith('http')) {
        doc.image(src, x, y, {
          width: w,
          height: h,
          fit: [w, h],
          align: 'center',
          valign: 'center',
        });
      }
    } catch {
      // Image failed to load — skip
    }
  }

  // ─── Signature element ───────────────────────────────────────
  private renderSignature(
    doc: PDFKit.PDFDocument,
    el: TemplateElement,
    content: string,
    fmt: TextFormatting | undefined,
    x: number,
    y: number,
    w: number,
    h: number,
    data: Record<string, string>,
  ): void {
    // Check for signature image
    const sigNumMatch = el.dynamicField?.match(/^signature(\d+)$/);
    const sigImgKey = sigNumMatch ? `sigImg${sigNumMatch[1]}` : null;
    const sigImgSrc = sigImgKey && data[sigImgKey] ? data[sigImgKey] : null;

    if (sigImgSrc) {
      try {
        doc.image(sigImgSrc, x + 4, y + 2, {
          width: w - 8,
          height: h - 6,
          fit: [w - 8, h - 6],
          align: 'center',
          valign: 'center',
        });
        return;
      } catch {
        /* fall through to text */
      }
    }

    // Text fallback
    if (!content) return;
    const fontSize = fmt?.fontSize || 14;
    const color = fmt?.color || '#000000';
    const font = pdfFont('Brush Script MT', fmt?.fontWeight, 'italic');
    doc.fontSize(fontSize).font(font).fillColor(color);
    doc.text(content, x + 4, y + 4, {
      width: w - 8,
      align: (fmt?.textAlign || 'left') as
        | 'left'
        | 'center'
        | 'right'
        | 'justify',
    });

    // Decorative underline
    doc
      .moveTo(x + 4, y + h - 4)
      .lineTo(x + w * 0.6, y + h - 4)
      .lineWidth(1)
      .strokeColor(color)
      .opacity(0.3)
      .stroke()
      .opacity(1);
  }

  // ─── Flag computation (simple) ───────────────────────────────
  private getFlag(value: string, range: string): string {
    if (!value || !range) return '';
    const num = parseFloat(value);
    if (isNaN(num)) return '';
    const match = range.match(/^([\d.]+)\s*-\s*([\d.]+)$/);
    if (match) {
      const low = parseFloat(match[1]);
      const high = parseFloat(match[2]);
      if (num < low) return 'LOW';
      if (num > high) return 'HIGH';
    }
    return '';
  }

  // ═════════════════════════════════════════════════════════════
  // LETTERHEAD SHEET LAYOUT (matches the on-screen preview)
  // ═════════════════════════════════════════════════════════════

  /**
   * Mirror of the frontend `getDepartmentName` in
   * `frontend/src/lib/reportHelpers.tsx` — keep both in sync so the PDF
   * groups tests under the same section headings as the on-screen preview.
   */
  private departmentName(testName = ''): string {
    const name = String(testName).toUpperCase().trim();
    if (
      /(CBC|HAEMATOLOGY|HEMATOLOGY|BLOOD COUNT|HEMOGRAM|ESR|BLOOD GROUP|PBF|PERIPHERAL|EOSINOPHIL|RETICULOCYTE|PT\/INR|APTT|COAGULATION|BLEEDING|CLOTTING|PLATELET|HEMOGLOBIN)/.test(
        name,
      )
    )
      return 'HAEMATOLOGY';
    if (
      /(LFT|LIVER|KFT|RENAL|KIDNEY|LIPID|BIOCHEMISTRY|SUGAR|GLUCOSE|HBA1C|UREA|CREATININE|ELECTROLYTE|CHOLESTEROL|TRIGLYCERIDE|AMYLASE|LIPASE|LDH|BILIRUBIN|SGOT|SGPT|CALCIUM|URIC|PROTEIN|ALBUMIN)/.test(
        name,
      )
    )
      return 'BIOCHEMISTRY';
    if (/(URINE|STOOL|SEMEN|PATHOLOGY|FLUID|SPUTUM|CSF)/.test(name))
      return 'CLINICAL PATHOLOGY';
    if (
      /(THYROID|T3|T4|TSH|SEROLOGY|IMMUNOLOGY|HBSAG|HIV|HCV|DENGUE|WIDAL|CRP|RA FACTOR|ASO|VITAMIN|FERRITIN|HORMONE|PSA|TYPHOID|MALARIA)/.test(
        name,
      )
    )
      return 'IMMUNOLOGY & SEROLOGY';
    if (/(CULTURE|MICROBIOLOGY|STAIN|AFB|GRAM|SWAB)/.test(name))
      return 'MICROBIOLOGY';
    if (/(HISTO|CYTO|PAP|FNAC|BIOPSY)/.test(name))
      return 'HISTOPATHOLOGY & CYTOLOGY';
    return 'PATHOLOGY';
  }

  /**
   * Build the results-table column list (label / width / alignment) honoring
   * the Print Settings toggles. Fixed columns keep their widths and the Test
   * column absorbs whatever remains. Public for unit testing — the Test column
   * is located by label because its index is 0 without the serial column and
   * 1 with it.
   */
  buildResultColumns(
    pageWidth: number,
    opts: {
      showSerialNum: boolean;
      showUnit: boolean;
      showRefRange: boolean;
      showMethod: boolean;
    },
  ): Array<{ label: string; w: number; align: 'left' | 'center' }> {
    const columns: Array<{
      label: string;
      w: number;
      align: 'left' | 'center';
    }> = [];
    if (opts.showSerialNum)
      columns.push({ label: '#', w: 20, align: 'center' });
    columns.push({ label: 'Test', w: 0, align: 'left' });
    columns.push({ label: 'Result', w: 62, align: 'center' });
    if (opts.showUnit) columns.push({ label: 'Unit', w: 52, align: 'center' });
    if (opts.showRefRange)
      columns.push({ label: 'Bio-Reference Range', w: 92, align: 'center' });
    if (opts.showMethod)
      columns.push({ label: 'Method', w: 72, align: 'center' });

    const fixedW = columns.reduce((s, c) => s + c.w, 0);
    const testIdx = columns.findIndex((c) => c.label === 'Test');
    columns[testIdx] = { ...columns[testIdx], w: pageWidth - fixedW };
    return columns;
  }

  private generateHardcoded(data: PdfReportData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const themeColor = data.themeColor || '#1E3A5F';
      const doc = new PDFDocument({
        size: 'A4',
        margins: { top: 40, bottom: 40, left: 40, right: 40 },
        info: {
          Title: data.reportTitle || 'Laboratory Report',
          Author: 'LIS',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err) => reject(err));

      const pageWidth =
        doc.page.width - doc.page.margins.left - doc.page.margins.right;
      const leftMargin = doc.page.margins.left;
      const bottomLimit = doc.page.height - doc.page.margins.bottom;
      let y = leftMargin;

      // Page-break helper: reserves room, otherwise new page + redraw header.
      const ensureSpace = (need: number) => {
        if (y + need > bottomLimit - 30) {
          addFooterNote();
          doc.addPage();
          drawHeaderBand();
        }
      };

      // ── Header: letterhead image or org band ──────────────────
      const drawHeaderBand = () => {
        if (data.letterheadEnabled === false) {
          y = doc.page.margins.top + 10;
          return;
        }
        if (data.letterheadImage) {
          try {
            doc.image(data.letterheadImage, 0, 0, {
              width: doc.page.width,
              height: 78,
              fit: [doc.page.width, 78],
              align: 'center',
              valign: 'center',
            });
            y = 88;
            return;
          } catch {
            /* fall through to the org band */
          }
        }
        const orgName = data.orgName || 'LABORATORY';
        const subtitleParts: string[] = [];
        if (data.orgAddress) subtitleParts.push(data.orgAddress);
        if (data.orgPhone) subtitleParts.push(`Tel: ${data.orgPhone}`);
        if (data.orgEmail) subtitleParts.push(data.orgEmail);
        doc.rect(0, 0, doc.page.width, 68).fillColor('#FFFFFF').fill();
        doc.rect(0, 66, doc.page.width, 2).fillColor(themeColor).fill();
        doc.fillColor(themeColor);
        doc.fontSize(16).font('Helvetica-Bold');
        doc.text(orgName, leftMargin, 12, {
          width: pageWidth,
          align: 'center',
        });
        if (subtitleParts.length > 0) {
          doc.fontSize(8).font('Helvetica');
          doc.text(subtitleParts.join('  •  '), leftMargin, 38, {
            width: pageWidth,
            align: 'center',
          });
        }
        y = 76;
      };

      // Small marker on intermediate page breaks (not the final footer).
      // Suppressed by reportLayout.showEndMarker = false.
      const layout = data.reportLayout || {};
      const flag = (v: boolean | undefined, dflt = true) => v ?? dflt;
      const addFooterNote = () => {
        if (!flag(layout.showEndMarker)) return;
        const footerY = doc.page.height - doc.page.margins.bottom - 14;
        doc.fontSize(7).fillColor('#94A3B8').font('Helvetica');
        doc.text('*** End of Laboratory Report ***', leftMargin, footerY, {
          width: pageWidth,
          align: 'center',
        });
      };

      drawHeaderBand();

      // ── Patient info grid (2 label/value pairs per row) ─────────
      // reportLayout flags blank out disabled fields; fully-empty rows are
      // dropped so the grid stays balanced (mirrors the on-screen sheet).
      const drawPatientInfo = () => {
        const collected = flag(layout.showCollectedDate)
          ? data.collectedDate || data.entryDate || ''
          : '';
        const verified = flag(layout.showVerifiedDate)
          ? data.verifiedDate || ''
          : '';
        const reporting = flag(layout.showReportingDate)
          ? data.reportingDate || data.entryDate || ''
          : '';
        const ageSex = flag(layout.showAgeSex) ? data.ageGender || '' : '';
        const contact = flag(layout.showContactNo) ? data.contactNo || '' : '';
        const allPairs: Array<[string, string, string, string]> = [
          ['Patient ID', data.patientId || '', 'Lab Number', data.labNo || ''],
          ['Patient Name', data.patientName || '', 'Collected Date', collected],
          ['Age/Sex', ageSex, 'Verified Date', verified],
          ['Contact No', contact, 'Reporting Date', reporting],
        ];
        const pairs = allPairs.filter(([, v1, , v2]) => v1 || v2);
        const rowH = 16;
        const colW = pageWidth / 2;
        const labelW = 80;
        for (const [l1, v1, l2, v2] of pairs) {
          ensureSpace(rowH);
          const drawPair = (lx: number, label: string, value: string) => {
            doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#64748B');
            doc.text(`${label}:`, lx, y + 4, { width: labelW });
            doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#111827');
            doc.text(value || ' ', lx + labelW + 2, y + 4, {
              width: colW - labelW - 6,
            });
          };
          drawPair(leftMargin, l1, v1);
          drawPair(leftMargin + colW, l2, v2);
          y += rowH;
        }
        doc
          .moveTo(leftMargin, y)
          .lineTo(leftMargin + pageWidth, y)
          .strokeColor('#CBD5E1')
          .stroke();
        y += 8;
      };

      drawPatientInfo();

      // ── Group tests by department (same headings as the preview) ──
      // When groupByDepartment is off, tests flow under a single anonymous
      // group and the heading block is skipped below.
      const tests = data.tests || [];
      const deptMap = new Map<string, typeof tests>();
      if (flag(layout.groupByDepartment)) {
        for (const t of tests) {
          const dept =
            (t.department || this.departmentName(t.name))
              .toUpperCase()
              .replace(/ REPORT$/, '')
              .trim() || 'PATHOLOGY';
          if (!deptMap.has(dept)) deptMap.set(dept, []);
          deptMap.get(dept)!.push(t);
        }
      } else if (tests.length > 0) {
        deptMap.set('', tests);
      }

      for (const [deptName, deptTests] of deptMap) {
        const hasFilled = deptTests.some((t) =>
          (t.results || []).some((r) => !r.isHeader && r.result),
        );
        if (!hasFilled) continue;

        if (deptName) {
          ensureSpace(30);
          doc.font('Helvetica-Bold').fontSize(11).fillColor('#111827');
          doc.text(deptName.toUpperCase(), leftMargin, y, {
            width: pageWidth,
            align: 'center',
          });
          y = doc.y + 4;
          doc
            .moveTo(leftMargin, y)
            .lineTo(leftMargin + pageWidth, y)
            .strokeColor('#CBD5E1')
            .stroke();
          y += 4;
        }

        for (const test of deptTests) {
          // Only list parameters that have an entered value (or group
          // headers) — un-entered parameters are ignored on the sheet.
          const results = (test.results || []).filter(
            (r) => r.isHeader || r.result,
          );
          if (results.length === 0) continue;

          // Test name group row (e.g. "RENAL FUNCTION TEST (RFT)")
          ensureSpace(22);
          doc.rect(leftMargin, y, pageWidth, 17).fillColor('#F0FDFA').fill();
          doc.rect(leftMargin, y, 4, 17).fillColor('#14B8A6').fill();
          doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#134E4A');
          doc.text(String(test.name).toUpperCase(), leftMargin + 8, y + 5, {
            width: pageWidth - 16,
          });
          y += 19;

          // Column layout: fixed widths for the fixed columns, and the Test
          // column absorbs whatever is left. Honors the Print Settings toggles
          // (showUnit / showRefRange / showMethod / showSerialNum); flags are
          // rendered as inline (H)/(L) suffixes controlled by showFlags.
          const showSerialNum = data.showSerialNum === true;
          const showUnit = data.showUnit !== false;
          const showRefRange = data.showRefRange !== false;
          const showMethod = data.showMethod !== false;

          const columns = this.buildResultColumns(pageWidth, {
            showSerialNum,
            showUnit,
            showRefRange,
            showMethod,
          });
          const widths = columns.map((c) => c.w);
          const headerH = 17;

          ensureSpace(headerH + 6);
          const hx: number[] = [];
          let xPos = leftMargin;
          for (let i = 0; i < widths.length; i++) {
            hx.push(xPos);
            xPos += widths[i];
          }
          doc
            .rect(leftMargin, y, pageWidth, headerH)
            .fillColor('#F1F5F9')
            .fill();
          doc.font('Helvetica-Bold').fontSize(7).fillColor('#475569');
          for (let i = 0; i < columns.length; i++) {
            doc.text(columns[i].label, hx[i] + 2, y + 5, {
              width: widths[i] - 4,
              align: columns[i].align,
            });
            doc
              .moveTo(hx[i] + widths[i], y)
              .lineTo(hx[i] + widths[i], y + headerH)
              .strokeColor('#CBD5E1')
              .stroke();
          }
          doc
            .moveTo(leftMargin, y + headerH)
            .lineTo(leftMargin + pageWidth, y + headerH)
            .strokeColor('#334155')
            .stroke();
          y += headerH;

          // Data rows with inline (H)/(L) flags
          let rowNum = 0;
          for (const res of results) {
            if (res.isHeader) {
              ensureSpace(18);
              doc
                .rect(leftMargin, y, pageWidth, 16)
                .fillColor('#F8FAFC')
                .fill();
              doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#1E3A5F');
              doc.text(String(res.name).toUpperCase(), leftMargin + 4, y + 4, {
                width: pageWidth - 8,
              });
              y += 18;
              continue;
            }
            const rowH2 = 15;
            ensureSpace(rowH2);
            const flag = this.getFlag(res.result || '', res.normalRange || '');
            const flagSuffix =
              data.showFlags === false
                ? ''
                : flag === 'HIGH'
                  ? ' (H)'
                  : flag === 'LOW'
                    ? ' (L)'
                    : '';
            const isAbnormal = flag === 'HIGH' || flag === 'LOW';
            if (rowNum % 2 === 1) {
              doc
                .rect(leftMargin, y, pageWidth, rowH2)
                .fillColor('#F8FAFC')
                .fill();
            }
            let ci = 0;
            if (showSerialNum) {
              doc.font('Helvetica-Bold').fontSize(7).fillColor('#94A3B8');
              doc.text(String(rowNum + 1), hx[ci] + 3, y + 3, {
                width: widths[ci] - 6,
                align: 'center',
              });
              ci++;
            }
            doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#1E293B');
            doc.text(res.name || '', hx[ci] + 3, y + 3, {
              width: widths[ci] - 6,
            });
            ci++;
            doc
              .font('Helvetica')
              .fontSize(7.5)
              .fillColor(isAbnormal ? '#BE123C' : '#111827');
            doc.text(`${res.result || ''}${flagSuffix}`, hx[ci] + 3, y + 3, {
              width: widths[ci] - 6,
              align: 'center',
            });
            ci++;
            if (showUnit) {
              doc.fillColor('#475569');
              doc.text(res.unit || '-', hx[ci] + 3, y + 3, {
                width: widths[ci] - 6,
                align: 'center',
              });
              ci++;
            }
            if (showRefRange) {
              doc.fillColor('#475569');
              doc.text(res.normalRange || '-', hx[ci] + 3, y + 3, {
                width: widths[ci] - 6,
                align: 'center',
              });
              ci++;
            }
            if (showMethod) {
              doc
                .fontSize(7)
                .text(res.method || test.method || '-', hx[ci] + 3, y + 3, {
                  width: widths[ci] - 6,
                  align: 'center',
                });
              ci++;
            }
            doc
              .moveTo(leftMargin, y + rowH2)
              .lineTo(leftMargin + pageWidth, y + rowH2)
              .strokeColor('#E2E8F0')
              .stroke();
            y += rowH2;
            rowNum++;
          }
          doc
            .moveTo(leftMargin, y)
            .lineTo(leftMargin + pageWidth, y)
            .strokeColor('#CBD5E1')
            .stroke();
          y += 8;
        }
      }

      // ── Pathologist remarks (only when present) ────────────────
      if (data.remarks) {
        ensureSpace(40);
        doc
          .roundedRect(leftMargin, y, pageWidth, 26, 2)
          .fillColor('#F8FAFC')
          .fill();
        doc.font('Helvetica-Bold').fontSize(7).fillColor(themeColor);
        doc.text('Pathologist Remarks:', leftMargin + 6, y + 4, {
          width: pageWidth - 12,
        });
        doc.font('Helvetica').fontSize(8).fillColor('#1E293B');
        doc.text(data.remarks, leftMargin + 6, y + 14, {
          width: pageWidth - 12,
        });
        y += 32;
      }

      // ── Blank gap above the signatures: reserved space for handwritten
      // comments / endnotes (matches the on-screen sheet; px @96dpi → pt).
      const signatureGapPt = data.signatureGapPx
        ? data.signatureGapPx * 0.75
        : 0;
      if (signatureGapPt > 0) {
        ensureSpace(signatureGapPt);
        y += signatureGapPt;
      }

      // ── Signature blocks (name / designation / role / NHPC No.) ──
      const activeSignatures = (data.signatures || []).filter((s) => s.active);
      if (activeSignatures.length > 0) {
        ensureSpace(70);
        // (No separator line above the signature block — blank comments/endnotes
        // space now separates the results from the signature area.)
        y += 10;
        const sigWidth = pageWidth / activeSignatures.length;
        for (let i = 0; i < activeSignatures.length; i++) {
          const sig = activeSignatures[i];
          const sx = leftMargin + sigWidth * i;
          const blockW = sigWidth - 12;
          const lineY = y + 12;
          doc
            .moveTo(sx + 6, lineY)
            .lineTo(sx + sigWidth - 6, lineY)
            .strokeColor('#94A3B8')
            .stroke();
          let ty = lineY + 4;
          const drawLine = (
            text: string,
            size: number,
            weight: string,
            color: string,
          ) => {
            if (!text) return;
            doc.font(weight).fontSize(size).fillColor(color);
            doc.text(text, sx + 6, ty, { width: blockW, align: 'center' });
            ty += size + 2;
          };
          const designation = sig.designation || sig.role || '';
          drawLine(sig.label || sig.name || '', 9, 'Helvetica-Bold', '#111827');
          drawLine(designation, 7.5, 'Helvetica-Bold', '#334155');
          if (
            sig.roleLabel &&
            sig.roleLabel.toLowerCase() !== designation.toLowerCase()
          ) {
            drawLine(sig.roleLabel, 7, 'Helvetica', '#334155');
          }
          if (sig.regNo) {
            drawLine(`NHPC No. ${sig.regNo}`, 7, 'Helvetica', '#475569');
          }
        }
        y += 58;
      }

      // ── Final footer: Printed Date / Printed By + note ─────────
      ensureSpace(64);
      doc
        .moveTo(leftMargin, y)
        .lineTo(leftMargin + pageWidth, y)
        .strokeColor('#E2E8F0')
        .stroke();
      y += 10;
      doc.font('Helvetica').fontSize(8.5).fillColor('#475569');
      doc.text(`Printed Date : ${data.printedAt || ''}`, leftMargin, y, {
        width: pageWidth,
        align: 'left',
      });
      if (flag(layout.showPrintedBy)) {
        doc.text(`Printed By : ${data.printedBy || ''}`, leftMargin, y, {
          width: pageWidth,
          align: 'right',
        });
      }
      y += 12;
      const note = data.footerNote || DEFAULT_FOOTER_NOTE;
      if (flag(layout.showFooterNote) && note) {
        doc.font('Helvetica-Oblique').fontSize(7.5).fillColor('#64748B');
        doc.text(note, leftMargin, y, {
          width: pageWidth,
          lineGap: 2,
        });
      }

      doc.end();
    });
  }
}
