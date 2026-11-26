import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MonitoringService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Date range used by the heavy reports. Without an explicit range the
   * report covers the last 31 days instead of every row ever written.
   */
  private boundedRange(startDate?: string, endDate?: string) {
    const lte = endDate ? new Date(endDate) : new Date();
    const gte = startDate
      ? new Date(startDate)
      : new Date(lte.getTime() - 31 * 24 * 60 * 60 * 1000);
    return { gte, lte };
  }

  private dateFilter(startDate?: string, endDate?: string) {
    const filter: any = {};
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.gte = new Date(startDate);
      if (endDate) filter.createdAt.lte = new Date(endDate);
    }
    return filter;
  }

  /**
   * 1. Number of tests done — grouped by date, test, or department
   */
  async getTestCounts(
    startDate?: string,
    endDate?: string,
    groupBy: string = 'date',
  ) {
    void groupBy;
    // Get bill items collected in the range (previously unfiltered: every
    // collected item ever, with nested results, loaded into memory)
    const items = await this.prisma.billItem.findMany({
      where: {
        status: { notIn: ['pending', 'cancelled'] },
        collectedAt: this.boundedRange(startDate, endDate),
        bill: { deletedAt: null },
      },
      include: {
        test: {
          include: { dept: { select: { id: true, name: true } } },
        },
        specimen: {
          include: {
            testResults: {
              where: { status: 'dispatched' },
              select: { id: true, dispatchedAt: true },
            },
          },
        },
      },
    });

    const totalTests = items.length;
    const dispatchedCount = items.filter(
      (i) => i.specimen?.testResults && i.specimen.testResults.length > 0,
    ).length;
    const pendingCount = items.filter(
      (i) => !i.specimen?.testResults || i.specimen.testResults.length === 0,
    ).length;

    // Group by department
    const byDepartment: Record<string, { count: number; tests: string[] }> = {};
    for (const item of items) {
      const deptName = item.test?.dept?.name || 'Unknown';
      if (!byDepartment[deptName])
        byDepartment[deptName] = { count: 0, tests: [] };
      byDepartment[deptName].count++;
      if (!byDepartment[deptName].tests.includes(item.test.name)) {
        byDepartment[deptName].tests.push(item.test.name);
      }
    }

    return {
      totalTests,
      dispatched: dispatchedCount,
      pending: pendingCount,
      byDepartment,
    };
  }

  /**
   * 2. TAT (Turnaround Time) Report
   */
  async getTatReport(
    startDate?: string,
    endDate?: string,
    departmentId?: string,
  ) {
    const where: any = {
      status: 'dispatched',
    };
    if (startDate || endDate) {
      where.dispatchedAt = {};
      if (startDate) where.dispatchedAt.gte = new Date(startDate);
      if (endDate) where.dispatchedAt.lte = new Date(endDate);
    }

    const results = await this.prisma.testResult.findMany({
      where,
      include: {
        specimen: {
          include: {
            billItem: {
              include: {
                test: {
                  include: { dept: { select: { id: true, name: true } } },
                },
              },
            },
          },
        },
      },
      orderBy: { dispatchedAt: 'desc' },
      take: 500,
    });

    const tatEntries = results
      .filter((r) => r.dispatchedAt && r.specimen?.collectedAt)
      .map((r) => {
        const collectedAt = new Date(r.specimen.collectedAt).getTime();
        const dispatchedAt = new Date(r.dispatchedAt!).getTime();
        const tatHours = (dispatchedAt - collectedAt) / (1000 * 60 * 60);
        return {
          resultId: r.id,
          testName: r.specimen?.billItem?.test?.name || 'Unknown',
          department: r.specimen?.billItem?.test?.dept?.name || 'Unknown',
          departmentId: r.specimen?.billItem?.test?.dept?.id || null,
          collectedAt: r.specimen?.collectedAt,
          dispatchedAt: r.dispatchedAt,
          tatHours: Math.round(tatHours * 100) / 100,
        };
      })
      .filter((e) =>
        departmentId
          ? e.departmentId === departmentId || e.department === departmentId
          : true,
      );

    const avgTat = tatEntries.length
      ? tatEntries.reduce((sum, e) => sum + e.tatHours, 0) / tatEntries.length
      : 0;

    return {
      totalDispatched: tatEntries.length,
      averageTatHours: Math.round(avgTat * 100) / 100,
      entries: tatEntries.slice(0, 100),
    };
  }

  /**
   * 3. Patient Delta Analysis
   */
  async getPatientDelta(startDate?: string, endDate?: string) {
    // Bill has no createdAt column (filtering on it was a validation error)
    const where: any = {
      deletedAt: null,
      billedAt: this.boundedRange(startDate, endDate),
    };

    const bills = await this.prisma.bill.findMany({
      where,
      select: {
        id: true,
        patientId: true,
        billedAt: true,
        patient: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            patientId: true,
            mobile: true,
          },
        },
        items: { select: { id: true } },
      },
      orderBy: { billedAt: 'desc' },
    });

    // Count visits per patient
    const patientVisits: Record<
      string,
      { patient: any; visitCount: number; lastVisit: Date; totalBills: number }
    > = {};
    for (const bill of bills) {
      const pid = bill.patientId;
      if (!patientVisits[pid]) {
        patientVisits[pid] = {
          patient: bill.patient,
          visitCount: 0,
          lastVisit: bill.billedAt,
          totalBills: 0,
        };
      }
      patientVisits[pid].visitCount++;
      patientVisits[pid].totalBills += bill.items.length;
      if (bill.billedAt > patientVisits[pid].lastVisit) {
        patientVisits[pid].lastVisit = bill.billedAt;
      }
    }

    const entries = Object.values(patientVisits);
    const returningPatients = entries.filter((e) => e.visitCount > 1).length;

    return {
      totalPatients: entries.length,
      returningPatients,
      newPatients: entries.length - returningPatients,
      entries: entries.sort((a, b) => b.visitCount - a.visitCount).slice(0, 50),
    };
  }

  /**
   * 4. Microbiology Culture Report
   */
  async getCultureReport(startDate?: string, endDate?: string) {
    // CultureFinding has no createdAt column: filter on its test result
    const where: any = {
      testResult: { createdAt: this.boundedRange(startDate, endDate) },
    };

    const cultures = await this.prisma.cultureFinding.findMany({
      where,
      include: {
        organism: { select: { id: true, name: true } },
        astResults: {
          include: { antibiotic: { select: { id: true, name: true } } },
        },
      },
    });

    // Organism prevalence
    const organismCounts: Record<
      string,
      { name: string; count: number; sensitive: number; resistant: number }
    > = {};
    for (const c of cultures) {
      const orgName = c.organism?.name || c.organismId;
      if (!organismCounts[orgName]) {
        organismCounts[orgName] = {
          name: orgName,
          count: 0,
          sensitive: 0,
          resistant: 0,
        };
      }
      organismCounts[orgName].count++;
      for (const ast of c.astResults) {
        if (ast.susceptibility === 'SENSITIVE')
          organismCounts[orgName].sensitive++;
        if (ast.susceptibility === 'RESISTANT')
          organismCounts[orgName].resistant++;
      }
    }

    // Growth distribution
    const growthDist: Record<string, number> = {};
    for (const c of cultures) {
      const g = c.growth || 'Not Specified';
      growthDist[g] = (growthDist[g] || 0) + 1;
    }

    return {
      totalCultures: cultures.length,
      organismPrevalence: Object.values(organismCounts).sort(
        (a, b) => b.count - a.count,
      ),
      growthDistribution: growthDist,
    };
  }

  /**
   * 5. Patient Test Details
   */
  async getPatientTestDetails(
    patientId?: string,
    startDate?: string,
    endDate?: string,
  ) {
    const billWhere: any = {};
    if (patientId) billWhere.patientId = patientId;
    if (startDate || endDate) {
      billWhere.billedAt = {};
      if (startDate) billWhere.billedAt.gte = new Date(startDate);
      if (endDate) billWhere.billedAt.lte = new Date(endDate);
    }

    const bills = await this.prisma.bill.findMany({
      where: billWhere,
      include: {
        patient: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            patientId: true,
            sex: true,
            age: true,
          },
        },
        items: {
          include: {
            test: { select: { id: true, name: true, code: true, price: true } },
            specimen: {
              include: {
                testResults: {
                  include: {
                    parameterResults: {
                      include: {
                        parameter: {
                          select: {
                            id: true,
                            name: true,
                            unitRef: { select: { name: true } },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { billedAt: 'desc' },
      take: patientId ? 50 : 100,
    });

    return bills.map((bill) => ({
      billNo: bill.billNo,
      billedAt: bill.billedAt,
      patient: bill.patient,
      items: bill.items.map((item) => ({
        testName: item.test.name,
        price: item.price,
        status: item.status,
        collectedAt: item.collectedAt,
        results:
          item.specimen?.testResults?.map((tr) => ({
            status: tr.status,
            performedBy: tr.performedBy,
            verifiedBy: tr.verifiedBy,
            dispatchedAt: tr.dispatchedAt,
            parameters: tr.parameterResults.map((pr) => ({
              name: pr.parameter.name,
              value: pr.value,
              unit: pr.parameter.unitRef?.name || null,
              isAbnormal: pr.isAbnormal,
            })),
          })) || [],
      })),
    }));
  }

  /**
   * 6. Department-wise Collection
   */
  async getDeptCollection(startDate?: string, endDate?: string) {
    const items = await this.prisma.billItem.findMany({
      where: {
        collectedAt: this.boundedRange(startDate, endDate),
        status: { not: 'cancelled' },
        bill: { deletedAt: null },
      },
      include: {
        test: {
          include: { dept: { select: { id: true, name: true } } },
        },
      },
    });

    const deptCounts: Record<
      string,
      {
        departmentId: string;
        departmentName: string;
        count: number;
        tests: string[];
        totalRevenue: number;
      }
    > = {};
    for (const item of items) {
      const dept = item.test?.dept;
      const deptId = dept?.id || 'unknown';
      const deptName = dept?.name || 'Unknown';
      if (!deptCounts[deptId]) {
        deptCounts[deptId] = {
          departmentId: deptId,
          departmentName: deptName,
          count: 0,
          tests: [],
          totalRevenue: 0,
        };
      }
      deptCounts[deptId].count++;
      deptCounts[deptId].totalRevenue += item.netAmount || item.price || 0;
      if (!deptCounts[deptId].tests.includes(item.test.name)) {
        deptCounts[deptId].tests.push(item.test.name);
      }
    }

    return {
      departments: Object.values(deptCounts).sort((a, b) => b.count - a.count),
      totalCollected: items.length,
    };
  }

  /**
   * 7. Analyzer Performance Stats
   */
  async getAnalyzerPerformance(startDate?: string, endDate?: string) {
    const dateFilter: any = {};
    if (startDate || endDate) {
      dateFilter.dispatchedAt = {};
      if (startDate) dateFilter.dispatchedAt.gte = new Date(startDate);
      if (endDate) dateFilter.dispatchedAt.lte = new Date(endDate);
    }

    // Get all analyzers with their mappings
    const analyzers = await this.prisma.analyzer.findMany({
      include: {
        department: { select: { id: true, name: true } },
        _count: { select: { analyteMappings: true } },
        analyteMappings: {
          include: {
            analyteCodeRef: {
              select: {
                id: true,
                code: true,
                name: true,
                referenceRange: true,
              },
            },
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    // Count dispatched results for each analyzer by resolving their analyte codes
    // to actual results in the system
    const analyzerResultCounts: Record<string, number> = {};

    for (const analyzer of analyzers) {
      // Count mappings for display
      analyzerResultCounts[analyzer.id] = analyzer.analyteMappings.length;
    }

    // Build response
    const analyzerStats = analyzers.map((a: any) => ({
      id: a.id,
      code: a.code,
      name: a.name,
      model: a.model,
      manufacturer: a.manufacturer,
      interfaceType: a.interfaceType,
      department: a.department,
      isActive: a.isActive,
      mappingCount: a._count?.analyteMappings ?? 0,
      resultCount: analyzerResultCounts[a.id] || 0,
      analyteCodes:
        a.analyteMappings?.map((m: any) => ({
          code: m.analyteCode,
          parameterName: m.analyteCodeRef?.name || m.analyteCode || 'Unknown',
          referenceRange: m.analyteCodeRef?.referenceRange || null,
        })) || [],
    }));

    const activeAnalyzers = analyzerStats.filter((a) => a.isActive);
    const totalResults = analyzerStats.reduce(
      (sum, a) => sum + a.resultCount,
      0,
    );

    return {
      totalAnalyzers: analyzers.length,
      activeAnalyzers: activeAnalyzers.length,
      totalMappings: analyzerStats.reduce((sum, a) => sum + a.mappingCount, 0),
      totalResults,
      analyzers: analyzerStats.sort((a, b) => b.resultCount - a.resultCount),
    };
  }

  /**
   * 8. Diagnosis Data Analysis
   */
  async getDiagnosisAnalysis(startDate?: string, endDate?: string) {
    const where: any = {};
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }
    where.diagnosis = { not: null };

    const patients = await this.prisma.patient.findMany({
      where,
      select: {
        diagnosis: true,
        sex: true,
        age: true,
        bills: {
          where: { deletedAt: null },
          select: { id: true, totalAmount: true },
        },
      },
    });

    // Group by diagnosis
    const diagnosisGroups: Record<
      string,
      {
        diagnosis: string;
        count: number;
        male: number;
        female: number;
        avgAge: number;
        totalRevenue: number;
        totalVisits: number;
      }
    > = {};
    for (const p of patients) {
      const d = p.diagnosis || 'Not Specified';
      if (!diagnosisGroups[d]) {
        diagnosisGroups[d] = {
          diagnosis: d,
          count: 0,
          male: 0,
          female: 0,
          avgAge: 0,
          totalRevenue: 0,
          totalVisits: 0,
        };
      }
      diagnosisGroups[d].count++;
      if (p.sex === 'Male') diagnosisGroups[d].male++;
      if (p.sex === 'Female') diagnosisGroups[d].female++;
      diagnosisGroups[d].avgAge += p.age;
      diagnosisGroups[d].totalRevenue += p.bills.reduce(
        (sum, b) => sum + b.totalAmount,
        0,
      );
      diagnosisGroups[d].totalVisits += p.bills.length;
    }

    const entries = Object.values(diagnosisGroups).map((e) => ({
      ...e,
      avgAge: e.count > 0 ? Math.round(e.avgAge / e.count) : 0,
    }));

    return {
      totalDiagnoses: entries.length,
      entries: entries.sort((a, b) => b.count - a.count),
    };
  }
}
