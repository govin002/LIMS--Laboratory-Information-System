import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { SiteSettingsService } from './site-settings.service';
import { PrismaService } from '../prisma/prisma.service';

const mockPrismaService = {
  loginImage: {
    findMany: jest.fn(() => Promise.resolve([])),
    // Resolved type widened to `unknown` so per-test mockResolvedValue calls
    // can return full records (or null) without TS narrowing it to `null`.
    findUnique: jest.fn(() => Promise.resolve<unknown>(null)),
    create: jest.fn((dto) => Promise.resolve({ id: 'img-id', ...dto.data })),
    update: jest.fn((dto) =>
      Promise.resolve({ id: dto.where.id, filename: 'a.jpg', ...dto.data }),
    ),
    delete: jest.fn((dto) => Promise.resolve({ id: dto.where.id })),
  },
  brandingImage: {
    findMany: jest.fn(() => Promise.resolve([])),
    create: jest.fn((dto) => Promise.resolve({ id: 'brand-id', ...dto.data })),
    delete: jest.fn((dto) => Promise.resolve({ id: dto.where.id })),
  },
  siteSetting: {
    findMany: jest.fn(() => Promise.resolve([])),
    upsert: jest.fn((dto) =>
      Promise.resolve({ key: dto.where.key, value: dto.update.value }),
    ),
  },
};

describe('SiteSettingsService — login image captions', () => {
  let service: SiteSettingsService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SiteSettingsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<SiteSettingsService>(SiteSettingsService);
  });

  it('updates the title and subtitle of an existing login image', async () => {
    mockPrismaService.loginImage.findUnique.mockResolvedValue({
      id: 'img-1',
      filename: 'a.jpg',
      title: null,
      subtitle: null,
    });

    const result = await service.updateLoginImage('img-1', {
      title: 'State-of-the-art Laboratory',
      subtitle: 'Accurate results, every time',
    });

    expect(mockPrismaService.loginImage.update).toHaveBeenCalledWith({
      where: { id: 'img-1' },
      data: {
        title: 'State-of-the-art Laboratory',
        subtitle: 'Accurate results, every time',
      },
    });
    expect(result.title).toBe('State-of-the-art Laboratory');
  });

  it('trims surrounding whitespace', async () => {
    mockPrismaService.loginImage.findUnique.mockResolvedValue({ id: 'img-1' });

    await service.updateLoginImage('img-1', { title: '  Our Lab  ' });

    expect(mockPrismaService.loginImage.update).toHaveBeenCalledWith({
      where: { id: 'img-1' },
      data: { title: 'Our Lab' },
    });
  });

  it('clears a caption when an empty string is sent and leaves omitted fields alone', async () => {
    mockPrismaService.loginImage.findUnique.mockResolvedValue({ id: 'img-1' });

    await service.updateLoginImage('img-1', { title: '   ' });

    expect(mockPrismaService.loginImage.update).toHaveBeenCalledWith({
      where: { id: 'img-1' },
      data: { title: null },
    });
  });

  it('rejects a request that updates nothing', async () => {
    mockPrismaService.loginImage.findUnique.mockResolvedValue({ id: 'img-1' });

    await expect(service.updateLoginImage('img-1', {})).rejects.toThrow(
      BadRequestException,
    );
    expect(mockPrismaService.loginImage.update).not.toHaveBeenCalled();
  });

  it('throws NotFound when the image does not exist', async () => {
    mockPrismaService.loginImage.findUnique.mockResolvedValue(null);

    await expect(
      service.updateLoginImage('missing', { title: 'X' }),
    ).rejects.toThrow(NotFoundException);
    expect(mockPrismaService.loginImage.update).not.toHaveBeenCalled();
  });

  it('stores titles/subtitles sent with an upload (one per file)', async () => {
    const files = [
      { filename: 'one.jpg' },
      { filename: 'two.jpg' },
    ] as Express.Multer.File[];

    const records = await service.uploadImages(files, {
      title: ['First', 'Second'],
      subtitle: 'Shared subtitle',
    });

    expect(mockPrismaService.loginImage.create).toHaveBeenNthCalledWith(1, {
      data: {
        filename: 'one.jpg',
        title: 'First',
        subtitle: 'Shared subtitle',
      },
    });
    expect(mockPrismaService.loginImage.create).toHaveBeenNthCalledWith(2, {
      data: { filename: 'two.jpg', title: 'Second', subtitle: null },
    });
    expect(records).toHaveLength(2);
  });
});
