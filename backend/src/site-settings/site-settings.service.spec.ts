import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import {
  SiteSettingsService,
  BRANDING_TYPE_KEYS,
} from './site-settings.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SiteSettingsService', () => {
  let service: SiteSettingsService;
  /** Real temp dir standing in for <cwd>/uploads so removeFile's real fs
      calls are exercised without touching project files. */
  let tmpUploads: string;

  const loginImage = {
    id: 'li-1',
    filename: 'login-a.png',
    title: 'T',
    subtitle: null,
  };
  const brandingImage = {
    id: 'br-1',
    type: 'logo',
    filename: 'logo.png',
    title: null,
  };

  const prisma = {
    loginImage: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    brandingImage: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    siteSetting: {
      findMany: jest.fn(),
      upsert: jest.fn(),
    },
  };

  const file = (name: string): Express.Multer.File =>
    ({
      filename: name,
      originalname: name,
      size: 10,
      buffer: Buffer.alloc(10),
    }) as any;

  /** Create a real file inside the fake uploads tree; returns its absolute path. */
  const putUpload = (...parts: string[]) => {
    const dir = path.join(tmpUploads, ...parts.slice(0, -1));
    fs.mkdirSync(dir, { recursive: true });
    const p = path.join(dir, parts[parts.length - 1]);
    fs.writeFileSync(p, 'x');
    return p;
  };

  beforeAll(() => {
    tmpUploads = fs.mkdtempSync(path.join(os.tmpdir(), 'site-settings-spec-'));
    jest.spyOn(process, 'cwd').mockReturnValue(tmpUploads);
  });

  afterAll(() => {
    (process.cwd as jest.Mock).mockRestore();
    fs.rmSync(tmpUploads, { recursive: true, force: true });
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SiteSettingsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<SiteSettingsService>(SiteSettingsService);
    jest.clearAllMocks();
  });

  // ─── Login images ────────────────────────────────────────

  describe('getLoginImages', () => {
    it('lists login images ordered by createdAt', async () => {
      prisma.loginImage.findMany.mockResolvedValue([loginImage]);
      const out = await service.getLoginImages();
      expect(out).toEqual([loginImage]);
      expect(prisma.loginImage.findMany).toHaveBeenCalledWith({
        orderBy: { createdAt: 'asc' },
      });
    });
  });

  describe('uploadImages', () => {
    it('creates a row per file with paired title/subtitle', async () => {
      prisma.loginImage.create.mockResolvedValue(loginImage);
      const out = await service.uploadImages([file('a.png'), file('b.png')], {
        title: ['T1', 'T2'],
        subtitle: 'S1',
      });
      expect(out).toHaveLength(2);
      // Scalar subtitle is broadcast to a 1-element array: only the FIRST
      // file gets 'S1'; the second has none → null.
      const first = prisma.loginImage.create.mock.calls[0][0].data;
      const second = prisma.loginImage.create.mock.calls[1][0].data;
      expect(first).toEqual({ filename: 'a.png', title: 'T1', subtitle: 'S1' });
      expect(second).toEqual({
        filename: 'b.png',
        title: 'T2',
        subtitle: null,
      });
    });

    it('nulls title/subtitle when not provided', async () => {
      prisma.loginImage.create.mockResolvedValue(loginImage);
      await service.uploadImages([file('c.png')], {});
      expect(prisma.loginImage.create.mock.calls[0][0].data).toEqual({
        filename: 'c.png',
        title: null,
        subtitle: null,
      });
    });
  });

  describe('deleteLoginImage', () => {
    it('deletes the DB row and the file on disk', async () => {
      putUpload('login-images', 'login-a.png');
      prisma.loginImage.findUnique.mockResolvedValue(loginImage);
      prisma.loginImage.delete.mockResolvedValue(loginImage);

      const out = await service.deleteLoginImage('li-1');
      expect(out).toEqual({ success: true });
      expect(prisma.loginImage.delete).toHaveBeenCalledWith({
        where: { id: 'li-1' },
      });
      expect(
        fs.existsSync(
          path.join(tmpUploads, 'uploads', 'login-images', 'login-a.png'),
        ),
      ).toBe(false);
    });

    it('succeeds even when the file is already gone', async () => {
      prisma.loginImage.findUnique.mockResolvedValue(loginImage);
      prisma.loginImage.delete.mockResolvedValue(loginImage);
      const out = await service.deleteLoginImage('li-1');
      expect(out).toEqual({ success: true });
    });

    it('throws NotFound when the image does not exist', async () => {
      prisma.loginImage.findUnique.mockResolvedValue(null);
      await expect(service.deleteLoginImage('missing')).rejects.toThrow(
        new NotFoundException('Image not found'),
      );
      expect(prisma.loginImage.delete).not.toHaveBeenCalled();
    });
  });

  // ─── Branding images ─────────────────────────────────────

  describe('getBrandingImages', () => {
    it('filters by type when given', async () => {
      prisma.brandingImage.findMany.mockResolvedValue([brandingImage]);
      await service.getBrandingImages('logo');
      expect(prisma.brandingImage.findMany).toHaveBeenCalledWith({
        where: { type: 'logo' },
        orderBy: [{ type: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }],
      });
    });

    it('lists all when no type given', async () => {
      prisma.brandingImage.findMany.mockResolvedValue([]);
      await service.getBrandingImages();
      expect(prisma.brandingImage.findMany).toHaveBeenCalledWith({
        where: undefined,
        orderBy: [{ type: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }],
      });
    });
  });

  describe('saveBrandingImage', () => {
    it('replaces the previous image of the same type and deletes its file', async () => {
      putUpload('branding', 'old-logo.png');
      prisma.brandingImage.findMany.mockResolvedValue([brandingImage]);
      prisma.brandingImage.delete.mockResolvedValue(brandingImage);
      prisma.brandingImage.create.mockResolvedValue({
        ...brandingImage,
        filename: 'new-logo.png',
      });

      const out = await service.saveBrandingImage(
        file('new-logo.png'),
        'logo',
        'New Logo',
      );
      expect(out.filename).toBe('new-logo.png');
      expect(prisma.brandingImage.delete).toHaveBeenCalledWith({
        where: { id: 'br-1' },
      });
      expect(
        fs.existsSync(
          path.join(tmpUploads, 'uploads', 'branding', 'old-logo.png'),
        ),
      ).toBe(false);
      expect(prisma.brandingImage.create).toHaveBeenCalledWith({
        data: { type: 'logo', filename: 'new-logo.png', title: 'New Logo' },
      });
    });

    it('keeps other types untouched (only same-type rows are replaced)', async () => {
      prisma.brandingImage.findMany.mockResolvedValue([]); // no previous 'letterhead'
      prisma.brandingImage.create.mockResolvedValue({
        id: 'br-2',
        type: 'letterhead',
        filename: 'lh.png',
      });

      await service.saveBrandingImage(file('lh.png'), 'letterhead');
      expect(prisma.brandingImage.delete).not.toHaveBeenCalled();
      expect(prisma.brandingImage.create).toHaveBeenCalledWith({
        data: { type: 'letterhead', filename: 'lh.png', title: null },
      });
    });
  });

  describe('deleteBrandingImage', () => {
    it('deletes the row and the file', async () => {
      putUpload('branding', 'logo.png');
      prisma.brandingImage.findUnique.mockResolvedValue(brandingImage);
      prisma.brandingImage.delete.mockResolvedValue(brandingImage);

      const out = await service.deleteBrandingImage('br-1');
      expect(out).toEqual({ success: true });
      expect(
        fs.existsSync(path.join(tmpUploads, 'uploads', 'branding', 'logo.png')),
      ).toBe(false);
    });

    it('throws NotFound when missing', async () => {
      prisma.brandingImage.findUnique.mockResolvedValue(null);
      await expect(service.deleteBrandingImage('missing')).rejects.toThrow(
        new NotFoundException('Branding image not found'),
      );
      expect(prisma.brandingImage.delete).not.toHaveBeenCalled();
    });
  });

  describe('legacy setters', () => {
    it.each([
      ['saveLogo', 'logo'],
      ['saveLetterhead', 'letterhead'],
      ['saveFooter', 'footer'],
      ['saveWatermark', 'watermark'],
    ])(
      '%s delegates to saveBrandingImage with type %s',
      async (method, type) => {
        prisma.brandingImage.findMany.mockResolvedValue([]);
        prisma.brandingImage.create.mockResolvedValue({
          id: 'x',
          type,
          filename: 'f.png',
        });
        await (service as any)[method](file('f.png'));
        expect(prisma.brandingImage.create).toHaveBeenCalledWith({
          data: { type, filename: 'f.png', title: null },
        });
      },
    );
  });

  // ─── Settings KV ─────────────────────────────────────────

  describe('getAllSettings', () => {
    it('merges site settings and projects branding filenames onto legacy keys', async () => {
      prisma.siteSetting.findMany.mockResolvedValue([
        { key: 'orgName', value: 'Govinda Pathology' },
        { key: 'lab_logo', value: 'stale-row.png' }, // legacy row must be overridden by branding
      ]);
      prisma.brandingImage.findMany.mockResolvedValue([
        { type: 'logo', filename: 'branding-logo.png' },
        { type: 'watermark', filename: 'wm.png' },
        { type: 'unknown-type', filename: 'ignored.png' }, // no legacy key → skipped
      ]);

      const out = await service.getAllSettings();
      expect(out).toEqual({
        orgName: 'Govinda Pathology',
        lab_logo: 'branding-logo.png', // branding wins over the stale legacy row
        lab_watermark: 'wm.png',
      });
    });

    it('maps every BRANDING_TYPE_KEYS entry correctly', () => {
      expect(BRANDING_TYPE_KEYS).toEqual({
        logo: 'lab_logo',
        letterhead: 'lab_letterhead',
        footer: 'lab_footer',
        watermark: 'lab_watermark',
      });
    });
  });

  describe('updateSetting', () => {
    it('upserts by key', async () => {
      prisma.siteSetting.upsert.mockResolvedValue({
        key: 'orgName',
        value: 'X',
      });
      const out = await service.updateSetting('orgName', 'X');
      expect(out).toEqual({ key: 'orgName', value: 'X' });
      expect(prisma.siteSetting.upsert).toHaveBeenCalledWith({
        where: { key: 'orgName' },
        update: { value: 'X' },
        create: { key: 'orgName', value: 'X' },
      });
    });
  });
});
