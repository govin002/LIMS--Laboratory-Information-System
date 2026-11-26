import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';

dayjs.extend(utc);

/** Supported predefined periods for revenue queries */
export type RevenuePeriod = 'today' | 'week' | 'month' | 'year' | 'all';

/**
 * Resolve a date range from either explicit start/end dates or a predefined period.
 * Returns [startDate, endDate] — both can be undefined if period is 'all' and no explicit dates given.
 */
function resolveDateRange(
  startDate?: Date,
  endDate?: Date,
  period?: RevenuePeriod,
): [Date | undefined, Date | undefined] {
  if (startDate || endDate) {
    return [startDate, endDate];
  }

  switch (period) {
    case 'today':
      return [
        dayjs.utc().startOf('day').toDate(),
        dayjs.utc().endOf('day').toDate(),
      ];
    case 'week':
      return [
        dayjs.utc().startOf('week').toDate(),
        dayjs.utc().endOf('day').toDate(),
      ];
    case 'month':
      return [
        dayjs.utc().startOf('month').toDate(),
        dayjs.utc().endOf('day').toDate(),
      ];
    case 'year':
      return [
        dayjs.utc().startOf('year').toDate(),
        dayjs.utc().endOf('day').toDate(),
      ];
    case 'all':
    default:
      return [undefined, undefined];
  }
}

/** Build a Prisma date filter condition */
function dateFilter(
  startDate?: Date,
  endDate?: Date,
): { gte?: Date; lte?: Date } | undefined {
  if (!startDate && !endDate) return undefined;
  const filter: { gte?: Date; lte?: Date } = {};
  if (startDate) filter.gte = startDate;
  if (endDate) filter.lte = endDate;
  return filter;
}

/* ─── Return interfaces ─────────────────────────────────────────── */

export interface RevenueSummary {
  totalCollected: number;
  totalRefunded: number;
  netRevenue: number;
  totalBilled: number;
  outstanding: number;
  billCount: number;
  paidBillCount: number;
  unpaidBillCount: number;
  testCount: number;
  today: PeriodRevenue;
  thisWeek: PeriodRevenue;
  thisMonth: PeriodRevenue;
  thisYear: PeriodRevenue;
}

export interface PeriodRevenue {
  collected: number;
  billed: number;
  count: number;
}

export interface DepartmentRevenue {
  departmentId: string;
  departmentName: string;
  testCount: number;
  revenue: number;
  percentage: number;
}

export interface PaymentModeRevenue {
  paymentMode: string;
  amount: number;
  count: number;
  percentage: number;
}

export interface DailyRevenue {
  date: string; // YYYY-MM-DD
  collected: number;
  billed: number;
  count: number;
}

export interface TopTest {
  testId: string;
  testName: string;
  departmentName: string;
  volume: number;
  revenue: number;
}

/* ═══════════════════════════════════════════════════════════════════
   Service
   ═══════════════════════════════════════════════════════════════════ */

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  /* ── Legacy stats endpoint ────────────────────────────────── */
  async getStats(startDate?: Date, endDate?: Date) {
    const todayStart = startDate
      ? dayjs(startDate).startOf('day').toDate()
      : dayjs().startOf('day').toDate();
    const todayEnd = endDate
      ? dayjs(endDate).endOf('day').toDate()
      : dayjs().endOf('day').toDate();

    const [
      totalPatients,
      totalVisits,
      samplesToday,
      revenueToday,
      pendingReports,
    ] = await Promise.all([
      // Patients registered within the active range (defaults to today)
      this.prisma.patient.count({
        where: {
          createdAt: { gte: todayStart, lte: todayEnd },
        },
      }),
      // Bills/visits within the active range (defaults to today)
      this.prisma.bill.count({
        where: {
          deletedAt: null,
          billedAt: { gte: todayStart, lte: todayEnd },
        },
      }),
      this.prisma.billItem.count({
        where: {
          collectedAt: { gte: todayStart, lte: todayEnd },
        },
      }),
      this.prisma.bill.aggregate({
        _sum: { totalAmount: true },
        where: {
          billedAt: { gte: todayStart, lte: todayEnd },
        },
      }),
      this.prisma.billItem.count({
        where: {
          status: { in: ['collected', 'entered', 'result_entered'] },
        },
      }),
    ]);

    return {
      totalPatients,
      totalVisits,
      samplesToday,
      revenueToday: revenueToday._sum?.totalAmount || 0,
      pendingReports,
    };
  }

  /* ── Legacy test stats ────────────────────────────────────── */
  async getTestStats(startDate?: Date, endDate?: Date) {
    const where: any = {
      status: 'verified',
    };

    if (startDate || endDate) {
      where.collectedAt = {};
      if (startDate) where.collectedAt.gte = startDate;
      if (endDate) where.collectedAt.lte = endDate;
    }

    const count = await this.prisma.billItem.count({ where });
    return { count };
  }

  /* ═══════════════════════════════════════════════════════════════
     REVENUE AGGREGATION ENDPOINTS
     ═══════════════════════════════════════════════════════════════ */

  /**
   * Revenue Summary — overall financial picture.
   * Includes total collected, refunded, outstanding, plus period breakdowns.
   */
  async revenueSummary(
    startDate?: Date,
    endDate?: Date,
  ): Promise<RevenueSummary> {
    const [start, end] = resolveDateRange(startDate, endDate, undefined);

    const [
      billAgg, // _sum of totalAmount
      billCount, // total bills
      paidBills, // paid bills count
      unpaidBills, // unpaid bills count
      testCount, // total test items
      today,
      thisWeek,
      thisMonth,
      thisYear, // period breakdowns
      collectedAgg, // positive payments sum
      refundAgg, // negative payments sum
    ] = await Promise.all([
      // Total billed amount
      this.prisma.bill.aggregate({
        _sum: { totalAmount: true },
        where: dateFilter(start, end)
          ? { deletedAt: null, billedAt: dateFilter(start, end) }
          : { deletedAt: null },
      }),
      // Total bills
      this.prisma.bill.count({
        where: dateFilter(start, end)
          ? { billedAt: dateFilter(start, end) }
          : undefined,
      }),
      // Paid bills count
      this.prisma.bill.count({
        where: {
          deletedAt: null,
          status: { in: ['PAID', 'paid', 'completed'] },
          ...(dateFilter(start, end)
            ? { billedAt: dateFilter(start, end) }
            : {}),
        },
      }),
      // Unpaid bills count
      this.prisma.bill.count({
        where: {
          deletedAt: null,
          status: { in: ['UNPAID', 'unpaid', 'pending'] },
          ...(dateFilter(start, end)
            ? { billedAt: dateFilter(start, end) }
            : {}),
        },
      }),
      // Total test items (non-cancelled)
      this.prisma.billItem.count({
        where: {
          status: { not: 'cancelled' },
          ...(start || end
            ? { bill: { billedAt: dateFilter(start, end) } }
            : {}),
        },
      }),
      // Period breakdowns
      this.getPeriodRevenue('today'),
      this.getPeriodRevenue('week'),
      this.getPeriodRevenue('month'),
      this.getPeriodRevenue('year'),
      // Positive payments (collected)
      this.prisma.payment.aggregate({
        _sum: { amount: true },
        where: {
          amount: { gt: 0 },
          ...(dateFilter(start, end)
            ? { createdAt: dateFilter(start, end) }
            : {}),
        },
      }),
      // Negative payments (refunds)
      this.prisma.payment.aggregate({
        _sum: { amount: true },
        where: {
          amount: { lt: 0 },
          ...(dateFilter(start, end)
            ? { createdAt: dateFilter(start, end) }
            : {}),
        },
      }),
    ]);

    const totalCollected = collectedAgg._sum?.amount || 0;
    const totalRefunded = Math.abs(refundAgg._sum?.amount || 0);
    const totalBilled = billAgg._sum?.totalAmount || 0;

    return {
      totalCollected,
      totalRefunded,
      netRevenue: totalCollected - totalRefunded,
      totalBilled,
      outstanding: Math.max(0, totalBilled - totalCollected),
      billCount,
      paidBillCount: paidBills,
      unpaidBillCount: unpaidBills,
      testCount,
      today,
      thisWeek,
      thisMonth,
      thisYear,
    };
  }

  /**
   * Revenue by Department — groups revenue by lab department.
   */
  async revenueByDepartment(
    startDate?: Date,
    endDate?: Date,
    period?: RevenuePeriod,
  ): Promise<DepartmentRevenue[]> {
    const [start, end] = resolveDateRange(startDate, endDate, period);

    // Aggregate bill items by test → department
    const result = await this.prisma.billItem.groupBy({
      by: ['testId'],
      _sum: { netAmount: true },
      _count: { id: true },
      where: {
        status: { not: 'cancelled' },
        ...(start || end ? { bill: { billedAt: dateFilter(start, end) } } : {}),
      },
    });

    // Fetch test + department names for all test IDs
    const testIds = result.map((r) => r.testId);
    const tests = await this.prisma.laboratoryTest.findMany({
      where: { id: { in: testIds } },
      select: {
        id: true,
        name: true,
        departmentId: true,
        dept: { select: { id: true, name: true } },
      },
    });

    const testMap = new Map(tests.map((t) => [t.id, t]));

    // Group by department
    const deptMap = new Map<
      string,
      {
        departmentId: string;
        departmentName: string;
        testCount: number;
        revenue: number;
      }
    >();

    for (const row of result) {
      const test = testMap.get(row.testId);
      const deptId = test?.dept?.id || 'unknown';
      const deptName = test?.dept?.name || 'Uncategorized';

      if (!deptMap.has(deptId)) {
        deptMap.set(deptId, {
          departmentId: deptId,
          departmentName: deptName,
          testCount: 0,
          revenue: 0,
        });
      }
      const entry = deptMap.get(deptId)!;
      entry.testCount += row._count?.id || 0;
      entry.revenue += row._sum?.netAmount || 0;
    }

    const departments = Array.from(deptMap.values());
    const totalRevenue = departments.reduce((sum, d) => sum + d.revenue, 0);

    return departments
      .map((d) => ({
        ...d,
        percentage:
          totalRevenue > 0
            ? Math.round((d.revenue / totalRevenue) * 100 * 100) / 100
            : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);
  }

  /**
   * Revenue by Payment Mode — grouped by payment method.
   */
  async revenueByPaymentMode(
    startDate?: Date,
    endDate?: Date,
    period?: RevenuePeriod,
  ): Promise<PaymentModeRevenue[]> {
    const [start, end] = resolveDateRange(startDate, endDate, period);

    const result = await this.prisma.payment.groupBy({
      by: ['paymentMode'],
      _sum: { amount: true },
      _count: { id: true },
      where: {
        amount: { gt: 0 }, // Only positive payments (exclude refunds)
        ...(dateFilter(start, end)
          ? { createdAt: dateFilter(start, end) }
          : {}),
      },
    });

    const totalAmount = result.reduce(
      (sum, r) => sum + (r._sum?.amount || 0),
      0,
    );

    return result
      .map((r) => ({
        paymentMode: r.paymentMode,
        amount: r._sum?.amount || 0,
        count: r._count?.id || 0,
        percentage:
          totalAmount > 0
            ? Math.round(((r._sum?.amount || 0) / totalAmount) * 100 * 100) /
              100
            : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }

  /**
   * Daily Revenue Trend — revenue per day for a date range.
   */
  async revenueTrend(
    startDate?: Date,
    endDate?: Date,
    period?: RevenuePeriod,
    days: number = 30,
  ): Promise<DailyRevenue[]> {
    let [start, end] = resolveDateRange(startDate, endDate, period);

    // Default: last N days
    if (!start && !end) {
      end = dayjs.utc().endOf('day').toDate();
      start = dayjs.utc().subtract(days, 'day').startOf('day').toDate();
    }

    // Fetch payments
    const payments = await this.prisma.payment.findMany({
      where: { createdAt: dateFilter(start, end) },
      select: { amount: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });

    // Fetch bills
    const bills = await this.prisma.bill.findMany({
      where: { deletedAt: null, billedAt: dateFilter(start, end) },
      select: { totalAmount: true, billedAt: true },
      orderBy: { billedAt: 'asc' },
    });

    // Build daily map — initialize all days in range
    const dailyMap = new Map<
      string,
      { collected: number; billed: number; count: number }
    >();
    let cursor = dayjs.utc(start).startOf('day');
    const endDay = dayjs.utc(end).endOf('day');
    while (cursor.isBefore(endDay) || cursor.isSame(endDay, 'day')) {
      const key = cursor.format('YYYY-MM-DD');
      dailyMap.set(key, { collected: 0, billed: 0, count: 0 });
      cursor = cursor.add(1, 'day');
    }

    // Fill payments
    for (const p of payments) {
      if (p.amount <= 0) continue; // Skip refunds for the trend
      const key = dayjs.utc(p.createdAt).format('YYYY-MM-DD');
      if (dailyMap.has(key)) {
        const entry = dailyMap.get(key)!;
        entry.collected += p.amount;
        entry.count += 1;
      }
    }

    // Fill bills
    for (const b of bills) {
      const key = dayjs.utc(b.billedAt).format('YYYY-MM-DD');
      if (dailyMap.has(key)) {
        const entry = dailyMap.get(key)!;
        entry.billed += b.totalAmount;
      }
    }

    return Array.from(dailyMap.entries()).map(([date, data]) => ({
      date,
      collected: Math.round(data.collected * 100) / 100,
      billed: Math.round(data.billed * 100) / 100,
      count: data.count,
    }));
  }

  /**
   * Top Tests by volume and revenue.
   */
  async topTests(
    startDate?: Date,
    endDate?: Date,
    period?: RevenuePeriod,
    limit: number = 10,
  ): Promise<TopTest[]> {
    const [start, end] = resolveDateRange(startDate, endDate, period);

    const result = await this.prisma.billItem.groupBy({
      by: ['testId'],
      _sum: { netAmount: true },
      _count: { id: true },
      where: {
        status: { not: 'cancelled' },
        ...(start || end ? { bill: { billedAt: dateFilter(start, end) } } : {}),
      },
      orderBy: { _count: { id: 'desc' } },
      take: limit,
    });

    // Fetch test names
    const testIds = result.map((r) => r.testId);
    const tests = await this.prisma.laboratoryTest.findMany({
      where: { id: { in: testIds } },
      select: { id: true, name: true, dept: { select: { name: true } } },
    });

    const testMap = new Map(tests.map((t) => [t.id, t]));

    return result.map((r) => {
      const test = testMap.get(r.testId);
      return {
        testId: r.testId,
        testName: test?.name || 'Unknown',
        departmentName: test?.dept?.name || 'Uncategorized',
        volume: r._count?.id || 0,
        revenue: r._sum?.netAmount || 0,
      };
    });
  }

  /* ─── Internal: get revenue for a predefined period ────── */
  private async getPeriodRevenue(
    period: RevenuePeriod,
  ): Promise<PeriodRevenue> {
    const [start, end] = resolveDateRange(undefined, undefined, period);
    if (!start) return { collected: 0, billed: 0, count: 0 };

    const [paymentAgg, billAgg, itemCount] = await Promise.all([
      this.prisma.payment.aggregate({
        _sum: { amount: true },
        where: {
          amount: { gt: 0 },
          createdAt: dateFilter(start, end),
        },
      }),
      this.prisma.bill.aggregate({
        _sum: { totalAmount: true },
        where: { deletedAt: null, billedAt: dateFilter(start, end) },
      }),
      this.prisma.bill.count({
        where: { deletedAt: null, billedAt: dateFilter(start, end) },
      }),
    ]);

    return {
      collected: paymentAgg._sum?.amount || 0,
      billed: billAgg._sum?.totalAmount || 0,
      count: itemCount,
    };
  }
}
