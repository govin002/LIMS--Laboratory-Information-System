import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
  Body,
  BadRequestException,
  Patch,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { diskStorage } from 'multer';
import { v4 as uuidv4 } from 'uuid';
import * as path from 'path';
import * as fs from 'fs';
import { SiteSettingsService } from './site-settings.service';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBody,
  ApiConsumes,
  ApiBearerAuth,
} from '@nestjs/swagger';

// Ensure upload directory exists
const uploadDir = path.join(process.cwd(), 'uploads', 'login-images');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Logo upload directory
const logoDir = path.join(process.cwd(), 'uploads', 'branding');
if (!fs.existsSync(logoDir)) {
  fs.mkdirSync(logoDir, { recursive: true });
}

@ApiTags('Site Settings')
@Controller('site-settings')
export class SiteSettingsController {
  constructor(private readonly service: SiteSettingsService) {}

  // Public endpoint to retrieve images for the login page
  @Get('login-images')
  @ApiOperation({
    summary: 'Get login page images',
    description:
      'Returns all uploaded login page images (public, no auth required).',
  })
  getLoginImages() {
    return this.service.getLoginImages();
  }

  // Admin endpoint to upload new images
  @Post('login-images')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AuthGuard('jwt'))
  @UseInterceptors(
    FilesInterceptor('images', 5, {
      storage: diskStorage({
        destination: uploadDir,
        filename: (req, file, cb) => {
          const ext = path.extname(file.originalname);
          const filename = `${uuidv4()}${ext}`;
          cb(null, filename);
        },
      }),
      fileFilter: (req, file, cb) => {
        if (!file.mimetype.match(/\/(jpg|jpeg|png|gif|webp)$/)) {
          return cb(
            new BadRequestException('Only image files are allowed!'),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  @ApiOperation({
    summary: 'Upload login images',
    description: 'Uploads up to 5 images for the login page carousel.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Images to upload',
    schema: {
      type: 'object',
      properties: {
        images: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          description: 'Image files (jpg, png, gif, webp) – max 5 files',
        },
      },
    },
  })
  uploadImages(
    @UploadedFiles() files: Express.Multer.File[],
    @Body() body: any,
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No files uploaded');
    }
    return this.service.uploadImages(files, body);
  }

  // ── Branding Images (consolidated) ─────────────────────────────

  // Public endpoint to list branding images (optionally filtered by type).
  // Public so the unauthenticated login page can show the lab logo/name.
  // The image files themselves are already served publicly under /uploads/branding.
  @Get('branding-images')
  @ApiOperation({
    summary: 'Get branding images',
    description:
      'Returns all branding images (logo, letterhead, footer, watermark). Optionally filter by ?type=logo|letterhead|footer|watermark. Public, no auth required.',
  })
  getBrandingImages(@Query('type') type?: string) {
    return this.service.getBrandingImages(type);
  }

  // Admin endpoint to upload a branding image of any type
  @Post('branding-images')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AuthGuard('jwt'))
  @UseInterceptors(
    FilesInterceptor('image', 1, {
      storage: diskStorage({
        destination: path.join(process.cwd(), 'uploads', 'branding'),
        filename: (req, file, cb) => {
          const ext = path.extname(file.originalname);
          const filename = `lab-branding-${uuidv4()}${ext}`;
          cb(null, filename);
        },
      }),
      fileFilter: (req, file, cb) => {
        if (!file.mimetype.match(/\/(jpg|jpeg|png|webp)$/)) {
          return cb(
            new BadRequestException(
              'Only image files (jpg, png, webp) are allowed!',
            ),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  @ApiOperation({
    summary: 'Upload a branding image',
    description:
      'Uploads a branding image (logo, letterhead, footer, watermark). Replaces the previous image of the same type.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Branding image file + type',
    schema: {
      type: 'object',
      properties: {
        image: {
          type: 'string',
          format: 'binary',
          description: 'Image file (jpg, png, webp)',
        },
        type: {
          type: 'string',
          enum: ['logo', 'letterhead', 'footer', 'watermark'],
          description: 'Branding asset type',
        },
        title: {
          type: 'string',
          description: 'Optional title/label for the asset',
        },
      },
      required: ['type'],
    },
  })
  uploadBrandingImage(
    @UploadedFiles() files: Express.Multer.File[],
    @Body() body: { type?: string; title?: string },
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No image file uploaded');
    }
    if (
      !body.type ||
      !['logo', 'letterhead', 'footer', 'watermark'].includes(body.type)
    ) {
      throw new BadRequestException(
        'type must be one of: logo, letterhead, footer, watermark',
      );
    }
    return this.service.saveBrandingImage(files[0], body.type, body.title);
  }

  // Admin endpoint to delete a branding image
  @Delete('branding-images/:id')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({
    summary: 'Delete a branding image',
    description: 'Removes a specific branding image by ID (and its file).',
  })
  @ApiParam({ name: 'id', description: 'Branding image UUID' })
  deleteBrandingImage(@Param('id') id: string) {
    return this.service.deleteBrandingImage(id);
  }

  // Admin endpoint for logo upload
  @Post('logo')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AuthGuard('jwt'))
  @UseInterceptors(
    FilesInterceptor('logo', 1, {
      storage: diskStorage({
        destination: path.join(process.cwd(), 'uploads', 'branding'),
        filename: (req, file, cb) => {
          const ext = path.extname(file.originalname);
          const filename = `lab-logo-${uuidv4()}${ext}`;
          cb(null, filename);
        },
      }),
      fileFilter: (req, file, cb) => {
        if (!file.mimetype.match(/\/(jpg|jpeg|png|webp)$/)) {
          return cb(
            new BadRequestException(
              'Only image files (jpg, png, webp) are allowed!',
            ),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  @ApiOperation({
    summary: 'Upload lab logo',
    description: 'Uploads the laboratory logo image for branding on reports.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Logo file',
    schema: {
      type: 'object',
      properties: {
        logo: {
          type: 'string',
          format: 'binary',
          description: 'Logo image file (jpg, png, webp)',
        },
      },
    },
  })
  uploadLogo(@UploadedFiles() files: Express.Multer.File[]) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No logo file uploaded');
    }
    return this.service.saveLogo(files[0]);
  }

  // Admin endpoint for letterhead upload
  @Post('letterhead')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AuthGuard('jwt'))
  @UseInterceptors(
    FilesInterceptor('letterhead', 1, {
      storage: diskStorage({
        destination: path.join(process.cwd(), 'uploads', 'branding'),
        filename: (req, file, cb) => {
          const ext = path.extname(file.originalname);
          const filename = `lab-letterhead-${uuidv4()}${ext}`;
          cb(null, filename);
        },
      }),
      fileFilter: (req, file, cb) => {
        if (!file.mimetype.match(/\/(jpg|jpeg|png|webp)$/)) {
          return cb(
            new BadRequestException(
              'Only image files (jpg, png, webp) are allowed!',
            ),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  @ApiOperation({
    summary: 'Upload letterhead',
    description: 'Uploads a letterhead image for report branding.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Letterhead file',
    schema: {
      type: 'object',
      properties: {
        letterhead: {
          type: 'string',
          format: 'binary',
          description: 'Letterhead image file (jpg, png, webp)',
        },
      },
    },
  })
  uploadLetterhead(@UploadedFiles() files: Express.Multer.File[]) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No letterhead file uploaded');
    }
    return this.service.saveLetterhead(files[0]);
  }

  // Admin endpoint for footer image upload
  @Post('footer')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AuthGuard('jwt'))
  @UseInterceptors(
    FilesInterceptor('footer', 1, {
      storage: diskStorage({
        destination: path.join(process.cwd(), 'uploads', 'branding'),
        filename: (req, file, cb) => {
          const ext = path.extname(file.originalname);
          const filename = `lab-footer-${uuidv4()}${ext}`;
          cb(null, filename);
        },
      }),
      fileFilter: (req, file, cb) => {
        if (!file.mimetype.match(/\/(jpg|jpeg|png|webp)$/)) {
          return cb(
            new BadRequestException(
              'Only image files (jpg, png, webp) are allowed!',
            ),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  @ApiOperation({
    summary: 'Upload footer image',
    description: 'Uploads a footer image for report/invoice branding.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Footer image file',
    schema: {
      type: 'object',
      properties: {
        footer: {
          type: 'string',
          format: 'binary',
          description: 'Footer image file (jpg, png, webp)',
        },
      },
    },
  })
  uploadFooter(@UploadedFiles() files: Express.Multer.File[]) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No footer file uploaded');
    }
    return this.service.saveFooter(files[0]);
  }

  // Admin endpoint for watermark image upload
  @Post('watermark')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AuthGuard('jwt'))
  @UseInterceptors(
    FilesInterceptor('watermark', 1, {
      storage: diskStorage({
        destination: path.join(process.cwd(), 'uploads', 'branding'),
        filename: (req, file, cb) => {
          const ext = path.extname(file.originalname);
          const filename = `lab-watermark-${uuidv4()}${ext}`;
          cb(null, filename);
        },
      }),
      fileFilter: (req, file, cb) => {
        if (!file.mimetype.match(/\/(jpg|jpeg|png|webp)$/)) {
          return cb(
            new BadRequestException(
              'Only image files (jpg, png, webp) are allowed!',
            ),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  @ApiOperation({
    summary: 'Upload watermark image',
    description:
      'Uploads a watermark image that appears as a semi-transparent overlay on reports and invoices.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Watermark image file',
    schema: {
      type: 'object',
      properties: {
        watermark: {
          type: 'string',
          format: 'binary',
          description: 'Watermark image file (jpg, png, webp)',
        },
      },
    },
  })
  uploadWatermark(@UploadedFiles() files: Express.Multer.File[]) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No watermark file uploaded');
    }
    return this.service.saveWatermark(files[0]);
  }

  @Delete('login-images/:id')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({
    summary: 'Delete a login image',
    description: 'Removes a specific login page image by ID.',
  })
  @ApiParam({ name: 'id', description: 'Login image UUID' })
  deleteLoginImage(@Param('id') id: string) {
    return this.service.deleteLoginImage(id);
  }

  // Generic settings endpoints
  @Get()
  @ApiOperation({
    summary: 'Get all site settings',
    description: 'Returns all site-wide configuration key-value pairs.',
  })
  getAllSettings() {
    return this.service.getAllSettings();
  }

  @Patch()
  @ApiBearerAuth('JWT-auth')
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({
    summary: 'Update a site setting',
    description:
      'Updates or creates a single site configuration key-value pair.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        key: {
          type: 'string',
          example: 'report_header',
          description: 'Setting key',
        },
        value: {
          type: 'string',
          example: 'City Lab',
          description: 'Setting value',
        },
      },
      required: ['key', 'value'],
    },
  })
  updateSetting(@Body() body: { key: string; value: string }) {
    if (!body.key || body.value === undefined) {
      throw new BadRequestException('Key and value are required');
    }
    return this.service.updateSetting(body.key, body.value);
  }
}
