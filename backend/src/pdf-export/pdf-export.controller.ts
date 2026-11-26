import {
  Controller,
  Post,
  Body,
  Res,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { PdfExportService } from './pdf-export.service';
import type { PdfReportData } from './pdf-export.service';
import { PrintSettingsService } from '../print-settings/print-settings.service';
import { JwtAuthGuard } from '../rbac/guards/jwt-auth.guard';
import { PermissionsGuard } from '../rbac/guards/permissions.guard';
import { RequirePermissions } from '../rbac/decorators';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

/** Report printing/PDF generation bursts with batch dispatches: lift the
    per-IP global throttle. Auth/login keeps the strict global limits. */
@Throttle({
  short: { ttl: 2000, limit: 300 },
  medium: { ttl: 60000, limit: 600 },
})
@ApiTags('PDF Export')
@ApiBearerAuth('JWT-auth')
@Controller('pdf-export')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PdfExportController {
  constructor(
    private readonly pdfExportService: PdfExportService,
    private readonly printSettings: PrintSettingsService,
  ) {}

  @Post('report')
  @RequirePermissions('reports:read')
  @ApiOperation({
    summary: 'Generate and download a PDF lab report',
    description:
      'Receives report data and returns a PDF file generated server-side with PDFKit. Provides precise control over page width, margins, and content placement.',
  })
  async generateReport(@Body() data: PdfReportData, @Res() res: Response) {
    // Enforce print workflow rules server-side (non-bypassable):
    // the request must identify the bill items being printed so the server
    // can verify their real status meets the configured minimum print status.
    if (!data.billItemIds || data.billItemIds.length === 0) {
      throw new BadRequestException(
        'billItemIds are required to generate a report PDF (print rules are enforced server-side).',
      );
    }
    await this.printSettings.assertPrintable(data.billItemIds);

    const buffer = await this.pdfExportService.generateReport(data);

    // Server-side dispatch-on-print: if the rule is enabled, a successful
    // print/export transitions the printed items to DISPATCHED (non-bypassable).
    await this.printSettings.dispatchAfterPrint(data.billItemIds);

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="lab_report_${data.labNo || 'export'}.pdf"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @Post('print')
  @RequirePermissions('reports:read')
  @ApiOperation({
    summary: 'Validate print rules and register dispatch-on-print for a report',
    description:
      'Enforces the configured minimum print status (non-bypassable) and, when the dispatch-on-print rule is enabled, transitions the printed bill items to DISPATCHED. Called by the browser Print button before window.print() so plain printing follows the same rules as Save As PDF.',
  })
  async registerPrint(@Body() body: { billItemIds?: string[] }) {
    // Same enforcement as the PDF export endpoint: the request must identify
    // the bill items being printed so the server can verify their real status
    // meets the configured minimum print status.
    if (!body?.billItemIds || body.billItemIds.length === 0) {
      throw new BadRequestException(
        'billItemIds are required to register a report print (print rules are enforced server-side).',
      );
    }
    await this.printSettings.assertPrintable(body.billItemIds);

    // Server-side dispatch-on-print: if the rule is enabled, a successful
    // print transitions the printed items to DISPATCHED (non-bypassable).
    await this.printSettings.dispatchAfterPrint(body.billItemIds);

    return { ok: true };
  }
}
