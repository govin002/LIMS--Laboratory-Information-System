import { Injectable, Logger } from '@nestjs/common';
// pdfkit exports the constructor as default
import PDFDocument from 'pdfkit';

export interface PdfReportData {
  // Organization
  orgName: string;
  orgAddress: string;
  orgPhone: string;
  orgEmail: string;

  // Patient
  patientName: string;
  ageSex: string;
  labNo: string;
  reportDate: string;
  reportTime: string;

  // Test
  testName: string;
  testMethod: string;
  department: string;

  // Results (parameter rows)
  parameters: Array<{
    name: string;
    value: string;
    unit: string;
    referenceRange: string;
    isHeading: boolean;
  }>;

  // Culture
  cultureFindings: Array<{
    organism: string;
    growth: string;
    colonyCount: string;
    remarks: string;
    astResults: Array<{
      antibiotic: string;
      susceptibility: string;
      micValue: string;
    }>;
  }>;

  // Signatures
  signatures: Array<{
    label: string;
    name: string;
    designation: string;
    nmcNo: string;
    signatureImage?: string;
  }>;

  // Branding images (local file paths or data URLs)
  letterheadImage?: string;
  logoImage?: string;
  footerImage?: string;

  // Watermark
  watermarkUrl?: string;
  /** Local filesystem path for watermark (preferred over HTTP URL) */
  watermarkLocalPath?: string;
}

@Injectable()
export class PdfService {
  private readonly logger = new Logger(PdfService.name);

  /**
   * Generate a lab report PDF in memory.
   * Returns a Buffer of the generated PDF.
   */
  async generateReport(data: PdfReportData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          size: 'A4',
          margin: 50,
          info: {
            Title: `Lab Report - ${data.patientName}`,
            Author: 'LIS',
            Subject: `Laboratory Report - ${data.testName}`,
          },
        });

        const chunks: Buffer[] = [];
        doc.on('data', (chunk: Buffer) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        // ── Watermark (semi-transparent background) ────────────
        const wmSource = data.watermarkLocalPath || data.watermarkUrl;
        if (wmSource) {
          try {
            const pageWidth =
              doc.page.width - doc.page.margins.left - doc.page.margins.right;
            const pageHeight =
              doc.page.height - doc.page.margins.top - doc.page.margins.bottom;
            doc.save();
            doc.opacity(0.08);
            doc.image(
              wmSource,
              doc.page.margins.left + pageWidth * 0.15,
              doc.page.margins.top + pageHeight * 0.15,
              {
                width: pageWidth * 0.7,
                height: pageHeight * 0.7,
                align: 'center',
                valign: 'center',
              },
            );
            doc.restore();
          } catch (wmErr) {
            this.logger.warn(`Failed to add watermark: ${wmErr.message}`);
          }
        }

        // ── Colors ────────────────────────────────────────────
        const primaryColor = '#1E3A5F';
        const darkText = '#1E293B';
        const mutedText = '#64748B';
        const lightBg = '#F1F5F9';
        const borderColor = '#CBD5E1';
        const accentBg = '#F8FAFC';

        // ── Letterhead / Header ──────────────────────────────
        // Prefer letterhead image over text header
        if (data.letterheadImage) {
          try {
            doc.image(data.letterheadImage, 0, 0, {
              width: doc.page.width,
              height: 78,
              fit: [doc.page.width, 78],
              align: 'center',
              valign: 'center',
            });
            doc.y = 88;
          } catch {
            // Letterhead image failed to load — fall back to text header
            if (data.orgName) {
              doc
                .fontSize(18)
                .font('Helvetica-Bold')
                .fillColor(primaryColor)
                .text(data.orgName.toUpperCase(), { align: 'center' });
            }
          }
        } else if (data.logoImage) {
          try {
            doc.image(data.logoImage, doc.page.margins.left, doc.y, {
              height: 50,
              fit: [220, 50],
              align: 'center',
            });
            doc.moveDown(0.5);
            if (data.orgName) {
              doc
                .fontSize(18)
                .font('Helvetica-Bold')
                .fillColor(primaryColor)
                .text(data.orgName.toUpperCase(), { align: 'center' });
            }
          } catch {
            if (data.orgName) {
              doc
                .fontSize(18)
                .font('Helvetica-Bold')
                .fillColor(primaryColor)
                .text(data.orgName.toUpperCase(), { align: 'center' });
            }
          }
        } else if (data.orgName) {
          doc
            .fontSize(18)
            .font('Helvetica-Bold')
            .fillColor(primaryColor)
            .text(data.orgName.toUpperCase(), { align: 'center' });
        }

        const headerInfo = [data.orgAddress, data.orgPhone, data.orgEmail]
          .filter(Boolean)
          .join(' | ');
        if (headerInfo) {
          doc
            .fontSize(8)
            .font('Helvetica')
            .fillColor(mutedText)
            .text(headerInfo, { align: 'center' });
        }

        // Horizontal line
        doc
          .moveTo(50, doc.y + 6)
          .lineTo(545, doc.y + 6)
          .strokeColor(borderColor)
          .lineWidth(1)
          .stroke();
        doc.moveDown(1.5);

        // ── Report Title ───────────────────────────────────────
        doc
          .fontSize(14)
          .font('Helvetica-Bold')
          .fillColor(darkText)
          .text('PATHOLOGY REPORT', { align: 'center' });
        doc.moveDown(0.5);

        // ── Patient Info Table ─────────────────────────────────
        const infoY = doc.y;
        const col1 = 50;
        const col2 = 195;
        const col3 = 320;
        const col4 = 440;
        const rowH = 16;
        const labelW = 90;
        const valueW = 135;

        const drawInfoRow = (
          y: number,
          label1: string,
          value1: string,
          label2: string,
          value2: string,
        ) => {
          // Row background
          doc.rect(col1, y, 495, rowH).fillColor('#FFFFFF').fill();

          // Label 1
          doc
            .rect(col1, y, labelW, rowH)
            .fillColor(accentBg)
            .fill()
            .strokeColor(borderColor)
            .lineWidth(0.5)
            .stroke();

          doc
            .fontSize(7)
            .font('Helvetica-Bold')
            .fillColor(mutedText)
            .text(label1, col1 + 4, y + 4, { width: labelW - 8 });

          // Value 1
          doc
            .fontSize(8)
            .font('Helvetica-Bold')
            .fillColor(darkText)
            .text(value1, col2, y + 4, { width: valueW - 8 });

          // Label 2
          doc
            .rect(col3, y, labelW, rowH)
            .fillColor(accentBg)
            .fill()
            .strokeColor(borderColor)
            .lineWidth(0.5)
            .stroke();

          doc
            .fontSize(7)
            .font('Helvetica-Bold')
            .fillColor(mutedText)
            .text(label2, col3 + 4, y + 4, { width: labelW - 8 });

          // Value 2
          doc
            .fontSize(8)
            .font('Helvetica-Bold')
            .fillColor(darkText)
            .text(value2, col4, y + 4, { width: 105 });
        };

        // Draw border around info table
        const infoTableH = rowH * 3;
        doc
          .rect(col1, infoY, 495, infoTableH)
          .strokeColor(borderColor)
          .lineWidth(1)
          .stroke();

        drawInfoRow(
          infoY,
          'Patient Name',
          data.patientName,
          'Lab ID',
          data.labNo,
        );
        drawInfoRow(
          infoY + rowH,
          'Age / Gender',
          data.ageSex,
          'Report Date',
          data.reportDate,
        );

        // Test row
        const testRowY = infoY + rowH * 2;
        doc
          .rect(col1, testRowY, labelW, rowH)
          .fillColor(accentBg)
          .fill()
          .strokeColor(borderColor)
          .lineWidth(0.5)
          .stroke();

        doc
          .fontSize(7)
          .font('Helvetica-Bold')
          .fillColor(mutedText)
          .text('Test', col1 + 4, testRowY + 4, { width: labelW - 8 });

        doc
          .fontSize(8)
          .font('Helvetica-Bold')
          .fillColor(darkText)
          .text(data.testName, col2, testRowY + 4, { width: 400 });

        doc.y = infoY + infoTableH + 10;

        // ── Results Table ──────────────────────────────────────
        doc
          .fontSize(10)
          .font('Helvetica-Bold')
          .fillColor(primaryColor)
          .text('Test Results', { continued: false });
        doc.moveDown(4);

        const tableTop = doc.y;
        const columns = [
          { x: 50, w: 20, label: '#' },
          { x: 70, w: 120, label: 'Parameter' },
          { x: 190, w: 70, label: 'Result' },
          { x: 260, w: 45, label: 'Unit' },
          { x: 305, w: 100, label: 'Ref. Range' },
          { x: 405, w: 50, label: 'Flag' },
          { x: 455, w: 90, label: 'Method' },
        ];
        const colWidths = columns.map((c) => c.w);
        const totalW = colWidths.reduce((a, b) => a + b, 0);

        // Table header
        doc
          .rect(50, tableTop, totalW, 14)
          .fillColor(lightBg)
          .fill()
          .strokeColor(borderColor)
          .lineWidth(1)
          .stroke();

        for (const col of columns) {
          doc
            .fontSize(6.5)
            .font('Helvetica-Bold')
            .fillColor(mutedText)
            .text(col.label, col.x + 3, tableTop + 3, {
              width: col.w - 6,
              align: col.x === 70 ? 'left' : 'center',
            });
        }

        // Draw vertical lines for table header
        let lineX = 50;
        for (const c of columns) {
          lineX += c.w;
          if (c !== columns[columns.length - 1]) {
            doc
              .moveTo(lineX, tableTop)
              .lineTo(lineX, tableTop + 14)
              .strokeColor(borderColor)
              .lineWidth(0.5)
              .stroke();
          }
        }

        let rowY = tableTop + 14;
        let rowNum = 0;
        const MIN_ROW_H = 14;
        const ROW_PADDING = 6; // top + bottom padding for text

        for (const param of data.parameters) {
          const isHeading = param.isHeading;

          if (isHeading) {
            // Measure heading text height for dynamic row sizing
            const headingH = Math.max(
              MIN_ROW_H,
              doc
                .fontSize(7.5)
                .heightOfString(param.name, { width: totalW - 8 }) +
                ROW_PADDING,
            );

            // Check if we need a new page
            if (rowY + headingH > 720) {
              doc.addPage();
              rowY = 50;
            }

            doc
              .rect(50, rowY, totalW, headingH)
              .fillColor('#F0FDFA')
              .fill()
              .strokeColor('#CCFBF1')
              .lineWidth(0.5)
              .stroke();

            doc
              .fontSize(7.5)
              .font('Helvetica-Bold')
              .fillColor(primaryColor)
              .text(param.name, 54, rowY + 3, { width: totalW - 8 });
            rowY += headingH;
          } else {
            rowNum++;
            const bg = rowNum % 2 === 0 ? '#FFFFFF' : accentBg;

            // Calculate dynamic row height based on the tallest cell content
            const vals = [
              String(rowNum),
              param.name,
              param.value || '-',
              param.unit || '-',
              param.referenceRange || '-',
              '',
              data.testMethod || data.department || '',
            ];

            let maxCellH = MIN_ROW_H;
            for (let ci = 0; ci < columns.length; ci++) {
              const col = columns[ci];
              const cellH = doc.fontSize(7).heightOfString(vals[ci] || '', {
                width: columns[ci].w - 6,
              });
              maxCellH = Math.max(maxCellH, cellH + ROW_PADDING);
            }

            // Check if we need a new page
            if (rowY + maxCellH > 720) {
              doc.addPage();
              rowY = 50;
            }

            doc
              .rect(50, rowY, totalW, maxCellH)
              .fillColor(bg)
              .fill()
              .strokeColor('#E2E8F0')
              .lineWidth(0.5)
              .stroke();

            for (let ci = 0; ci < columns.length; ci++) {
              const col = columns[ci];
              const val = vals[ci] || '';

              doc
                .fontSize(7)
                .font(ci === 1 ? 'Helvetica-Bold' : 'Helvetica')
                .fillColor(ci === 2 && param.value ? '#1E293B' : mutedText)
                .text(val, col.x + 3, rowY + 3, {
                  width: col.w - 6,
                  align: 'center',
                });

              // Draw vertical line
              if (ci < columns.length - 1) {
                doc
                  .moveTo(col.x + col.w, rowY)
                  .lineTo(col.x + col.w, rowY + maxCellH)
                  .strokeColor('#E2E8F0')
                  .lineWidth(0.5)
                  .stroke();
              }
            }
            rowY += maxCellH;
          }
        }

        // Bottom border of results table
        doc
          .moveTo(50, rowY)
          .lineTo(50 + totalW, rowY)
          .strokeColor(borderColor)
          .lineWidth(1)
          .stroke();

        doc.y = rowY + 10;

        // ── Culture / AST ──────────────────────────────────────
        if (data.cultureFindings && data.cultureFindings.length > 0) {
          // Check page break
          if (doc.y > 700) {
            doc.addPage();
          }

          doc
            .fontSize(10)
            .font('Helvetica-Bold')
            .fillColor(primaryColor)
            .text('Culture / Sensitivity');
          doc.moveDown(4);

          for (const cf of data.cultureFindings) {
            const cfStart = doc.y;

            if (cfStart > 700) {
              doc.addPage();
            }

            // Organism box
            doc.roundedRect(50, doc.y, 495, 1, 0).fillColor('#FFFFFF').fill();

            doc
              .fontSize(8.5)
              .font('Helvetica-Bold')
              .fillColor(darkText)
              .text(cf.organism || 'Unknown organism');
            doc.moveDown(2);

            doc
              .fontSize(7.5)
              .font('Helvetica')
              .fillColor(mutedText)
              .text(
                `Growth: ${cf.growth || 'N/A'}  |  Colony: ${cf.colonyCount || 'N/A'}`,
              );
            doc.moveDown(2);

            if (cf.remarks) {
              doc
                .fontSize(7.5)
                .fillColor(mutedText)
                .text(`Remarks: ${cf.remarks}`);
              doc.moveDown(2);
            }

            if (cf.astResults && cf.astResults.length > 0) {
              // AST mini-table
              const astTop = doc.y;
              const astCols = [
                { x: 50, w: 200, label: 'Antibiotic' },
                { x: 250, w: 100, label: 'Sensitivity' },
                { x: 350, w: 100, label: 'MIC' },
              ];
              const astTotalW = astCols.reduce((a, c) => a + c.w, 0);

              // Header
              doc
                .rect(50, astTop, astTotalW, 14)
                .fillColor(lightBg)
                .fill()
                .strokeColor(borderColor)
                .lineWidth(0.5)
                .stroke();

              for (const ac of astCols) {
                doc
                  .fontSize(7)
                  .font('Helvetica-Bold')
                  .fillColor(mutedText)
                  .text(ac.label, ac.x + 3, astTop + 3, {
                    width: ac.w - 6,
                    align: ac.x === 50 ? 'left' : 'center',
                  });
              }

              let astRowY = astTop + 14;
              for (const ast of cf.astResults) {
                if (astRowY > 740) {
                  doc.addPage();
                  astRowY = 50;
                }

                doc
                  .rect(50, astRowY, astTotalW, 14)
                  .fillColor('#FFFFFF')
                  .fill()
                  .strokeColor('#E2E8F0')
                  .lineWidth(0.5)
                  .stroke();

                const susColor =
                  ast.susceptibility === 'SENSITIVE'
                    ? '#065F46'
                    : ast.susceptibility === 'RESISTANT'
                      ? '#BE123C'
                      : '#92400E';

                doc
                  .fontSize(7)
                  .font('Helvetica')
                  .fillColor(darkText)
                  .text(ast.antibiotic || '', 53, astRowY + 3, { width: 197 });

                doc
                  .fontSize(7)
                  .font('Helvetica-Bold')
                  .fillColor(susColor)
                  .text(ast.susceptibility, 253, astRowY + 3, {
                    width: 97,
                    align: 'center',
                  });

                doc
                  .fontSize(7)
                  .font('Helvetica')
                  .fillColor(mutedText)
                  .text(ast.micValue || '-', 353, astRowY + 3, {
                    width: 97,
                    align: 'center',
                  });

                astRowY += 14;
              }

              doc
                .moveTo(50, astRowY)
                .lineTo(50 + astTotalW, astRowY)
                .strokeColor(borderColor)
                .lineWidth(0.5)
                .stroke();

              doc.y = astRowY + 6;
            }

            // Separator between findings
            doc.moveDown(4);
          }
        }

        // ── Signatures ──────────────────────────────────────────
        if (data.signatures && data.signatures.length > 0) {
          if (doc.y > 680) {
            doc.addPage();
          }

          const sigY = doc.y;

          doc
            .moveTo(50, sigY)
            .lineTo(545, sigY)
            .strokeColor(borderColor)
            .lineWidth(1.5)
            .stroke();

          doc.moveDown(6);

          const sigColW = Math.min(150, 495 / data.signatures.length);
          for (let i = 0; i < data.signatures.length; i++) {
            const sig = data.signatures[i];
            const sx = 50 + i * (sigColW + 10);
            let sy = doc.y;

            // Draw signature image if available
            const sigImgH = 30;
            if (sig.signatureImage) {
              try {
                doc.image(sig.signatureImage, sx + sigColW * 0.15, sy, {
                  width: sigColW * 0.7,
                  height: sigImgH,
                  fit: [sigColW * 0.7, sigImgH],
                  align: 'center',
                  valign: 'center',
                });
                sy += sigImgH + 2;
              } catch {
                // Image failed — skip silently
              }
            }

            // Signature line
            doc
              .moveTo(sx + 4, sy + sigImgH)
              .lineTo(sx + sigColW - 4, sy + sigImgH)
              .strokeColor('#94A3B8')
              .lineWidth(0.8)
              .stroke();
            sy += sigImgH + 6;

            doc
              .fontSize(7.5)
              .font('Helvetica-Bold')
              .fillColor(darkText)
              .text(sig.label || '', sx, sy, {
                width: sigColW,
                align: 'center',
              });

            doc
              .fontSize(7.5)
              .font('Helvetica')
              .fillColor(darkText)
              .text(sig.name || '', sx, sy + 12, {
                width: sigColW,
                align: 'center',
              });

            if (sig.designation) {
              doc
                .fontSize(7)
                .font('Helvetica')
                .fillColor(mutedText)
                .text(sig.designation, sx, sy + 24, {
                  width: sigColW,
                  align: 'center',
                });
            }

            if (sig.nmcNo) {
              doc
                .fontSize(6.5)
                .font('Helvetica')
                .fillColor(mutedText)
                .text(sig.nmcNo, sx, sy + 36, {
                  width: sigColW,
                  align: 'center',
                });
            }
          }
        }

        // ── Footer image (if uploaded) ─────────────────────────
        if (data.footerImage) {
          try {
            if (doc.y > 760) {
              doc.addPage();
            }
            doc.image(data.footerImage, 50, doc.y + 4, {
              width: 495,
              height: 20,
              fit: [495, 20],
              align: 'center',
              valign: 'center',
            });
            doc.y += 28;
          } catch {
            // Footer image failed — skip silently
          }
        }

        // ── Footer disclaimer ──────────────────────────────────────
        if (doc.y > 780) {
          doc.addPage();
        }

        doc.y = Math.min(doc.y, 780);

        doc
          .moveTo(50, doc.y)
          .lineTo(545, doc.y)
          .strokeColor('#E2E8F0')
          .lineWidth(1)
          .stroke();

        doc.moveDown(4);

        doc
          .fontSize(7)
          .font('Helvetica')
          .fillColor('#94A3B8')
          .text(
            '*** This is a computer-generated report. Results should be interpreted by a qualified medical professional. ***',
            { align: 'center' },
          );

        doc
          .fontSize(6.5)
          .text(
            `Generated by LIS on ${data.reportDate} at ${data.reportTime}`,
            {
              align: 'center',
            },
          );

        // ── Finalize ──────────────────────────────────────────
        doc.end();
      } catch (err) {
        reject(err);
      }
    });
  }
}
