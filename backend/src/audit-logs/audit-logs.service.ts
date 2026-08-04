import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuditLogsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(page = 1, limit = 100) {
    const skip = (page - 1) * limit;
    const [logs, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        include: {
          user: {
            select: { id: true, name: true, email: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: Math.min(limit, 500),
        skip,
      }),
      this.prisma.auditLog.count(),
    ]);
    return { logs, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  /**
   * Log an activity. This is the single entry point for activity logging
   * across the entire system.
   *
   * @param userId  - Who performed the action
   * @param action  - What action (e.g. "PATIENT_CREATED", "BILL_CREATED", "RESULT_VERIFIED")
   * @param resource - Which resource type (e.g. "patient", "bill", "result")
   * @param resourceId - The ID of the affected resource
   * @param details  - Optional JSON payload with extra context
   * @param ipAddress - Optional IP address of the requester
   */
  async log(
    userId: string,
    action: string,
    resource: string,
    resourceId?: string,
    details?: Record<string, any>,
    ipAddress?: string,
  ) {
    return this.prisma.auditLog.create({
      data: {
        userId,
        action,
        resource,
        resourceId,
        details: details || undefined,
        ipAddress,
      },
    });
  }
}
