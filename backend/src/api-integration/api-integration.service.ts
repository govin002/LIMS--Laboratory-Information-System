import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { PrismaService } from '../prisma/prisma.service';
import { firstValueFrom } from 'rxjs';
import { v4 as uuidv4 } from 'uuid';

/** Shape of an API integration configuration stored in site_settings JSON */
export interface ApiIntegrationConfig {
  url: string;
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT';
  timeout: number; // ms

  auth: {
    type: 'none' | 'bearer' | 'basic' | 'oauth2';
    bearerToken?: string;
    basicUsername?: string;
    basicPassword?: string;
    oauth2TokenUrl?: string;
    oauth2ClientId?: string;
    oauth2ClientSecret?: string;
  };

  headers?: Record<string, string>; // Extra custom headers

  // Result API specific
  resultFieldMapping?: {
    analyzerId?: string;
    barcodeNo?: string;
    analyteCode?: string;
    result?: string;
    parameterName?: string;
    unit?: string;
    flag?: string;
    refRange?: string;
    analyzerOrderId?: string;
    resultReceivedAt?: string;
  };

  // Work Order API specific
  orderFieldMapping?: {
    barcodeNo?: string;
    uhid?: string;
    patientName?: string;
    gender?: string;
    dob?: string;
    ordersArray?: string; // JSON path to orders array
    analytesArray?: string;
    analyzerId?: string;
    analyteCode?: string;
    analyzerOrderId?: string;
    parameterName?: string;
    specimenType?: string;
  };

  successCodes?: number[]; // e.g. [200, 201, 202]
  successResponseField?: string; // e.g. "status"
  successResponseValue?: string; // e.g. "success"

  schedule?: {
    enabled: boolean;
    intervalMinutes: number; // e.g. 5, 10, 30
  };

  /** Analyzer IDs to poll for work orders (only used when scheduling is enabled) */
  analyzers?: string[];

  isActive: boolean;
}

/** Default config factory */
export function defaultResultApiConfig(): ApiIntegrationConfig {
  return {
    url: '',
    endpoint: '/api/lab-results',
    method: 'POST',
    timeout: 30000,
    auth: { type: 'none' },
    successCodes: [200, 201, 202],
    schedule: { enabled: false, intervalMinutes: 5 },
    isActive: false,
    resultFieldMapping: {
      analyzerId: 'analyzer_id',
      barcodeNo: 'barcode_no',
      analyteCode: 'analyte_code',
      result: 'result',
      parameterName: 'parameter_name',
      unit: 'unit',
      flag: 'flag',
      refRange: 'refrange',
      analyzerOrderId: 'analyzer_order_id',
      resultReceivedAt: 'result_received_at',
    },
  };
}

export function defaultWorkOrderApiConfig(): ApiIntegrationConfig {
  return {
    url: '',
    endpoint: '/api/work-orders?analyzer_id={analyzer_id}',
    method: 'GET',
    timeout: 30000,
    auth: { type: 'none' },
    successCodes: [200],
    schedule: { enabled: false, intervalMinutes: 5 },
    isActive: false,
    orderFieldMapping: {
      barcodeNo: 'barcode_no',
      uhid: 'uhid',
      patientName: 'patient_name',
      gender: 'gender',
      dob: 'dob_ad',
      ordersArray: 'orders',
      analytesArray: 'analytes',
      analyzerId: 'analyzer_id',
      analyteCode: 'analyte_code',
      analyzerOrderId: 'analyzer_order_id',
      parameterName: 'parameter_name',
      specimenType: 'specimen_type',
    },
  };
}

@Injectable()
export class ApiIntegrationService {
  private readonly CONFIG_KEYS = {
    result: 'result_api_config',
    workOrder: 'work_order_api_config',
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly httpService: HttpService,
  ) {}

  // ── Config CRUD ───────────────────────────────────────────────

  async getConfig(key: 'result' | 'workOrder'): Promise<ApiIntegrationConfig> {
    const settingKey = this.CONFIG_KEYS[key];
    try {
      const setting = await this.prisma.siteSetting.findUnique({
        where: { key: settingKey },
      });
      if (!setting) {
        return key === 'result'
          ? defaultResultApiConfig()
          : defaultWorkOrderApiConfig();
      }
      try {
        return JSON.parse(setting.value) as ApiIntegrationConfig;
      } catch {
        return key === 'result'
          ? defaultResultApiConfig()
          : defaultWorkOrderApiConfig();
      }
    } catch (error) {
      // Database unavailable - return default config
      console.warn(
        `⚠️  Could not fetch ${key} config (database unavailable): `,
        (error as Error).message,
      );
      return key === 'result'
        ? defaultResultApiConfig()
        : defaultWorkOrderApiConfig();
    }
  }

  async saveConfig(
    key: 'result' | 'workOrder',
    config: ApiIntegrationConfig,
  ): Promise<ApiIntegrationConfig> {
    const settingKey = this.CONFIG_KEYS[key];

    // Validate required fields
    if (!config.url) throw new BadRequestException('API URL is required');
    if (!config.endpoint)
      throw new BadRequestException('Endpoint path is required');
    if (
      config.auth.type === 'basic' &&
      (!config.auth.basicUsername || !config.auth.basicPassword)
    ) {
      throw new BadRequestException(
        'Basic auth requires username and password',
      );
    }
    if (config.auth.type === 'bearer' && !config.auth.bearerToken) {
      throw new BadRequestException('Bearer token is required');
    }

    await this.prisma.siteSetting.upsert({
      where: { key: settingKey },
      create: { key: settingKey, value: JSON.stringify(config) },
      update: { value: JSON.stringify(config) },
    });

    return config;
  }

  async deleteConfig(key: 'result' | 'workOrder'): Promise<void> {
    const settingKey = this.CONFIG_KEYS[key];
    try {
      await this.prisma.siteSetting.delete({ where: { key: settingKey } });
    } catch {
      // Not found — no-op
    }
  }

  // ── Test & Send ───────────────────────────────────────────────

  async testResultApi(config: ApiIntegrationConfig): Promise<any> {
    const fullUrl = `${config.url.replace(/\/+$/, '')}${config.endpoint}`;

    // Build a representative test payload
    const testPayload = [
      {
        [config.resultFieldMapping?.analyzerId || 'analyzer_id']:
          'TEST-ANALYZER-01',
        [config.resultFieldMapping?.barcodeNo || 'barcode_no']:
          'TEST-SAMPLE-001',
        [config.resultFieldMapping?.analyteCode || 'analyte_code']: 'GLU',
        [config.resultFieldMapping?.result || 'result']: '98',
        [config.resultFieldMapping?.parameterName || 'parameter_name']:
          'Glucose',
        [config.resultFieldMapping?.unit || 'unit']: 'mg/dL',
        [config.resultFieldMapping?.flag || 'flag']: '',
        [config.resultFieldMapping?.refRange || 'refrange']: '70-110',
        [config.resultFieldMapping?.analyzerOrderId || 'analyzer_order_id']:
          'TEST-ORD-001',
        [config.resultFieldMapping?.resultReceivedAt || 'result_received_at']:
          new Date().toISOString(),
      },
    ];

    return this.executeHttpCall(
      fullUrl,
      config.method,
      'result',
      config,
      testPayload,
    );
  }

  async testWorkOrderApi(config: ApiIntegrationConfig): Promise<any> {
    const fullUrl = `${config.url.replace(/\/+$/, '')}${config.endpoint.replace('{analyzer_id}', 'TEST-ANALYZER-01')}`;

    // For GET, no body; for POST, send a minimal request
    const body =
      config.method === 'GET'
        ? undefined
        : { test: true, analyzer_id: 'TEST-ANALYZER-01' };

    return this.executeHttpCall(
      fullUrl,
      config.method,
      'workOrder',
      config,
      body,
    );
  }

  /**
   * Send actual completed results for a set of bill items.
   * Called when results are verified/dispatched.
   */
  async sendResults(billItemIds: string[]): Promise<any> {
    const config = await this.getConfig('result');
    if (!config.isActive)
      return { success: false, message: 'Result API is not active' };

    // Fetch the results data
    const results = await this.buildResultPayload(billItemIds, config);
    if (results.length === 0)
      return { success: false, message: 'No results to send' };

    const fullUrl = `${config.url.replace(/\/+$/, '')}${config.endpoint}`;
    return this.executeHttpCall(
      fullUrl,
      config.method,
      'result',
      config,
      results,
    );
  }

  /**
   * Fetch work orders from the external system for a given analyzer.
   */
  async fetchWorkOrders(analyzerId: string): Promise<any> {
    const config = await this.getConfig('workOrder');
    if (!config.isActive)
      return { success: false, message: 'Work Order API is not active' };

    const fullUrl = `${config.url.replace(/\/+$/, '')}${config.endpoint.replace('{analyzer_id}', analyzerId)}`;
    return this.executeHttpCall(
      fullUrl,
      config.method,
      'workOrder',
      config,
      undefined,
    );
  }

  // ── Logs ──────────────────────────────────────────────────────

  async getLogs(limit = 50, offset = 0) {
    const [logs, total] = await Promise.all([
      this.prisma.apiIntegrationLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.apiIntegrationLog.count(),
    ]);
    return { logs, total, limit, offset };
  }

  async clearLogs() {
    await this.prisma.apiIntegrationLog.deleteMany();
    return { success: true };
  }

  // ── Private ───────────────────────────────────────────────────

  /**
   * Execute an HTTP call with authentication and audit logging.
   * @param integrationKey Logical key stored in the audit log (e.g. 'result_api', 'work_order_api')
   */
  private async executeHttpCall(
    url: string,
    method: string,
    integrationKey: string,
    config: ApiIntegrationConfig,
    body?: any,
  ): Promise<any> {
    const startTime = Date.now();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(config.headers || {}),
    };

    // Apply auth
    if (config.auth.type === 'bearer' && config.auth.bearerToken) {
      headers['Authorization'] = `Bearer ${config.auth.bearerToken}`;
    } else if (config.auth.type === 'basic' && config.auth.basicUsername) {
      const encoded = Buffer.from(
        `${config.auth.basicUsername}:${config.auth.basicPassword || ''}`,
      ).toString('base64');
      headers['Authorization'] = `Basic ${encoded}`;
    }

    // Build safe copy of headers for logging — mask credentials
    const safeHeaders = this.sanitizeHeaders(headers);

    let request$: any;
    switch (method) {
      case 'GET':
        request$ = this.httpService.get(url, {
          headers,
          timeout: config.timeout,
        });
        break;
      case 'PUT':
        request$ = this.httpService.put(url, body, {
          headers,
          timeout: config.timeout,
        });
        break;
      case 'POST':
      default:
        request$ = this.httpService.post(url, body, {
          headers,
          timeout: config.timeout,
        });
        break;
    }

    try {
      const response = await firstValueFrom(request$);
      const duration = Date.now() - startTime;
      const responseData = (response as any).data;

      // Determine success based on status codes and optional response field
      const successCodes = config.successCodes || [200, 201, 202];
      const httpOk = successCodes.includes((response as any).status);

      let semanticOk = true;
      if (
        config.successResponseField &&
        config.successResponseValue &&
        responseData
      ) {
        const actualValue = this.getNestedValue(
          responseData,
          config.successResponseField,
        );
        semanticOk =
          String(actualValue) === String(config.successResponseValue);
      }

      const success = httpOk && semanticOk;

      // Log the call
      await this.logCall({
        integrationKey,
        direction: 'outgoing',
        endpoint: url,
        httpMethod: method,
        requestHeaders: safeHeaders,
        requestBody: body || null,
        responseStatus: (response as any).status,
        responseBody: responseData,
        success,
        errorMessage: success
          ? null
          : `HTTP ${(response as any).status} / semantic check failed`,
        durationMs: duration,
      });

      return {
        success,
        status: (response as any).status,
        data: responseData,
        duration,
      };
    } catch (error: any) {
      const duration = Date.now() - startTime;
      const errorMsg = error.message || 'Unknown error';
      const statusCode = error.response?.status || 0;

      await this.logCall({
        integrationKey,
        direction: 'outgoing',
        endpoint: url,
        httpMethod: method,
        requestHeaders: safeHeaders,
        requestBody: body || null,
        responseStatus: statusCode,
        responseBody: error.response?.data || null,
        success: false,
        errorMessage: errorMsg,
        durationMs: duration,
      });

      return { success: false, status: statusCode, error: errorMsg, duration };
    }
  }

  /** Mask sensitive values in request headers before persisting to the audit log. */
  private sanitizeHeaders(
    headers: Record<string, string>,
  ): Record<string, string> {
    const safe: Record<string, string> = {};
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() === 'authorization') {
        // Preserve the auth type prefix but mask the credential portion
        const colonIdx = value.indexOf(' ');
        if (colonIdx > 0) {
          safe[key] = value.substring(0, colonIdx + 1) + '***MASKED***';
        } else {
          safe[key] = '***MASKED***';
        }
      } else {
        safe[key] = value;
      }
    }
    return safe;
  }

  private async logCall(data: {
    integrationKey: string;
    direction: string;
    endpoint: string;
    httpMethod: string;
    requestHeaders?: any;
    requestBody?: any;
    responseStatus?: number;
    responseBody?: any;
    success: boolean;
    errorMessage?: string | null;
    durationMs?: number;
  }) {
    await this.prisma.apiIntegrationLog.create({
      data: {
        id: uuidv4(),
        integrationKey: data.integrationKey,
        direction: data.direction,
        endpoint: data.endpoint,
        httpMethod: data.httpMethod,
        requestHeaders: data.requestHeaders || undefined,
        requestBody: data.requestBody || undefined,
        responseStatus: data.responseStatus || null,
        responseBody: data.responseBody || undefined,
        success: data.success,
        errorMessage: data.errorMessage || null,
        durationMs: data.durationMs || null,
      },
    });
  }

  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  private async buildResultPayload(
    billItemIds: string[],
    config: ApiIntegrationConfig,
  ): Promise<any[]> {
    const results: any[] = [];

    for (const billItemId of billItemIds) {
      const billItem = await this.prisma.billItem.findUnique({
        where: { id: billItemId },
        include: {
          test: true,
          specimen: {
            include: {
              testResults: {
                include: {
                  parameterResults: {
                    include: {
                      parameter: {
                        include: { unitRef: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!billItem?.specimen?.testResults?.[0]?.parameterResults) continue;

      for (const pr of billItem.specimen.testResults[0].parameterResults) {
        const fm = config.resultFieldMapping || {};
        const record: any = {
          [fm.analyzerId || 'analyzer_id']: billItem.test?.code || '',
          [fm.barcodeNo || 'barcode_no']: billItem.specimen.barcode,
          [fm.analyteCode || 'analyte_code']:
            pr.parameter?.code || pr.parameter?.name || pr.parameterId,
          [fm.result || 'result']: pr.value || '',
          [fm.parameterName || 'parameter_name']: pr.parameter?.name || '',
          [fm.unit || 'unit']:
            pr.parameter?.unitRef?.name || pr.parameter?.unitId || '',
          [fm.flag || 'flag']: pr.isAbnormal ? 'HIGH' : '',
          [fm.refRange || 'refrange']: pr.parameter?.referenceRange || '',
          [fm.analyzerOrderId || 'analyzer_order_id']: billItemId,
          [fm.resultReceivedAt || 'result_received_at']:
            new Date().toISOString(),
        };
        results.push(record);
      }
    }

    return results;
  }
}
