import { Controller, Post, Body, UseGuards, Logger } from '@nestjs/common';
import * as path from 'path';
import * as fs from 'fs';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { JwtAuthGuard } from '../rbac/guards/jwt-auth.guard';
import { EmailService } from './email.service';
import { PdfService } from './pdf.service';
import { PrismaService } from '../prisma/prisma.service';
import { BRANDING_TYPE_KEYS } from '../site-settings/site-settings.service';

function formatShortDate(d?: Date | string | null): string {
  if (!d) return '';
  try {
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return String(d);
    const day = String(dt.getDate()).padStart(2, '0');
    const month = String(dt.getMonth() + 1).padStart(2, '0');
    const year = dt.getFullYear();
    return `${day}/${month}/${year}`;
  } catch {
    return '';
  }
}

function formatReportStamp(d: Date): string {
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${day}/${month}/${year} ${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
}

function getFlagStatus(
  referenceRange?: string | null,
  value?: string | null,
): 'HIGH' | 'LOW' | null {
  if (!value || !referenceRange) return null;
  const cleanVal = value.toString().replace(/,/g, '');
  const numVal = parseFloat(cleanVal);
  if (isNaN(numVal)) return null;
  const range = referenceRange.trim();
  if (range.startsWith('<')) {
    const maxVal = parseFloat(range.replace('<', '').trim());
    if (!isNaN(maxVal)) return numVal >= maxVal ? 'HIGH' : null;
  }
  if (range.startsWith('>')) {
    const minVal = parseFloat(range.replace('>', '').trim());
    if (!isNaN(minVal)) return numVal <= minVal ? 'LOW' : null;
  }
  if (range.includes('-')) {
    const parts = range.split('-');
    if (parts.length === 2) {
      const minVal = parseFloat(parts[0].trim());
      const maxVal = parseFloat(parts[1].trim());
      if (!isNaN(minVal) && !isNaN(maxVal)) {
        if (numVal < minVal) return 'LOW';
        if (numVal > maxVal) return 'HIGH';
      }
    }
  }
  return null;
}

const toSigDataUrl = (img: string | null | undefined): string | null => {
  if (!img) return null;
  if (
    img.startsWith('data:') ||
    img.startsWith('http://') ||
    img.startsWith('https://')
  )
    return img;
  try {
    let filePath = path.join(process.cwd(), 'uploads', 'signatures', img);
    if (!fs.existsSync(filePath)) {
      filePath = path.join(process.cwd(), 'uploads', 'branding', img);
    }
    if (!fs.existsSync(filePath)) return null;
    const buf = fs.readFileSync(filePath);
    const ext = path.extname(img).toLowerCase().replace('.', '');
    const mime =
      ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext || 'png'}`;
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
};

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
    description:
      'Sends a test email using the SMTP config stored in site_settings to verify configuration is working.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        to: {
          type: 'string',
          example: 'admin@lab.com',
          description: 'Recipient email address',
        },
      },
      required: ['to'],
    },
  })
  async sendTestEmail(@Body() body: { to: string }) {
    if (!body.to || !body.to.includes('@')) {
      return {
        success: false,
        message: 'A valid recipient email address is required.',
      };
    }

    this.logger.log(`Sending test email to ${body.to}`);
    return this.emailService.sendTestEmail(body.to);
  }

  @Post('invalidate-cache')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary: 'Invalidate SMTP transporter cache',
    description:
      'Call this after updating SMTP config to force the service to reload settings on the next send.',
  })
  invalidateCache() {
    this.emailService.invalidateCache();
    return {
      success: true,
      message: 'SMTP transporter cache cleared. Next email will reload config.',
    };
  }

  @Post('send-report')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary: 'Send a lab report via email',
    description:
      'Builds an HTML lab report for the given bill item(s) and sends it to the specified email address. For multiple billItemIds, combines all tests into one combined report with a single PDF.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        billItemId: {
          type: 'string',
          description:
            'Single bill item UUID (legacy, use billItemIds instead)',
        },
        billItemIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Array of bill item UUIDs to combine into one report',
        },
        to: {
          type: 'string',
          example: 'patient@example.com',
          description: 'Recipient email',
        },
        withHeader: {
          type: 'boolean',
          default: true,
          description: 'Include letterhead/header in the report',
        },
      },
      // Either billItemId (legacy single) or billItemIds (array) must be provided
    },
  })
  async sendReport(
    @Body()
    body: {
      billItemId?: string;
      billItemIds?: string[];
      to: string;
      withHeader?: boolean;
    },
  ) {
    // Support both single billItemId (legacy) and billItemIds array
    const itemIds =
      body.billItemIds || (body.billItemId ? [body.billItemId] : []);
    if (itemIds.length === 0 || !body.to || !body.to.includes('@')) {
      return {
        success: false,
        message:
          'billItemId/billItemIds and a valid recipient email are required.',
      };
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
              parameters: {
                orderBy: { sortOrder: 'asc' as const },
                include: { unitRef: true },
              },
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

      if (billItems.length === 0)
        return { success: false, message: 'No bill items found.' };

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
      } catch {
        /* ignore */
      }

      // ── 3. Resolve signature staff from Print Settings ─────────────────
      // Each position slot may have a userId linking to a staff user account.
      let signatures: any[] = [];
      try {
        const printSettingsRaw = siteSettings['print_settings'];
        if (printSettingsRaw) {
          const printSettings = JSON.parse(printSettingsRaw);
          const assignedSlots = (printSettings.signatures || [])
            .filter((s: any) => s.active && s.userId)
            .slice(0, 5);
          if (assignedSlots.length > 0) {
            const userIds = assignedSlots.map((s: any) => s.userId);
            const users = await this.prisma.user.findMany({
              where: { id: { in: userIds }, isActive: true },
              select: {
                id: true,
                name: true,
                designation: true,
                nmcNo: true,
                signatureImage: true,
              },
            });
            const userMap = new Map(users.map((u) => [u.id, u]));
            signatures = assignedSlots
              .map((slot: any) => {
                const user = userMap.get(slot.userId);
                if (!user) return null;
                return {
                  name: user.name || slot.label || '',
                  designation: user.designation || slot.role || '',
                  roleLabel: slot.role || '',
                  regNo: user.nmcNo || slot.regNo || '',
                  signatureImage: user.signatureImage || '',
                  active: true,
                };
              })
              .filter(Boolean);
          }
        }
      } catch {
        /* ignore parse errors — fall back to no signatures */
      }

      const patient = primaryBillItem.bill.patient;
      const patientId = (patient as any)?.patientId || '';
      const labNo = primaryBillItem.bill.labNo || '';
      const patientName =
        `${(patient as any)?.title || ''} ${(patient as any)?.firstName || ''} ${(patient as any)?.lastName || ''}`.trim();
      const collectedDate = primaryBillItem.collectedAt
        ? formatShortDate(primaryBillItem.collectedAt)
        : primaryBillItem.bill.billedAt
          ? formatShortDate(primaryBillItem.bill.billedAt)
          : '';
      const ageSex = `${(patient as any)?.age || ''}${(patient as any)?.ageUnit || 'YRS'}/${(patient as any)?.sex || ''}`;

      let latestVerifiedAt: Date | string | null = null;
      for (const item of billItems) {
        const va = item.specimen?.testResults?.[0]?.verifiedAt;
        if (va) {
          if (
            !latestVerifiedAt ||
            new Date(va).getTime() > new Date(latestVerifiedAt).getTime()
          ) {
            latestVerifiedAt = va;
          }
        }
      }
      const verifiedDate = latestVerifiedAt
        ? formatShortDate(latestVerifiedAt)
        : '';
      const contactNo = (patient as any)?.mobile || '';
      const now = new Date();
      const reportingDate = primaryBillItem.bill.billedAt
        ? formatShortDate(primaryBillItem.bill.billedAt)
        : formatShortDate(now);
      const dateStr = formatShortDate(now);
      const timeStr = now.toLocaleTimeString();
      const withHeader = body.withHeader !== false;

      // Group bill items by department
      const deptMap = new Map<string, typeof billItems>();
      for (const item of billItems) {
        const deptName = (item.test?.dept?.name || 'PATHOLOGY').toUpperCase();
        if (!deptMap.has(deptName)) deptMap.set(deptName, []);
        deptMap.get(deptName)!.push(item);
      }

      // Build HTML for departments and tests
      let departmentsHtml = '';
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

      for (const [deptName, deptItems] of deptMap.entries()) {
        departmentsHtml += `
          <div style="text-align:center;font-weight:800;font-size:13px;letter-spacing:1.5px;color:#111827;padding:6px 0;font-family:Arial,Helvetica,sans-serif;border-top:1px solid #CBD5E1;border-bottom:1px solid #CBD5E1;background-color:#F8FAFC;margin-top:14px;margin-bottom:8px">
            ${deptName}
          </div>
        `;

        for (const billItem of deptItems) {
          const testResult = billItem.specimen?.testResults?.[0];
          const params = billItem.test?.parameters || [];
          const parResults = testResult?.parameterResults || [];

          const values: Record<string, string> = {};
          for (const pr of parResults) {
            values[pr.parameterId] = pr.value || '';
          }

          const testName = billItem.test?.name || 'Unknown Test';
          testNames.push(testName);

          // Test title bar
          departmentsHtml += `
            <div style="background-color:#F0FDFA;border:1px solid #CCFBF1;border-left:4px solid #14B8A6;padding:6px 12px;margin-top:8px;margin-bottom:4px">
              <span style="font-weight:800;font-size:11.5px;color:#134E4A;font-family:Arial,Helvetica,sans-serif;text-transform:uppercase;letter-spacing:0.3px">
                ${testName}
              </span>
            </div>
          `;

          // Add test name heading in PDF data if combining multiple items
          if (billItems.length > 1) {
            combinedPdfParams.push({
              name: `--- ${testName} ---`,
              value: '',
              unit: '',
              referenceRange: '',
              isHeading: true,
            });
          }

          let paramRowsHtml = '';
          let rowIdx = 0;
          for (const p of params) {
            if (p.isHeading) {
              paramRowsHtml += `
                <tr>
                  <td colspan="5" style="padding:4px 8px;border:1px solid #E2E8F0;font-weight:800;color:#1E3A5F;background-color:#F8FAFC;font-size:11px;letter-spacing:0.4px;text-transform:uppercase">
                    ${p.name}
                  </td>
                </tr>
              `;
            } else {
              const val = values[p.id] || '';
              const flag = getFlagStatus(p.referenceRange, val);
              const flagSuffix =
                flag === 'HIGH' ? ' (H)' : flag === 'LOW' ? ' (L)' : '';
              const isAbnormal = flag === 'HIGH' || flag === 'LOW';
              const bg = rowIdx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
              rowIdx++;

              paramRowsHtml += `
                <tr style="background-color:${bg};font-size:11px">
                  <td style="padding:3px 7px;border:1px solid #E2E8F0;font-weight:600;color:#1E293B">${p.name}</td>
                  <td style="padding:3px 7px;border:1px solid #E2E8F0;text-align:center;font-family:'Courier New',monospace;font-weight:${isAbnormal ? 700 : 500};color:${isAbnormal ? '#BE123C' : '#111827'}">${val || ''}${flagSuffix}</td>
                  <td style="padding:3px 7px;border:1px solid #E2E8F0;text-align:center;color:#475569;font-family:'Courier New',monospace">${p.unitRef?.name || '-'}</td>
                  <td style="padding:3px 7px;border:1px solid #E2E8F0;text-align:center;color:#475569;font-family:'Courier New',monospace">${p.referenceRange || '-'}</td>
                  <td style="padding:3px 7px;border:1px solid #E2E8F0;text-align:center;color:#475569;font-size:10px">${billItem.test?.methodRef?.name || '-'}</td>
                </tr>
              `;
            }

            // PDF data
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

          departmentsHtml += `
            <table style="width:100%;border-collapse:collapse;border:1px solid #CBD5E1;margin-bottom:8px;font-family:Arial,Helvetica,sans-serif;font-size:11px">
              <thead>
                <tr>
                  <th style="padding:3px 6px;border:1px solid #CBD5E1;border-bottom:2px solid #475569;background-color:#F1F5F9;color:#334155;font-size:10px;font-weight:700;text-align:left;text-transform:uppercase;letter-spacing:0.4px">Test</th>
                  <th style="padding:3px 6px;border:1px solid #CBD5E1;border-bottom:2px solid #475569;background-color:#F1F5F9;color:#334155;font-size:10px;font-weight:700;text-align:center;text-transform:uppercase;letter-spacing:0.4px;width:14%">Result</th>
                  <th style="padding:3px 6px;border:1px solid #CBD5E1;border-bottom:2px solid #475569;background-color:#F1F5F9;color:#334155;font-size:10px;font-weight:700;text-align:center;text-transform:uppercase;letter-spacing:0.4px;width:12%">Unit</th>
                  <th style="padding:3px 6px;border:1px solid #CBD5E1;border-bottom:2px solid #475569;background-color:#F1F5F9;color:#334155;font-size:10px;font-weight:700;text-align:center;text-transform:uppercase;letter-spacing:0.4px;width:22%">Bio-Reference Range</th>
                  <th style="padding:3px 6px;border:1px solid #CBD5E1;border-bottom:2px solid #475569;background-color:#F1F5F9;color:#334155;font-size:10px;font-weight:700;text-align:center;text-transform:uppercase;letter-spacing:0.4px;width:14%">Method</th>
                </tr>
              </thead>
              <tbody>
                ${paramRowsHtml}
              </tbody>
            </table>
          `;

          // Culture findings
          if (testResult?.cultureFindings?.length) {
            for (const cf of testResult.cultureFindings) {
              const orgName = cf.organism?.name || 'Unknown organism';
              combinedCultureHtml += `<div style="margin-bottom:8px;border:1px solid #E2E8F0;border-radius:4px;padding:6px 8px;background:#FAFBFC">
                <p style="font-weight:700;font-size:11pt;margin:0 0 3px;color:#1E293B">${orgName}</p>
                <p style="font-size:10pt;margin:0;color:#64748B">Growth: ${cf.growth || 'N/A'} | Colony: ${cf.colonyCount || 'N/A'}</p>
                ${cf.remarks ? `<p style="font-size:10pt;margin:3px 0 0;color:#64748B">Remarks: ${cf.remarks}</p>` : ''}
                ${
                  cf.astResults?.length
                    ? `<table style="width:100%;border-collapse:collapse;margin-top:6px;font-size:10pt">
                  <tr style="background:#F1F5F9">
                    <th style="padding:4px 6px;border:1px solid #E2E8F0;text-align:left;font-weight:700">Antibiotic</th>
                    <th style="padding:4px 6px;border:1px solid #E2E8F0;text-align:center;font-weight:700">Sensitivity</th>
                    <th style="padding:4px 6px;border:1px solid #E2E8F0;text-align:center;font-weight:700">MIC</th>
                  </tr>
                  ${cf.astResults
                    .map(
                      (ast: any) => `<tr>
                    <td style="padding:4px 6px;border:1px solid #E2E8F0;font-weight:500">${ast.antibiotic?.name || 'Unknown'}</td>
                    <td style="padding:4px 6px;border:1px solid #E2E8F0;text-align:center;font-weight:600;color:${ast.susceptibility === 'SENSITIVE' ? '#065F46' : ast.susceptibility === 'RESISTANT' ? '#BE123C' : '#92400E'}">${ast.susceptibility}</td>
                    <td style="padding:4px 6px;border:1px solid #E2E8F0;text-align:center">${ast.micValue || '-'}</td>
                  </tr>`,
                    )
                    .join('')}
                </table>`
                    : ''
                }
              </div>`;

              combinedPdfCultureFindings.push({
                organism: orgName,
                growth: cf.growth || '',
                colonyCount: cf.colonyCount || '',
                remarks: cf.remarks || '',
                astResults: (cf.astResults || []).map((ast) => ({
                  antibiotic: ast.antibiotic?.name || '',
                  susceptibility: ast.susceptibility,
                  micValue: ast.micValue || '',
                })),
              });
            }
          }
        }
      }

      // Build signature HTML with images
      let sigHtml = '';
      if (signatures.length > 0) {
        sigHtml = `<div style="margin-top:16px;padding-top:8px;border-top:1.5px solid #334155">
          <table style="width:100%;border-collapse:collapse">
            <tr>${signatures
              .map((sig: any) => {
                const sigName = sig.name || '';
                const sigDesig = sig.designation || '';
                const sigNmc = sig.regNo || '';
                const sigLabel = sig.roleLabel || '';
                const sigImg = toSigDataUrl(sig.signatureImage);
                return `<td style="text-align:center;min-width:140px;padding:0 8px;vertical-align:top">
                ${sigImg ? `<img src="${sigImg}" style="max-width:110px;max-height:34px;object-fit:contain;display:block;margin:0 auto 4px" alt="signature" />` : ''}
                <div style="font-size:11.5px;font-weight:800;color:#111827;font-family:Arial,Helvetica,sans-serif">${sigName}</div>
                <div style="font-size:10px;font-weight:700;color:#334155;font-family:Arial,Helvetica,sans-serif">${sigDesig}</div>
                ${sigLabel && sigLabel.toLowerCase() !== sigDesig.toLowerCase() ? `<div style="font-size:9.5px;color:#334155;font-family:Arial,Helvetica,sans-serif">${sigLabel}</div>` : ''}
                ${sigNmc ? `<div style="font-size:9.5px;color:#475569;font-family:Arial,Helvetica,sans-serif">NHPC No. ${sigNmc}</div>` : ''}
              </td>`;
              })
              .join('')}</tr>
          </table>
        </div>`;
      }

      // Build letterhead/header HTML
      const logoFilename = siteSettings['lab_logo'];
      const letterheadFilename = siteSettings['lab_letterhead'];
      const footerFilename = siteSettings['lab_footer'];
      const orgName =
        siteSettings['orgName'] ||
        siteSettings['organizationName'] ||
        'Lab Report';
      const orgAddr =
        siteSettings['orgAddress'] || siteSettings['address'] || '';
      const orgPhone = siteSettings['orgPhone'] || siteSettings['phone'] || '';
      const orgEmail =
        siteSettings['orgEmail'] || siteSettings['email'] || smtpFromEmail;

      const toDataUrl = (
        filename: string | null | undefined,
      ): string | null => {
        if (!filename) return null;
        try {
          const filePath = path.join(
            process.cwd(),
            'uploads',
            'branding',
            filename,
          );
          if (!fs.existsSync(filePath)) return null;
          const buf = fs.readFileSync(filePath);
          const ext = path.extname(filename).toLowerCase().replace('.', '');
          const mime =
            ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;
          return `data:${mime};base64,${buf.toString('base64')}`;
        } catch {
          return null;
        }
      };

      const letterheadDataUrl = toDataUrl(letterheadFilename);
      const logoDataUrl = toDataUrl(logoFilename);
      const footerDataUrl = toDataUrl(footerFilename);

      const headerHtml =
        withHeader && (letterheadDataUrl || logoDataUrl || orgName)
          ? `
        <div style="margin-bottom:12px;padding-bottom:8px;border-bottom:2px solid #1E3A5F;text-align:center">
          ${
            letterheadDataUrl
              ? `<div style="display:flex;justify-content:center;margin-bottom:4px"><img src="${letterheadDataUrl}" style="max-width:100%;max-height:45mm;object-fit:contain" /></div>`
              : logoDataUrl
                ? `<div style="text-align:center;margin-bottom:4px"><img src="${logoDataUrl}" style="max-height:52px;object-fit:contain" /><h1 style="font-size:17px;font-weight:800;color:#1E3A5F;letter-spacing:1px;margin:4px 0 0;font-family:Arial,Helvetica,sans-serif">${orgName}</h1></div>`
                : `<div><h1 style="font-size:17px;font-weight:800;color:#1E3A5F;letter-spacing:1px;margin:0;font-family:Arial,Helvetica,sans-serif">${orgName}</h1></div>`
          }
          ${orgAddr || orgPhone || orgEmail ? `<div style="font-size:9px;color:#475569;margin-top:4px;font-family:Arial,Helvetica,sans-serif">${[orgAddr, orgPhone ? `Tel: ${orgPhone}` : '', orgEmail].filter(Boolean).join('  •  ')}</div>` : ''}
        </div>
      `
          : '';

      const testNamesDisplay =
        billItems.length === 1 ? testNames[0] : testNames.join(', ');

      const footerImgHtml = footerDataUrl
        ? `<div style="margin-bottom:8px;text-align:center;border-top:1px solid #E2E8F0;padding-top:8px">
            <img src="${footerDataUrl}" style="max-height:20mm;width:auto;object-fit:contain" />
          </div>`
        : '';

      const cultureSectionHtml = combinedCultureHtml
        ? `<h4 style="font-size:12px;font-weight:800;color:#1E3A5F;margin:16px 0 8px;font-family:Arial,Helvetica,sans-serif">Culture / Sensitivity</h4>${combinedCultureHtml}`
        : '';

      // 4-Column Patient Info Grid
      const patientGridHtml = `
        <div style="padding-top:8px;padding-bottom:8px;margin-bottom:8px">
          <table style="width:100%;border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;font-size:11px">
            <tbody>
              <tr>
                <td style="padding:2.5px 4px;vertical-align:top;width:15%"><span style="font-weight:700;color:#334155">Patient ID&nbsp;:</span></td>
                <td style="padding:2.5px 4px;vertical-align:top;width:35%"><span style="font-weight:600;color:#111827;font-family:'Courier New',monospace">${patientId || '&nbsp;'}</span></td>
                <td style="padding:2.5px 4px;vertical-align:top;width:15%"><span style="font-weight:700;color:#334155">Lab Number&nbsp;:</span></td>
                <td style="padding:2.5px 4px;vertical-align:top;width:35%"><span style="font-weight:600;color:#111827;font-family:'Courier New',monospace">${labNo || '&nbsp;'}</span></td>
              </tr>
              <tr>
                <td style="padding:2.5px 4px;vertical-align:top"><span style="font-weight:700;color:#334155">Patient Name&nbsp;:</span></td>
                <td style="padding:2.5px 4px;vertical-align:top"><span style="font-weight:600;color:#111827;font-family:'Courier New',monospace">${patientName || '&nbsp;'}</span></td>
                <td style="padding:2.5px 4px;vertical-align:top"><span style="font-weight:700;color:#334155">Collected Date&nbsp;:</span></td>
                <td style="padding:2.5px 4px;vertical-align:top"><span style="font-weight:600;color:#111827;font-family:'Courier New',monospace">${collectedDate || '&nbsp;'}</span></td>
              </tr>
              <tr>
                <td style="padding:2.5px 4px;vertical-align:top"><span style="font-weight:700;color:#334155">Age/Sex&nbsp;:</span></td>
                <td style="padding:2.5px 4px;vertical-align:top"><span style="font-weight:600;color:#111827;font-family:'Courier New',monospace">${ageSex || '&nbsp;'}</span></td>
                <td style="padding:2.5px 4px;vertical-align:top"><span style="font-weight:700;color:#334155">Verified Date&nbsp;:</span></td>
                <td style="padding:2.5px 4px;vertical-align:top"><span style="font-weight:600;color:#111827;font-family:'Courier New',monospace">${verifiedDate || '&nbsp;'}</span></td>
              </tr>
              <tr>
                <td style="padding:2.5px 4px;vertical-align:top"><span style="font-weight:700;color:#334155">Contact No&nbsp;:</span></td>
                <td style="padding:2.5px 4px;vertical-align:top"><span style="font-weight:600;color:#111827;font-family:'Courier New',monospace">${contactNo || '&nbsp;'}</span></td>
                <td style="padding:2.5px 4px;vertical-align:top"><span style="font-weight:700;color:#334155">Reporting Date&nbsp;:</span></td>
                <td style="padding:2.5px 4px;vertical-align:top"><span style="font-weight:600;color:#111827;font-family:'Courier New',monospace">${reportingDate || '&nbsp;'}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      `;

      const printedFooterHtml = `
        <div style="padding:8px 12px;margin-top:12px;border-top:1px solid #E2E8F0;background-color:#F8FAFC;font-family:Arial,Helvetica,sans-serif">
          <div style="display:flex;justify-content:space-between;font-size:9.5px;color:#475569;font-family:'Courier New',monospace;margin-bottom:4px">
            <span>Printed Date : ${formatReportStamp(now)}</span>
            <span>Printed By : System</span>
          </div>
          <div style="font-size:8.5px;color:#64748B;font-style:italic;line-height:1.45;text-align:center">
            *** This is a computer-generated report. Results should be interpreted by a qualified medical professional. ***
          </div>
        </div>
      `;

      // ── 5. Build the email body ────────────────────────────────
      const emailHtml = `
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8"></head>
        <body style="margin:0;padding:20px;font-family:Arial,Helvetica,sans-serif;background-color:#F1F5F9;color:#111827">
          <div style="max-width:794px;margin:0 auto;background-color:#FFFFFF;border-radius:4px;overflow:hidden;box-shadow:0 4px 24px rgba(15,23,42,0.14);padding:16px 24px">
            ${headerHtml}
            ${patientGridHtml}
            ${departmentsHtml}
            ${cultureSectionHtml}
            ${sigHtml}
            ${footerImgHtml}
            ${printedFooterHtml}
          </div>
        </body>
        </html>`;

      // ── 6. Generate combined PDF attachment ─────────────────────
      // Resolve local file paths for branding images so the PDF can
      // embed them directly (no HTTP round-trip needed).
      const brandingDir = path.join(process.cwd(), 'uploads', 'branding');
      const resolveBrandingFile = (
        filename: string | null | undefined,
      ): string | undefined => {
        if (!filename) return undefined;
        const filePath = path.join(brandingDir, filename);
        return fs.existsSync(filePath) ? filePath : undefined;
      };

      const combinedTestNames = testNames.join(', ');
      const watermarkFilename = siteSettings['lab_watermark'];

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
        testMethod:
          billItems.length === 1
            ? primaryBillItem.test?.methodRef?.name || ''
            : combinedTestNames,
        department:
          billItems.length === 1 ? primaryBillItem.test?.dept?.name || '' : '',
        parameters: combinedPdfParams,
        cultureFindings: combinedPdfCultureFindings,
        signatures: signatures.map((sig) => ({
          label: sig.roleLabel || '',
          name: sig.name || '',
          designation: sig.designation || '',
          nmcNo: sig.regNo || '',
          signatureImage: sig.signatureImage || '',
        })),
        letterheadImage: resolveBrandingFile(letterheadFilename),
        logoImage: resolveBrandingFile(logoFilename),
        footerImage: resolveBrandingFile(footerFilename),
        watermarkLocalPath: resolveBrandingFile(watermarkFilename),
      });

      const safeFileName = `Lab_Report_${patientName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;

      // ── 7. Save PDF copy asynchronously if setting is enabled ─────
      const saveCopies =
        siteSettings['save_sent_pdf_copies'] === '1' ||
        siteSettings['save_sent_pdf_copies'] === 'true';
      if (saveCopies) {
        const year = now.getFullYear().toString();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const reportsDir = path.join(
          process.cwd(),
          'uploads',
          'reports',
          year,
          month,
          day,
        );
        fs.promises
          .mkdir(reportsDir, { recursive: true })
          .then(() =>
            fs.promises.writeFile(
              path.join(reportsDir, safeFileName),
              pdfBuffer,
            ),
          )
          .then(() =>
            this.logger.log(
              `PDF copy saved to ${path.join(reportsDir, safeFileName)}`,
            ),
          )
          .catch((writeErr: any) =>
            this.logger.warn(`Failed to save PDF copy: ${writeErr.message}`),
          );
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
        this.logger.log(
          `Combined report sent via email to ${body.to} for ${billItems.length} item(s)`,
        );
        return {
          success: true,
          message: `Report sent successfully to ${body.to}`,
        };
      } else {
        return { success: false, message: `Failed to send: ${result.error}` };
      }
    } catch (err: any) {
      this.logger.error(`Failed to send report: ${err.message}`);
      return {
        success: false,
        message: `Failed to send report: ${err.message}`,
      };
    }
  }
}
