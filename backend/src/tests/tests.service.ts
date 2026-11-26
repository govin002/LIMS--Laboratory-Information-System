import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTestDto } from './dto/create-test.dto';
import { UpdateTestDto } from './dto/update-test.dto';

import { CreateParameterDto } from './dto/create-parameter.dto';
import { UpdateParameterDto } from './dto/update-parameter.dto';

@Injectable()
export class TestsService implements OnModuleInit {
  constructor(private prisma: PrismaService) {}

  async onModuleInit() {
    // Seed initial data only in development
    if (process.env.NODE_ENV === 'production') return;
    try {
      const count = await this.prisma.laboratoryTest.count();
      if (count === 0) {
        console.log('🌱 Seeding initial test data...');
        await this.seedInitialTests();
      }
    } catch (error) {
      // Database not available - skip seeding (will retry on next startup)
      console.warn('⚠️  Could not seed test data (database unavailable):', (error as Error).message);
    }
  }

  async findAll() {
    const tests = await this.prisma.laboratoryTest.findMany({
      include: {
        parameters: {
          orderBy: { sortOrder: 'asc' },
          include: { unitRef: true },
        },
        dept: true,
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return tests.map(({ dept, parameters, ...rest }) => ({
      ...rest,
      parameters: parameters?.map((p) => ({
        ...p,
        unit: p.unitRef?.name || null,
        unitRef: p.unitRef
          ? { id: p.unitRef.id, name: p.unitRef.name, code: p.unitRef.code }
          : null,
      })),
      department: dept?.name || 'Unknown',
    }));
  }

  async findActive() {
    const tests = await this.prisma.laboratoryTest.findMany({
      where: { isActive: true },
      include: {
        parameters: {
          orderBy: { sortOrder: 'asc' },
          include: { unitRef: true },
        },
        dept: true,
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return tests.map(({ dept, parameters, ...rest }) => ({
      ...rest,
      parameters: parameters?.map((p) => ({
        ...p,
        unit: p.unitRef?.name || null,
        unitRef: p.unitRef
          ? { id: p.unitRef.id, name: p.unitRef.name, code: p.unitRef.code }
          : null,
      })),
      department: dept?.name || 'Unknown',
    }));
  }

  async create(dto: CreateTestDto) {
    const { department, ...cleanDto } = dto as any;
    let departmentId: string | null = null;
    if (department) {
      if (typeof department === 'string') {
        const dept = await this.prisma.department.findFirst({
          where: { name: { equals: department, mode: 'insensitive' } },
        });
        departmentId = dept?.id ?? null;
      } else {
        departmentId = department?.id ?? null;
      }
    }    const data: any = { ...cleanDto };    if (departmentId !== null) data['departmentId'] = departmentId;    return this.prisma.laboratoryTest.create({ data });
  }

  async update(id: string, dto: UpdateTestDto) {
    const { department, ...cleanDto } = dto as any;
    // Resolve departmentId from the DTO (by name or existing id) so the FK
    // constraint is not violated when department is omitted/clear.
    let departmentId: string | null = null;
    if (department) {
      if (typeof department === 'string') {
        const dept = await this.prisma.department.findFirst({
          where: { name: { equals: department, mode: 'insensitive' } },
        });
        departmentId = dept?.id ?? null;
      } else {
        departmentId = department?.id ?? null;
      }
    }    const data: any = { ...cleanDto };    if (departmentId !== null) data['departmentId'] = departmentId;    return this.prisma.laboratoryTest.update({      where: { id },      data,    });
  }

  async seedInitialTests() {
    const departments = [
      {
        name: 'Hematology',
        code: 'HEM',
        description: 'Study of blood and blood-forming tissues',
      },
      {
        name: 'Biochemistry',
        code: 'BIO',
        description:
          'Chemical processes within and relating to living organisms',
      },
      {
        name: 'Endocrinology',
        code: 'END',
        description: 'Study of hormones and endocrine glands',
      },
      {
        name: 'Microbiology',
        code: 'MIC',
        description: 'Study of microscopic organisms',
      },
      {
        name: 'Serology',
        code: 'SER',
        description: 'Scientific study of serum and other body fluids',
      },
      {
        name: 'Radiology',
        code: 'RAD',
        description: 'Imaging techniques like X-ray',
      },
      {
        name: 'Cardiology',
        code: 'CAR',
        description: 'Study of the heart and its functions',
      },
    ];

    const createdDepts: any[] = [];
    for (const d of departments) {
      const dept = await this.prisma.department.upsert({
        where: { name: d.name },
        update: {},
        create: d,
      });
      createdDepts.push(dept);
    }

    // Seed common Units
    const commonUnits = [
      'mg/dL',
      'g/dL',
      '%',
      'cells/cumm',
      'g/L',
      'U/L',
      'mmol/L',
    ];
    for (const u of commonUnits) {
      await this.prisma.testUnit.upsert({
        where: { name: u },
        update: {},
        create: { name: u, code: u.toUpperCase().replace(/\//g, '') },
      });
    }

    // Seed common Methods
    const methodRefs: Record<string, string> = {};
    const commonMethods = [
      'HPLC',
      'ELISA',
      'GOD-POD',
      'CLIA',
      'Nephelometry',
      'Manual',
      'Automated',
    ];
    for (const m of commonMethods) {
      const method = await this.prisma.testMethod.upsert({
        where: { name: m },
        update: {},
        create: { name: m, code: m.toUpperCase() },
      });
      methodRefs[method.name] = method.id;
    }

    // Seed common Sources
    const sourceRefs: Record<string, string> = {};
    const commonSources = ['In-house', 'Referral', 'Outsourced'];
    for (const s of commonSources) {
      const source = await this.prisma.testSource.upsert({
        where: { name: s },
        update: {},
        create: { name: s, code: s.toUpperCase().replace(/-/g, '') },
      });
      sourceRefs[source.name] = source.id;
    }

    // Seed common Organisms
    const commonOrganisms = [
      { name: 'Escherichia coli', code: 'ECOLI', prefix: 'Isolating' },
      { name: 'Staphylococcus aureus', code: 'SAUR', prefix: 'Isolating' },
      { name: 'Klebsiella pneumoniae', code: 'KPNE', prefix: 'Isolating' },
      { name: 'Pseudomonas aeruginosa', code: 'PAER', prefix: 'Isolating' },
    ];
    for (const o of commonOrganisms) {
      await this.prisma.testOrganism.upsert({
        where: { name: o.name },
        update: {},
        create: o,
      });
    }

    // Seed common Antibiotics
    const commonAntibiotics = [
      { name: 'Amoxicillin/Clavulanic acid', code: 'AMC' },
      { name: 'Ciprofloxacin', code: 'CIP' },
      { name: 'Gentamicin', code: 'GEN' },
      { name: 'Ceftriaxone', code: 'CRO' },
      { name: 'Meropenem', code: 'MEM' },
    ];
    for (const a of commonAntibiotics) {
      await this.prisma.testAntibiotic.upsert({
        where: { name: a.name },
        update: {},
        create: a,
      });
    }

    const mockTests = [
      {
        code: 'HEM001',
        name: 'Complete Blood Count (CBC)',
        deptName: 'Hematology',
        category: 'Hematology',
        price: 350,
        methods: 'Automated Cell Counter',
        source: 'In-house',
      },
      {
        code: 'BIO001',
        name: 'Blood Sugar Fasting',
        deptName: 'Biochemistry',
        category: 'Biochemistry',
        price: 120,
        methods: 'GOD-POD',
        source: 'In-house',
      },
      {
        code: 'BIO002',
        name: 'Blood Sugar PP',
        deptName: 'Biochemistry',
        category: 'Biochemistry',
        price: 120,
        methods: 'GOD-POD',
        source: 'In-house',
      },
      {
        code: 'BIO003',
        name: 'HbA1c',
        deptName: 'Biochemistry',
        category: 'Biochemistry',
        price: 450,
        methods: 'HPLC',
        source: 'In-house',
      },
      {
        code: 'BIO004',
        name: 'Lipid Profile',
        deptName: 'Biochemistry',
        category: 'Biochemistry',
        price: 600,
        methods: 'Enzymatic',
        source: 'In-house',
      },
      {
        code: 'BIO005',
        name: 'Liver Function Test (LFT)',
        deptName: 'Biochemistry',
        category: 'Biochemistry',
        price: 700,
        methods: 'Photometry',
        source: 'In-house',
      },
      {
        code: 'BIO006',
        name: 'Kidney Function Test (KFT)',
        deptName: 'Biochemistry',
        category: 'Biochemistry',
        price: 700,
        methods: 'Photometry',
        source: 'In-house',
      },
      {
        code: 'END001',
        name: 'Thyroid Profile T3,T4,TSH',
        deptName: 'Endocrinology',
        category: 'Endocrinology',
        price: 900,
        methods: 'CLIA',
        source: 'Referral',
      },
      {
        code: 'MIC001',
        name: 'Urine Routine & Microscopy',
        deptName: 'Microbiology',
        category: 'Microbiology',
        price: 150,
        methods: 'Manual/Microscopy',
        source: 'In-house',
      },
      {
        code: 'MIC002',
        name: 'Stool Examination',
        deptName: 'Microbiology',
        category: 'Microbiology',
        price: 150,
        methods: 'Manual/Microscopy',
        source: 'In-house',
      },
      {
        code: 'SER001',
        name: 'Widal Test',
        deptName: 'Serology',
        category: 'Serology',
        price: 200,
        methods: 'Slide Agglutination',
        source: 'In-house',
      },
      {
        code: 'SER002',
        name: 'Dengue NS1 Antigen',
        deptName: 'Serology',
        category: 'Serology',
        price: 800,
        methods: 'Rapid Card',
        source: 'In-house',
      },
      {
        code: 'SER003',
        name: 'HIV Test',
        deptName: 'Serology',
        category: 'Serology',
        price: 300,
        methods: 'Rapid Card',
        source: 'In-house',
      },
      {
        code: 'SER004',
        name: 'HBsAg',
        deptName: 'Serology',
        category: 'Serology',
        price: 300,
        methods: 'Rapid Card',
        source: 'In-house',
      },
      {
        code: 'SER005',
        name: 'Malaria Antigen Test',
        deptName: 'Serology',
        category: 'Serology',
        price: 400,
        methods: 'Rapid Card',
        source: 'In-house',
      },
      {
        code: 'RAD001',
        name: 'X-Ray Chest PA',
        deptName: 'Radiology',
        category: 'Radiology',
        price: 500,
        methods: 'X-Ray Machine',
        source: 'In-house',
      },
      {
        code: 'CAR001',
        name: 'ECG',
        deptName: 'Cardiology',
        category: 'Cardiology',
        price: 300,
        methods: 'ECG Machine',
        source: 'In-house',
      },
      {
        code: 'SER006',
        name: 'Pregnancy Test Urine',
        deptName: 'Serology',
        category: 'Serology',
        price: 200,
        methods: 'Urine Card',
        source: 'In-house',
      },
      {
        code: 'BIO007',
        name: 'Vitamin D Total',
        deptName: 'Biochemistry',
        category: 'Biochemistry',
        price: 1200,
        methods: 'CLIA',
        source: 'Referral',
      },
      {
        code: 'BIO008',
        name: 'Vitamin B12',
        deptName: 'Biochemistry',
        category: 'Biochemistry',
        price: 900,
        methods: 'CLIA',
        source: 'Referral',
      },
    ];

    for (const test of mockTests) {
      const dept = createdDepts.find((d) => d.name === test.deptName);
      const methodId = methodRefs[test.methods] || null;
      const sourceId = sourceRefs[test.source] || null;
      await this.prisma.laboratoryTest.upsert({
        where: { code: test.code },
        update: { methodId, sourceId },
        create: {
          code: test.code,
          name: test.name,
          departmentId: dept?.id,
          category: test.category,
          price: test.price,
          methodId,
          sourceId,
          prefix: test.code.replace(/[0-9]/g, ''),
          sufix: '',
          isActive: true,
        },
      });
    }
  }

  async findAllParameters(testId: string) {
    return this.prisma.testParameter.findMany({
      where: { testId },
      orderBy: { sortOrder: 'asc' },
    });
  }

  /** Return all parameters across all tests, with test + unit relations */
  async findAllParametersGlobal() {
    return this.prisma.testParameter.findMany({
      orderBy: [{ test: { name: 'asc' } }, { sortOrder: 'asc' }],
      include: {
        test: true,
        unitRef: true,
      },
    });
  }

  async createParameter(testId: string, dto: CreateParameterDto) {
    return this.prisma.testParameter.create({
      data: { ...dto, testId },
    });
  }

  async updateParameter(id: string, dto: UpdateParameterDto) {
    return this.prisma.testParameter.update({
      where: { id },
      data: dto,
    });
  }

  async deleteParameter(id: string) {
    return this.prisma.testParameter.delete({
      where: { id },
    });
  }

  async remove(id: string) {
    // Note: This may fail if there are bills referencing this test
    return this.prisma.laboratoryTest.delete({
      where: { id },
    });
  }
}
