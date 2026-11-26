import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PdfExportController } from './pdf-export.controller';
import { PdfExportService } from './pdf-export.service';
import { PrintSettingsService } from '../print-settings/print-settings.service';

describe('PdfExportController — print registration', () => {
  let controller: PdfExportController;

  const mockPdfExportService = {
    generateReport: jest.fn(),
  };
  const mockPrintSettingsService = {
    assertPrintable: jest.fn().mockResolvedValue(undefined),
    dispatchAfterPrint: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PdfExportController],
      providers: [
        { provide: PdfExportService, useValue: mockPdfExportService },
        { provide: PrintSettingsService, useValue: mockPrintSettingsService },
      ],
    }).compile();

    controller = module.get<PdfExportController>(PdfExportController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('rejects a request without billItemIds', async () => {
    await expect(controller.registerPrint({})).rejects.toThrow(
      BadRequestException,
    );
    expect(mockPrintSettingsService.assertPrintable).not.toHaveBeenCalled();
    expect(mockPrintSettingsService.dispatchAfterPrint).not.toHaveBeenCalled();
  });

  it('rejects printing when an item is below the minimum print status (no dispatch)', async () => {
    mockPrintSettingsService.assertPrintable.mockRejectedValueOnce(
      new ForbiddenException(
        'Cannot print: report status "result_entered" is below the required minimum "verified".',
      ),
    );
    await expect(
      controller.registerPrint({ billItemIds: ['item-1'] }),
    ).rejects.toThrow(ForbiddenException);
    expect(mockPrintSettingsService.dispatchAfterPrint).not.toHaveBeenCalled();
  });

  it('validates and dispatches on success', async () => {
    const result = await controller.registerPrint({
      billItemIds: ['item-1', 'item-2'],
    });
    expect(result).toEqual({ ok: true });
    expect(mockPrintSettingsService.assertPrintable).toHaveBeenCalledWith([
      'item-1',
      'item-2',
    ]);
    expect(mockPrintSettingsService.dispatchAfterPrint).toHaveBeenCalledWith([
      'item-1',
      'item-2',
    ]);
  });
});
