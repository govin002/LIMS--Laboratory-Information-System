import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password: string;
  fromEmail: string;
  fromName: string;
}

export interface SendEmailOptions {
  to: string;
  subject: string;
  text?: string;
  html?: string;
  attachments?: Array<{
    filename: string;
    content: string | Buffer;
    contentType?: string;
  }>;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: Transporter | null = null;
  private cachedConfig: SmtpConfig | null = null;

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Load SMTP config from site_settings (key='smtp_config').
   * Returns null if not configured.
   */
  async loadConfig(): Promise<SmtpConfig | null> {
    try {
      const setting = await this.prisma.siteSetting.findUnique({
        where: { key: 'smtp_config' },
      });
      if (!setting?.value) return null;
      const config = JSON.parse(setting.value) as SmtpConfig;
      // Trim whitespace from config fields to prevent issues like leading spaces in hostname
      config.host = (config.host || '').trim();
      config.username = (config.username || '').trim();
      config.password = (config.password || '').trim();
      config.fromEmail = (config.fromEmail || '').trim();
      config.fromName = (config.fromName || '').trim();
      if (!config.host || !config.username || !config.password) return null;
      this.cachedConfig = config;
      return config;
    } catch {
      this.logger.error('Failed to load SMTP config from site_settings');
      return null;
    }
  }

  /**
   * Get or create the nodemailer transporter based on stored config.
   */
  async getTransporter(): Promise<Transporter | null> {
    const config = this.cachedConfig || (await this.loadConfig());
    if (!config) return null;

    // Re-create transporter if config changed
    if (!this.transporter) {
      this.transporter = nodemailer.createTransport({
        pool: true,
        maxConnections: 5,
        maxMessages: 100,
        host: config.host,
        port: config.port,
        secure: config.secure,
        auth: {
          user: config.username,
          pass: config.password,
        },
        // Force IPv4 to avoid IPv6 DNS resolution issues
        family: 4,
        // Connection & socket timeouts
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
      } as any);
    }
    return this.transporter;
  }

  /**
   * Invalidate the cached transporter (call when config is updated).
   */
  invalidateCache() {
    if (this.transporter) {
      try {
        this.transporter.close();
      } catch {
        /* ignore */
      }
    }
    this.transporter = null;
    this.cachedConfig = null;
  }

  /**
   * Send an email using the configured SMTP settings.
   */
  async sendEmail(
    options: SendEmailOptions,
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const transporter = await this.getTransporter();
    if (!transporter) {
      return {
        success: false,
        error: 'SMTP not configured. Go to Settings > Email to configure.',
      };
    }

    const config = this.cachedConfig!;
    const fromAddress = config.fromEmail || config.username;
    const fromName = config.fromName || '';

    try {
      const info = await transporter.sendMail({
        from: fromName ? `"${fromName}" <${fromAddress}>` : fromAddress,
        to: options.to,
        subject: options.subject,
        text: options.text,
        html: options.html,
        attachments: options.attachments,
      });
      this.logger.log(`Email sent successfully: ${info.messageId}`);
      return { success: true, messageId: info.messageId };
    } catch (error: any) {
      this.logger.error(`Failed to send email: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  /**
   * Fetch lab/org name from site_settings.
   */
  private async getOrgName(): Promise<string> {
    try {
      const settings = await this.prisma.siteSetting.findMany({
        where: {
          key: { in: ['orgName', 'organizationName', 'lab_name', 'labName'] },
        },
      });
      const map: Record<string, string> = {};
      for (const s of settings) map[s.key] = s.value;
      return (
        map['orgName'] ||
        map['organizationName'] ||
        map['lab_name'] ||
        map['labName'] ||
        'Laboratory Information System'
      );
    } catch {
      return 'Laboratory Information System';
    }
  }

  /**
   * Send a test email to verify SMTP configuration.
   */
  async sendTestEmail(
    to: string,
  ): Promise<{ success: boolean; message?: string }> {
    // Force reload config to get the latest settings
    this.invalidateCache();
    const config = await this.loadConfig();
    if (!config) {
      return {
        success: false,
        message: 'SMTP is not configured. Go to Settings > Email first.',
      };
    }

    // Validate required fields
    if (!config.host || !config.username || !config.password) {
      return {
        success: false,
        message:
          'SMTP config is incomplete. Host, username, and password are required.',
      };
    }

    const orgName = await this.getOrgName();

    const result = await this.sendEmail({
      to,
      subject: `${orgName} — Test Email`,
      text: `This is a test email from ${orgName}.\n\nSMTP Host: ${config.host}\nPort: ${config.port}\nSecure: ${config.secure}\nFrom: ${config.fromEmail || config.username}\n\nIf you receive this, your email configuration is working correctly.`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 20px; border: 1px solid #E2E8F0; border-radius: 8px;">
          <h2 style="color: #1E3A5F; margin: 0 0 12px 0;">✅ ${orgName} Test Email</h2>
          <p style="color: #475569; font-size: 14px; line-height: 1.5;">
            This is a test email from <strong>${orgName}</strong>.
          </p>
          <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 12px 0;" />
          <table style="font-size: 13px; color: #475569; width: 100%;">
            <tr><td style="padding: 4px 0; font-weight: 600; width: 100px;">SMTP Host:</td><td>${config.host}</td></tr>
            <tr><td style="padding: 4px 0; font-weight: 600;">Port:</td><td>${config.port}</td></tr>
            <tr><td style="padding: 4px 0; font-weight: 600;">Secure:</td><td>${config.secure ? 'Yes (SSL/TLS)' : 'No (STARTTLS or Plain)'}</td></tr>
            <tr><td style="padding: 4px 0; font-weight: 600;">From:</td><td>${config.fromEmail || config.username}</td></tr>
          </table>
          <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 12px 0;" />
          <p style="color: #64748B; font-size: 12px; margin: 0;">
            If you received this, your email configuration is working correctly.
          </p>
        </div>
      `,
    });

    if (result.success) {
      return {
        success: true,
        message: `Test email sent successfully to ${to}! Check the recipient's inbox.`,
      };
    } else {
      return { success: false, message: `Failed to send: ${result.error}` };
    }
  }
}
