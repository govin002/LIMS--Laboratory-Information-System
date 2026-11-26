import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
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
import { TestUnitsModule } from './test-units/test-units.module';
import { TestMethodsModule } from './test-methods/test-methods.module';
import { TestSourcesModule } from './test-sources/test-sources.module';
import { TestOrganismsModule } from './test-organisms/test-organisms.module';
import { TestAntibioticsModule } from './test-antibiotics/test-antibiotics.module';
import { UsersModule } from './users/users.module';
import { AuditLogsModule } from './audit-logs/audit-logs.module';
import { BillWorkflowModule } from './bill-workflow/bill-workflow.module';
import { TestCommentsModule } from './test-comments/test-comments.module';
import { WorkflowConfigModule } from './workflow-config/workflow-config.module';
import { ClientsModule } from './clients/clients.module';
import { OutsourceModule } from './outsource/outsource.module';
import { MonitoringModule } from './monitoring/monitoring.module';
import { BillSummaryModule } from './bill-summary/bill-summary.module';
import { MonitoringDashboardModule } from './monitoring-dashboard/monitoring-dashboard.module';
import { AnalyzersModule } from './analyzers/analyzers.module';
import { ResultsExportModule } from './results-export/results-export.module';
import { ApiIntegrationModule } from './api-integration/api-integration.module';
import { EmailModule } from './email/email.module';
import { SuperadminModule } from './rbac/superadmin.module';
import { AnalyteCodesModule } from './analyte-codes/analyte-codes.module';
import { AnalyteMappingsModule } from './analyte-mappings/analyte-mappings.module';
import { DevModule } from './dev/dev.module';
import { PdfExportModule } from './pdf-export/pdf-export.module';
import { PrintSettingsModule } from './print-settings/print-settings.module';
import { PatientTestDetailsModule } from './patient-test-details/patient-test-details.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      {
        name: 'short',
        ttl: 2000,
        limit: 30,
      },
      {
        name: 'medium',
        ttl: 60000,
        limit: 100,
      },
    ]),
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
    TestUnitsModule,
    TestMethodsModule,
    TestSourcesModule,
    TestOrganismsModule,
    TestAntibioticsModule,
    UsersModule,
    AuditLogsModule,
    BillWorkflowModule,
    TestCommentsModule,
    WorkflowConfigModule,
    ClientsModule,
    OutsourceModule,
    MonitoringModule,
    BillSummaryModule,
    MonitoringDashboardModule,
    AnalyzersModule,
    ResultsExportModule,
    PatientTestDetailsModule,
    ApiIntegrationModule,
    EmailModule,
    AnalyteCodesModule,
    AnalyteMappingsModule,
    PrintSettingsModule,
    PdfExportModule,
    SuperadminModule,
    ...(process.env.NODE_ENV !== 'production' ? [DevModule] : []),
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
