import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Swagger Documentation
  const config = new DocumentBuilder()
    .setTitle('LIS Enterprise API')
    .setDescription(
      'The laboratory information management system API specification.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Enter JWT token from /auth/login',
      },
      'JWT-auth',
    )
    .addTag('Auth', 'Authentication & user registration')
    .addTag('Patients', 'Patient management')
    .addTag('Bills', 'Billing & payment management')
    .addTag('Tests', 'Laboratory test catalog & parameters')
    .addTag('Test Packages', 'Test package/panel management')
    .addTag('Results', 'Test result entry, verification & authorization')
    .addTag('Departments', 'Department management')
    .addTag('Users', 'User account management')
    .addTag('RBAC', 'Role-based access control (roles & permissions)')
    .addTag('Dashboard', 'Dashboard statistics & analytics')
    .addTag('Audit Logs', 'Audit trail logs')
    .addTag('Site Settings', 'Site-wide settings & branding')
    .addTag('Dev', 'Development / seed utilities (disabled in production)')
    .addTag('Test Antibiotics', 'Antibiotic reference data')
    .addTag('Test Methods', 'Test method reference data')
    .addTag('Test Organisms', 'Organism reference data')
    .addTag('Test Sources', 'Test source reference data')
    .addTag('Test Units', 'Test unit reference data')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  // Cookie parser (for httpOnly auth cookies)
  app.use(cookieParser());

  // Security
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // CORS - allow frontend to connect (comma-separated origins from env)
  const corsOrigins = process.env.CORS_ORIGINS || 'http://localhost:5173';
  const origins = corsOrigins
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  // In development, allow any localhost origin (handles dynamic Vite ports)
  app.enableCors({
    origin: (origin, callback) => {
      if (
        !origin ||
        origins.includes(origin) ||
        /^https?:\/\/localhost(:\d+)?$|^https?:\/\/127\.0\.0\.1(:\d+)?$/.test(
          origin,
        )
      ) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
    // let the browser read list totals (bills worklist truncation notice)
    exposedHeaders: ['X-Total-Count'],
  });
  console.log(`🔓 CORS enabled for: ${corsOrigins}`);

  // Validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  await app.listen(3000);
  console.log('🚀 LIS Backend running on http://localhost:3000');
}

bootstrap();
