import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LoginImage } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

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
    let titles = body.title ? (Array.isArray(body.title) ? body.title : [body.title]) : [];
    let subtitles = body.subtitle ? (Array.isArray(body.subtitle) ? body.subtitle : [body.subtitle]) : [];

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
    const filePath = path.join(process.cwd(), 'uploads', 'login-images', image.filename);
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        console.error('Failed to delete file:', filePath, err);
      }
    }

    return { success: true };
  }

  async getAllSettings() {
    const settings = await this.prisma.siteSetting.findMany();
    return settings.reduce((acc, curr) => {
      acc[curr.key] = curr.value;
      return acc;
    }, {});
  }

  async updateSetting(key: string, value: string) {
    return this.prisma.siteSetting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
  }

  async saveLogo(file: Express.Multer.File) {
    const setting = await this.updateSetting('lab_logo', file.filename);
    return setting;
  }

  async saveLetterhead(file: Express.Multer.File) {
    const setting = await this.updateSetting('lab_letterhead', file.filename);
    return setting;
  }
}
