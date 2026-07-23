import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { RbacModule } from './rbac/rbac.module';
import { SiteSettingsModule } from './site-settings/site-settings.module';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { TestsModule } from './tests/tests.module';
import { DepartmentsModule } from './departments/departments.module';
import { PatientsModule } from './patients/patients.module';
import { BillsModule } from './bills/bills.module';
import { ResultsModule } from './results/results.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { DoctorsModule } from './doctors/doctors.module';
import { TestUnitsModule } from './test-units/test-units.module';
import { TestMethodsModule } from './test-methods/test-methods.module';
import { TestSourcesModule } from './test-sources/test-sources.module';
import { TestOrganismsModule } from './test-organisms/test-organisms.module';
import { TestAntibioticsModule } from './test-antibiotics/test-antibiotics.module';
import { UsersModule } from './users/users.module';
import { AuditLogsModule } from './audit-logs/audit-logs.module';
import { TemplatesModule } from './templates/templates.module';
import { SignaturesModule } from './department-signatures/signatures.module';
import { BillWorkflowModule } from './bill-workflow/bill-workflow.module';
import { DevModule } from './dev/dev.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{
      name: 'short',
      ttl: 1000,
      limit: 10,
    }, {
      name: 'medium',
      ttl: 60000,
      limit: 100,
    }]),
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'uploads'),
      serveRoot: '/uploads/',
    }),
    PrismaModule,
    AuthModule,
    RbacModule,
    SiteSettingsModule,
    TestsModule,
    DepartmentsModule,
    PatientsModule,
    BillsModule,
    ResultsModule,
    DashboardModule,
    DoctorsModule,
    TestUnitsModule,
    TestMethodsModule,
    TestSourcesModule,
    TestOrganismsModule,
    TestAntibioticsModule,
    UsersModule,
    AuditLogsModule,
    TemplatesModule,
    SignaturesModule,
    BillWorkflowModule,
    ...(process.env.NODE_ENV !== 'production' ? [DevModule] : []),
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}