import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LoginImage } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

// Maps branding image type → legacy site_settings key for backward compatibility
export const BRANDING_TYPE_KEYS: Record<string, string> = {
  logo: 'lab_logo',
  letterhead: 'lab_letterhead',
  footer: 'lab_footer',
  watermark: 'lab_watermark',
};

@Injectable()
export class SiteSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getLoginImages() {
    return this.prisma.loginImage.findMany({
      orderBy: { createdAt: 'asc' },
    });
  }

  async uploadImages(files: Express.Multer.File[], body: any) {
    const records: LoginImage[] = [];

    // Parse titles and subtitles if sent as arrays (for multiple files)
    const titles = body.title
      ? Array.isArray(body.title)
        ? body.title
        : [body.title]
      : [];
    const subtitles = body.subtitle
      ? Array.isArray(body.subtitle)
        ? body.subtitle
        : [body.subtitle]
      : [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const title = titles[i] || null;
      const subtitle = subtitles[i] || null;

      const record = await this.prisma.loginImage.create({
        data: {
          filename: file.filename,
          title,
          subtitle,
        },
      });
      records.push(record);
    }
    return records;
  }

  async deleteLoginImage(id: string) {
    const image = await this.prisma.loginImage.findUnique({ where: { id } });
    if (!image) throw new NotFoundException('Image not found');

    // Delete record
    await this.prisma.loginImage.delete({ where: { id } });

    // Try to delete file
    this.removeFile(
      path.join(process.cwd(), 'uploads', 'login-images', image.filename),
    );

    return { success: true };
  }

  // ─── Branding Images ──────────────────────────────────────────

  /**
   * List branding images. Optional type filter: "logo" | "letterhead" | "footer" | "watermark".
   */
  async getBrandingImages(type?: string) {
    return this.prisma.brandingImage.findMany({
      where: type ? { type } : undefined,
      orderBy: [{ type: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
  }

  /**
   * Save a branding image, replacing any previous image of the same type
   * (keeps a single "current" asset per type, matching legacy behavior).
   */
  async saveBrandingImage(
    file: Express.Multer.File,
    type: string,
    title?: string,
  ) {
    // Remove previous image of the same type (DB row + file on disk)
    const previous = await this.prisma.brandingImage.findMany({
      where: { type },
    });
    for (const old of previous) {
      await this.prisma.brandingImage.delete({ where: { id: old.id } });
      this.removeFile(
        path.join(process.cwd(), 'uploads', 'branding', old.filename),
      );
    }

    return this.prisma.brandingImage.create({
      data: {
        type,
        filename: file.filename,
        title: title || null,
      },
    });
  }

  async deleteBrandingImage(id: string) {
    const image = await this.prisma.brandingImage.findUnique({ where: { id } });
    if (!image) throw new NotFoundException('Branding image not found');

    await this.prisma.brandingImage.delete({ where: { id } });
    this.removeFile(
      path.join(process.cwd(), 'uploads', 'branding', image.filename),
    );

    return { success: true };
  }

  private removeFile(filePath: string) {
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        console.error('Failed to delete file:', filePath, err);
      }
    }
  }

  // ─── Legacy branding setters (kept for the old /logo, /letterhead... endpoints) ──

  async saveLogo(file: Express.Multer.File) {
    return this.saveBrandingImage(file, 'logo');
  }

  async saveLetterhead(file: Express.Multer.File) {
    return this.saveBrandingImage(file, 'letterhead');
  }

  async saveFooter(file: Express.Multer.File) {
    return this.saveBrandingImage(file, 'footer');
  }

  async saveWatermark(file: Express.Multer.File) {
    return this.saveBrandingImage(file, 'watermark');
  }

  // ─── Settings ─────────────────────────────────────────────────

  async getAllSettings() {
    const settings = await this.prisma.siteSetting.findMany();
    const acc: Record<string, string> = settings.reduce(
      (acc, curr) => {
        acc[curr.key] = curr.value;
        return acc;
      },
      {} as Record<string, string>,
    );

    // Backward-compatible projection: expose branding filenames under the
    // legacy lab_* keys so existing consumers (email, invoice, report) keep working.
    const branding = await this.prisma.brandingImage.findMany();
    for (const img of branding) {
      const legacyKey = BRANDING_TYPE_KEYS[img.type];
      if (legacyKey) acc[legacyKey] = img.filename;
    }

    return acc;
  }

  async updateSetting(key: string, value: string) {
    return this.prisma.siteSetting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
  }
}
