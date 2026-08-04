import { Controller, Post, Body, UseGuards, Logger } from '@nestjs/common';
import * as path from 'path';
import * as fs from 'fs';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { JwtAuthGuard } from '../rbac/guards/jwt-auth.guard';
import { EmailService } from './email.service';
import { PdfService } from './pdf.service';
import { PrismaService } from '../prisma/prisma.service';
import { BRANDING_TYPE_KEYS } from '../site-settings/site-settings.service';

@ApiTags('Email')
@Controller('email')
export class EmailController {
  private readonly logger = new Logger(EmailController.name);

  constructor(
    private readonly emailService: EmailService,
    private readonly pdfService: PdfService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('test')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary: 'Send a test email',
    description: 'Sends a test email using the SMTP config stored in site_settings to verify configuration is working.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        to: { type: 'string', example: 'admin@lab.com', description: 'Recipient email address' },
      },
      required: ['to'],
    },
  })
  async sendTestEmail(@Body() body: { to: string }) {
    if (!body.to || !body.to.includes('@')) {
      return { success: false, message: 'A valid recipient email address is required.' };
    }

    this.logger.log(`Sending test email to ${body.to}`);
    return this.emailService.sendTestEmail(body.to);
  }

  @Post('invalidate-cache')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary: 'Invalidate SMTP transporter cache',
    description: 'Call this after updating SMTP config to force the service to reload settings on the next send.',
  })
  invalidateCache() {
    this.emailService.invalidateCache();
    return { success: true, message: 'SMTP transporter cache cleared. Next email will reload config.' };
  }

  @Post('send-report')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary: 'Send a lab report via email',
    description: 'Builds an HTML lab report for the given bill item(s) and sends it to the specified email address. For multiple billItemIds, combines all tests into one combined report with a single PDF.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        billItemId: { type: 'string', description: 'Single bill item UUID (legacy, use billItemIds instead)' },
        billItemIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Array of bill item UUIDs to combine into one report',
        },
        to: { type: 'string', example: 'patient@example.com', description: 'Recipient email' },
        withHeader: { type: 'boolean', default: true, description: 'Include letterhead/header in the report' },
      },
      // Either billItemId (legacy single) or billItemIds (array) must be provided
    },
  })
  async sendReport(@Body() body: { billItemId?: string; billItemIds?: string[]; to: string; withHeader?: boolean }) {
    // Support both single billItemId (legacy) and billItemIds array
    const itemIds = body.billItemIds || (body.billItemId ? [body.billItemId] : []);
    if (itemIds.length === 0 || !body.to || !body.to.includes('@')) {
      return { success: false, message: 'billItemId/billItemIds and a valid recipient email are required.' };
    }

    try {
      // ── 1. Fetch all bill items with related data ────────────────
      const billItems = await this.prisma.billItem.findMany({
        where: { id: { in: itemIds } },
        include: {
          bill: {
            include: { patient: true },
          },
          test: {
            include: {
              parameters: { orderBy: { sortOrder: 'asc' as const }, include: { unitRef: true } },
              dept: true,
              methodRef: true,
            },
          },
          specimen: {
            include: {
              testResults: {
                orderBy: { createdAt: 'desc' as const },
                take: 1,
                include: {
                  parameterResults: true,
                  cultureFindings: {
                    include: {
                      organism: true,
                      astResults: { include: { antibiotic: true } },
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (billItems.length === 0) return { success: false, message: 'No bill items found.' };

      // Use the first bill for patient/bill-level info
      const primaryBillItem = billItems[0];

      // ── 2. Fetch site settings ────────────────────────────────
      const settings = await this.prisma.siteSetting.findMany();
      const siteSettings: Record<string, string> = {};
      for (const s of settings) siteSettings[s.key] = s.value;

      // Branding images now live in the branding_images table (structured),
      // replacing the old lab_* site_settings keys. Merge them into the map.
      const brandingImages = await this.prisma.brandingImage.findMany();
      for (const img of brandingImages) {
        const legacyKey = BRANDING_TYPE_KEYS[img.type];
        if (legacyKey) siteSettings[legacyKey] = img.filename;
      }

      // Parse SMTP config for org info
      let smtpFromEmail = '';
      try {
        const smtp = JSON.parse(siteSettings['smtp_config'] || '{}');
        smtpFromEmail = smtp.fromEmail || smtp.username || '';
      } catch { /* ignore */ }

      // ── 3. Department signatories removed — reports render without signature blocks ─
      const signatures: any[] = [];

      const patient = primaryBillItem.bill.patient;
      const patientName = `${patient.title || ''} ${patient.firstName} ${patient.lastName}`.trim();
      const ageSex = `${patient.age}${patient.ageUnit || 'YRS'}/${patient.sex || ''}`;
      const now = new Date();
      const dateStr = now.toLocaleDateString('en-GB');
      const timeStr = now.toLocaleTimeString();
      const withHeader = body.withHeader !== false;

      // ── 4. Build combined results HTML and PDF data ──────────────
      let combinedResultsHtml = '';
      const combinedPdfParams: Array<{
        name: string;
        value: string;
        unit: string;
        referenceRange: string;
        isHeading: boolean;
      }> = [];
      let combinedCultureHtml = '';
      const combinedPdfCultureFindings: Array<{
        organism: string;
        growth: string;
        colonyCount: string;
        remarks: string;
        astResults: Array<{
          antibiotic: string;
          susceptibility: string;
          micValue: string;
        }>;
      }> = [];
      const testNames: string[] = [];

      for (const billItem of billItems) {
        const testResult = billItem.specimen?.testResults?.[0];
        const params = billItem.test?.parameters || [];
        const parResults = testResult?.parameterResults || [];

        // Map parameter results
        const values: Record<string, string> = {};
        for (const pr of parResults) {
          values[pr.parameterId] = pr.value || '';
        }

        const testName = billItem.test?.name || 'Unknown Test';
        testNames.push(testName);

        // Add test name as a section header in HTML
        if (billItems.length > 1) {
          combinedResultsHtml += `            <tr style="background-color:#1E3A5F"><td colspan="7" style="padding:6px 10px;font-weight:800;font-size:11pt;color:#FFFFFF">${testName}</td></tr>`;
          // Add test name as heading in PDF data
          combinedPdfParams.push({
            name: `--- ${testName} ---`,
            value: '',
            unit: '',
            referenceRange: '',
            isHeading: true,
          });
        }

        for (const p of params) {
          if (p.isHeading) {
            combinedResultsHtml += `<tr style="background-color:#F0FDFA"><td colspan="7" style="padding:4px 10px;font-weight:700;font-size:11pt;color:#1E3A5F;border-bottom:1px solid #CCFBF1">${p.name}</td></tr>`;
          } else {
            const val = values[p.id] || '';
            const bg = '#FFFFFF';
            combinedResultsHtml += `<tr style="background-color:${bg};font-size:11pt">
              <td style="padding:4px 8px;border-right:1px solid #E2E8F0;text-align:center;color:#94A3B8;font-weight:700">-</td>
              <td style="padding:4px 8px;border-right:1px solid #E2E8F0;font-weight:600;color:#1E293B">${p.name}</td>
              <td style="padding:4px 8px;border-right:1px solid #E2E8F0;text-align:center;font-family:monospace;font-weight:500;color:#1E293B">${val || '-'}</td>
              <td style="padding:4px 8px;border-right:1px solid #E2E8F0;text-align:center;color:#64748B;font-family:monospace">${p.unitRef?.name || '-'}</td>
              <td style="padding:4px 8px;border-right:1px solid #E2E8F0;text-align:center;color:#64748B;font-family:monospace">${p.referenceRange || '-'}</td>
              <td style="padding:4px 8px;border-right:1px solid #E2E8F0;text-align:center;color:#64748B">-</td>
              <td style="padding:4px 8px;text-align:center;color:#64748B;font-size:9pt">${billItem.test?.methodRef?.name || billItem.test?.dept?.name || ''}</td>
            </tr>`;
          }

          // Add to PDF data (skip test name headers for PDF since we add them above)
          if (!p.isHeading) {
            combinedPdfParams.push({
              name: p.name,
              value: values[p.id] || '',
              unit: p.unitRef?.name || '',
              referenceRange: p.referenceRange || '',
              isHeading: false,
            });
          } else {
            combinedPdfParams.push({
              name: p.name,
              value: '',
              unit: '',
              referenceRange: '',
              isHeading: true,
            });
          }
        }

        // Build culture/AST HTML
        if (testResult?.cultureFindings?.length) {
          for (const cf of testResult.cultureFindings) {
            const orgName = cf.organism?.name || 'Unknown organism';
            combinedCultureHtml += `<div style="margin-bottom:8px;border:1px solid #E2E8F0;border-radius:4px;padding:6px 8px;background:#FAFBFC">
              <p style="font-weight:700;font-size:11pt;margin:0 0 3px;color:#1E293B">${orgName}</p>
              <p style="font-size:10pt;margin:0;color:#64748B">Growth: ${cf.growth || 'N/A'} | Colony: ${cf.colonyCount || 'N/A'}</p>
              ${cf.remarks ? `<p style="font-size:10pt;margin:3px 0 0;color:#64748B">Remarks: ${cf.remarks}</p>` : ''}
              ${cf.astResults?.length ? `<table style="width:100%;border-collapse:collapse;margin-top:6px;font-size:10pt">
                <tr style="background:#F1F5F9">
                  <th style="padding:4px 6px;border:1px solid #E2E8F0;text-align:left;font-weight:700">Antibiotic</th>
                  <th style="padding:4px 6px;border:1px solid #E2E8F0;text-align:center;font-weight:700">Sensitivity</th>
                  <th style="padding:4px 6px;border:1px solid #E2E8F0;text-align:center;font-weight:700">MIC</th>
                </tr>
                ${cf.astResults.map((ast: any) => `<tr>
                  <td style="padding:4px 6px;border:1px solid #E2E8F0;font-weight:500">${ast.antibiotic?.name || 'Unknown'}</td>
                  <td style="padding:4px 6px;border:1px solid #E2E8F0;text-align:center;font-weight:600;color:${ast.susceptibility === 'SENSITIVE' ? '#065F46' : ast.susceptibility === 'RESISTANT' ? '#BE123C' : '#92400E'}">${ast.susceptibility}</td>
                  <td style="padding:4px 6px;border:1px solid #E2E8F0;text-align:center">${ast.micValue || '-'}</td>
                </tr>`).join('')}
              </table>` : ''}
            </div>`;

            // Add to PDF culture findings
            combinedPdfCultureFindings.push({
              organism: orgName,
              growth: cf.growth || '',
              colonyCount: cf.colonyCount || '',
              remarks: cf.remarks || '',
              astResults: (cf.astResults || []).map(ast => ({
                antibiotic: ast.antibiotic?.name || '',
                susceptibility: ast.susceptibility,
                micValue: ast.micValue || '',
              })),
            });
          }
        }
      }

      // Build signature HTML
      let sigHtml = '';
      if (signatures.length > 0) {
        sigHtml = `<div style="margin-top:20px;padding-top:10px;border-top:2px solid #CBD5E1">
          <table style="width:100%;border-collapse:collapse">
            <tr>${signatures.map((sig: any) => {
              const sigName = sig.user?.name || '';
              const sigDesig = sig.user?.designation || '';
              const sigNmc = sig.user?.nmcNo || '';
              const sigLabel = sig.roleLabel || '';
              return `<td style="text-align:center;padding:0 8px;vertical-align:top">
                <div style="border-top:1.5px solid #94A3B8;padding-top:4px">
                  <p style="font-weight:800;color:#1E293B;font-size:11pt;text-transform:uppercase;margin:0;line-height:1.3">${sigLabel}</p>
                  <p style="font-weight:600;color:#334155;font-size:11pt;text-transform:uppercase;margin:0;line-height:1.3">${sigName}</p>
                  ${sigDesig ? `<p style="font-size:10pt;color:#64748B;margin:0">${sigDesig}</p>` : ''}
                  ${sigNmc ? `<p style="font-size:9pt;color:#94A3B8;margin:0">${sigNmc}</p>` : ''}
                </div>
              </td>`;
            }).join('')}</tr>
          </table>
        </div>`;
      }

      // Build letterhead/header HTML
      const logoFilename = siteSettings['lab_logo'];
      const letterheadFilename = siteSettings['lab_letterhead'];
      const footerFilename = siteSettings['lab_footer'];
      const watermarkFilename = siteSettings['lab_watermark'];
      const orgName = siteSettings['orgName'] || siteSettings['organizationName'] || 'Lab Report';
      const orgAddr = siteSettings['orgAddress'] || siteSettings['address'] || '';
      const orgPhone = siteSettings['orgPhone'] || siteSettings['phone'] || '';
      const orgEmail = siteSettings['orgEmail'] || siteSettings['email'] || smtpFromEmail;
      const apiBase = process.env.VITE_API_URL || 'http://localhost:3000';

      const headerHtml = withHeader && (logoFilename || letterheadFilename) ? `
        <div style="margin-bottom:12px;padding-bottom:8px;border-bottom:2px solid #1E293B;text-align:center">
          ${letterheadFilename
            ? `<div style="display:flex;justify-content:center;margin-bottom:4px"><img src="${apiBase}/uploads/branding/${letterheadFilename}" style="max-width:100%;max-height:45mm;object-fit:contain" /></div>`
            : `<div><h1 style="font-size:14pt;font-weight:900;color:#1E3A5F;text-transform:uppercase;margin:0">${orgName}</h1></div>`
          }
          <div style="font-size:10pt;color:#64748B;margin-top:4px">${orgAddr}${orgPhone ? ` | ${orgPhone}` : ''}${orgEmail ? ` | ${orgEmail}` : ''}</div>
        </div>
      ` : '';

      const combinedTestNames = testNames.join(', ');
      const testNamesDisplay = billItems.length === 1 ? testNames[0] : combinedTestNames;

      // Build footer image HTML (if uploaded)
      const footerImgHtml = footerFilename
        ? `<div style="margin-bottom:8px;text-align:center;border-top:1px solid #E2E8F0;padding-top:8px">
            <img src="${apiBase}/uploads/branding/${footerFilename}" style="max-height:20mm;width:auto;object-fit:contain" />
          </div>`
        : '';

      // Build watermark HTML (semi-transparent overlay)
      const watermarkHtml = watermarkFilename
        ? `<div style="position:fixed;top:0;left:0;width:100%;height:100%;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:0;opacity:0.08">
            <img src="${apiBase}/uploads/branding/${watermarkFilename}" style="max-width:70%;max-height:70%;object-fit:contain" />
          </div>`
        : '';

      // Build culture section header HTML
      const cultureSectionHtml = combinedCultureHtml
        ? `          <h4 style="font-size:12pt;font-weight:800;color:#1E3A5F;margin:16px 0 8px">Culture / Sensitivity</h4>${combinedCultureHtml}`
        : '';

      // ── 5. Build the email body ────────────────────────────────
      const emailHtml = `
        <!DOCTYPE html>
        <html><head><meta charset="utf-8"></head><body style="margin:0;padding:0;font-family:Arial,sans-serif;font-size:13pt;color:#1E293B;background:#F1F5F9">
        <div style="max-width:210mm;margin:0 auto;background:#fff;padding:16px 18px;position:relative">
          ${watermarkHtml}

          ${headerHtml}

          <h2 style="font-size:15pt;font-weight:900;text-align:center;text-transform:uppercase;color:#1E293B;border-bottom:2px solid #CBD5E1;padding-bottom:4px;margin:0 0 14px">Pathology Report</h2>

          <table style="width:100%;border-collapse:collapse;border:1px solid #CBD5E1;margin-bottom:14px;font-size:11pt">
            <tr style="border-bottom:1px solid #E2E8F0">
              <td style="padding:5px 10px;background:#F8FAFC;font-weight:700;color:#64748B;font-size:9pt;text-transform:uppercase;width:130px;border-right:1px solid #E2E8F0">Patient Name</td>
              <td style="padding:5px 10px;font-weight:800;color:#1E293B;width:40%;border-right:1px solid #E2E8F0">${patientName}</td>
              <td style="padding:5px 10px;background:#F8FAFC;font-weight:700;color:#64748B;font-size:9pt;text-transform:uppercase;width:90px;border-right:1px solid #E2E8F0">Lab ID</td>
              <td style="padding:5px 10px;font-weight:800;color:#1E293B;font-family:monospace">${primaryBillItem.bill.labNo || '-'}</td>
            </tr>
            <tr style="border-bottom:1px solid #E2E8F0">
              <td style="padding:5px 10px;background:#F8FAFC;font-weight:700;color:#64748B;font-size:9pt;text-transform:uppercase;border-right:1px solid #E2E8F0">Age / Gender</td>
              <td style="padding:5px 10px;font-weight:800;color:#1E293B;border-right:1px solid #E2E8F0">${ageSex}</td>
              <td style="padding:5px 10px;background:#F8FAFC;font-weight:700;color:#64748B;font-size:9pt;text-transform:uppercase;border-right:1px solid #E2E8F0">Report Date</td>
              <td style="padding:5px 10px;font-weight:600;color:#334155">${dateStr}</td>
            </tr>
            <tr>
              <td style="padding:5px 10px;background:#F8FAFC;font-weight:700;color:#64748B;font-size:9pt;text-transform:uppercase;border-right:1px solid #E2E8F0">Tests</td>
              <td style="padding:5px 10px;font-weight:800;color:#1E293B;border-right:1px solid #E2E8F0" colspan="3">${testNamesDisplay}</td>
            </tr>
          </table>

          ${billItems.length > 1 ? '<p style="font-size:10pt;font-weight:700;color:#1E3A5F;margin:6px 0">Combined Test Results</p>' : ''}
          <h4 style="font-size:12pt;font-weight:800;color:#1E3A5F;margin:0 0 8px">Test Results</h4>
          <table style="width:100%;border-collapse:collapse;border:1px solid #CBD5E1;font-size:11pt">
            <thead>
              <tr style="background-color:#F1F5F9;border-bottom:2px solid #334155">
                <th style="padding:4px 6px;border-right:1px solid #CBD5E1;text-align:center;font-size:9pt;font-weight:700;text-transform:uppercase;color:#475569">#</th>
                <th style="padding:4px 6px;border-right:1px solid #CBD5E1;text-align:left;font-size:9pt;font-weight:700;text-transform:uppercase;color:#475569">Parameter</th>
                <th style="padding:4px 6px;border-right:1px solid #CBD5E1;text-align:center;font-size:9pt;font-weight:700;text-transform:uppercase;color:#475569">Result</th>
                <th style="padding:4px 6px;border-right:1px solid #CBD5E1;text-align:center;font-size:9pt;font-weight:700;text-transform:uppercase;color:#475569">Unit</th>
                <th style="padding:4px 6px;border-right:1px solid #CBD5E1;text-align:center;font-size:9pt;font-weight:700;text-transform:uppercase;color:#475569">Range</th>
                <th style="padding:4px 6px;border-right:1px solid #CBD5E1;text-align:center;font-size:9pt;font-weight:700;text-transform:uppercase;color:#475569">Flag</th>
                <th style="padding:4px 6px;text-align:center;font-size:9pt;font-weight:700;text-transform:uppercase;color:#475569">Method</th>
              </tr>
            </thead>
            <tbody>${combinedResultsHtml}</tbody>
          </table>

          ${cultureSectionHtml}
          ${sigHtml}

          ${footerImgHtml}

          <p style="text-align:center;font-size:9pt;color:#94A3B8;${footerFilename ? 'padding-top:8px;' : 'border-top:1px solid #E2E8F0;padding-top:8px;'}margin-top:16px">
            *** This is a computer-generated report. Results should be interpreted by a qualified medical professional. ***<br/>
            Generated by LIS on ${dateStr} at ${timeStr}
          </p>
        </div>
        </body></html>`;

      // ── 6. Generate combined PDF attachment ─────────────────────
      const pdfBuffer = await this.pdfService.generateReport({
        orgName,
        orgAddress: orgAddr,
        orgPhone,
        orgEmail,
        patientName,
        ageSex,
        labNo: primaryBillItem.bill.labNo || '-',
        reportDate: dateStr,
        reportTime: timeStr,
        testName: testNamesDisplay,
        testMethod: billItems.length === 1 ? (primaryBillItem.test?.methodRef?.name || '') : combinedTestNames,
        department: billItems.length === 1 ? (primaryBillItem.test?.dept?.name || '') : '',
        parameters: combinedPdfParams,
        cultureFindings: combinedPdfCultureFindings,
        signatures: signatures.map(sig => ({
          label: sig.roleLabel || '',
          name: sig.user?.name || '',
          designation: sig.user?.designation || '',
          nmcNo: sig.user?.nmcNo || '',
        })),
        watermarkUrl: watermarkFilename ? `${apiBase}/uploads/branding/${watermarkFilename}` : undefined,
      });

      const safeFileName = `Lab_Report_${patientName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;

      // ── 7. Save PDF copy if setting is enabled ─────────────────
      const saveCopies = siteSettings['save_sent_pdf_copies'] === '1' || siteSettings['save_sent_pdf_copies'] === 'true';
      if (saveCopies) {
        try {
          const year = now.getFullYear().toString();
          const month = String(now.getMonth() + 1).padStart(2, '0');
          const day = String(now.getDate()).padStart(2, '0');
          const reportsDir = path.join(process.cwd(), 'uploads', 'reports', year, month, day);
          fs.mkdirSync(reportsDir, { recursive: true });
          const filePath = path.join(reportsDir, safeFileName);
          fs.writeFileSync(filePath, pdfBuffer);
          this.logger.log(`PDF copy saved to ${filePath}`);
        } catch (writeErr: any) {
          this.logger.warn(`Failed to save PDF copy: ${writeErr.message}`);
        }
      }

      // ── 8. Send single email with combined HTML + PDF attachment ─
      const result = await this.emailService.sendEmail({
        to: body.to,
        subject: `Lab Report - ${patientName} - ${testNamesDisplay}`,
        html: emailHtml,
        attachments: [
          {
            filename: safeFileName,
            content: pdfBuffer,
            contentType: 'application/pdf',
          },
        ],
      });

      if (result.success) {
        this.logger.log(`Combined report sent via email to ${body.to} for ${billItems.length} item(s)`);
        return { success: true, message: `Report sent successfully to ${body.to}` };
      } else {
        return { success: false, message: `Failed to send: ${result.error}` };
      }
    } catch (err: any) {
      this.logger.error(`Failed to send report: ${err.message}`);
      return { success: false, message: `Failed to send report: ${err.message}` };
    }
  }
}
