import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const PERMISSION_MATRIX = [
  {
    resource: 'users',
    actions: ['create', 'read', 'update', 'delete', 'assign_roles'],
  },
  {
    resource: 'roles',
    actions: ['create', 'read', 'update', 'delete', 'assign_permissions'],
  },
  {
    resource: 'patients',
    actions: ['create', 'read', 'update', 'delete', 'export'],
  },
  {
    resource: 'samples',
    actions: ['create', 'read', 'update', 'delete', 'process', 'export'],
  },
  { resource: 'tests', actions: ['create', 'read', 'update', 'delete'] },
  {
    resource: 'billing',
    actions: ['create', 'read', 'update', 'delete', 'export', 'apply_discount'],
  },
  {
    resource: 'reports',
    actions: ['create', 'read', 'update', 'delete', 'export', 'sign'],
  },
  { resource: 'dashboard', actions: ['read', 'export'] },
  { resource: 'settings', actions: ['read', 'update'] },
  { resource: 'monitoring', actions: ['read'] },
  { resource: 'audit_logs', actions: ['read', 'export'] },
  {
    resource: 'results',
    actions: ['entry', 'verify', 'authorize', 'dispatch', 'reopen', 'edit_locked'],
  },
];

const SYSTEM_ROLES = [
  {
    name: 'Superadmin',
    description: 'Superior role — full system access (all permissions)',
    isSystem: true,
    grantAll: true,
  },
  {
    name: 'Admin',
    description: 'Full system access',
    isSystem: true,
    grantAll: true,
  },
  {
    name: 'Lab Technician',
    description: 'Manages samples and results',
    isSystem: true,
    permissions: [
      'patients:read',
      'samples:create',
      'samples:read',
      'samples:update',
      'samples:process',
      'tests:read',
      'reports:create',
      'reports:read',
      'reports:update',
      'reports:sign',
      'results:entry',
      'results:verify',
      'dashboard:read',
    ],
  },
  {
    name: 'Doctor',
    description: 'Views patient data and reports',
    isSystem: true,
    permissions: [
      'patients:read',
      'samples:read',
      'tests:read',
      'reports:read',
      'reports:export',
      'results:verify',
      'results:authorize',
      'results:reopen',
      'dashboard:read',
    ],
  },
  {
    name: 'Receptionist',
    description: 'Manages patient registration and billing',
    isSystem: true,
    permissions: [
      'patients:create',
      'patients:read',
      'patients:update',
      'samples:create',
      'samples:read',
      'tests:read',
      'billing:create',
      'billing:read',
      'billing:update',
      'reports:read',
      'dashboard:read',
    ],
  },
];

// ─── Master Data ───────

const DEPARTMENTS = [
  { code: 'HEMATO', name: 'Hematology', sortOrder: 1 },
  { code: 'BIOCH', name: 'Biochemistry', sortOrder: 2 },
  { code: 'MICRO', name: 'Microbiology', sortOrder: 3 },
  { code: 'SERO', name: 'Serology', sortOrder: 4 },
  { code: 'IMMUNO', name: 'Immunology', sortOrder: 5 },
];

const METHODS = [
  { code: 'AA', name: 'Automated Analyzer' },
  { code: 'MICRO', name: 'Microscopy' },
  { code: 'CAS', name: 'Culture & Sensitivity' },
  { code: 'ELISA', name: 'ELISA' },
  { code: 'MANUAL', name: 'Manual Method' },
];

const SOURCES = [
  { code: 'BLOOD', name: 'Blood' },
  { code: 'URINE', name: 'Urine' },
  { code: 'SPUTUM', name: 'Sputum' },
  { code: 'STOOL', name: 'Stool' },
  { code: 'CSF', name: 'CSF' },
  { code: 'SWAB', name: 'Swab' },
  { code: 'SERUM', name: 'Serum' },
  { code: 'PLASMA', name: 'Plasma' },
];

const UNITS = [
  { code: 'MGDL', name: 'mg/dL' },
  { code: 'GDL', name: 'g/dL' },
  { code: 'IUL', name: 'IU/L' },
  { code: 'UL', name: 'U/L' },
  { code: 'CELLS', name: 'Cells/μL' },
  { code: 'PCT', name: '%' },
  { code: 'RATIO', name: 'Ratio' },
  { code: 'FL', name: 'fL' },
  { code: 'PG', name: 'pg' },
  { code: 'MMOL', name: 'mmol/L' },
  { code: 'CFU', name: 'CFU/mL' },
];

const ORGANISMS = [
  { name: 'E. coli', prefix: 'ECO' },
  { name: 'Staphylococcus aureus', prefix: 'SAU' },
  { name: 'Pseudomonas aeruginosa', prefix: 'PAE' },
  { name: 'Klebsiella pneumoniae', prefix: 'KPN' },
  { name: 'Streptococcus pyogenes', prefix: 'SPY' },
  { name: 'Salmonella typhi', prefix: 'STY' },
  { name: 'Proteus mirabilis', prefix: 'PMI' },
  { name: 'Enterococcus faecalis', prefix: 'EFA' },
  { name: 'Acinetobacter baumannii', prefix: 'ABA' },
  { name: 'Candida albicans', prefix: 'CAL' },
];

const ANTIBIOTICS = [
  'Amoxicillin',
  'Amoxicillin/Clavulanic Acid',
  'Ampicillin',
  'Azithromycin',
  'Cefepime',
  'Cefixime',
  'Cefotaxime',
  'Cefoxitin',
  'Ceftazidime',
  'Ceftriaxone',
  'Cefuroxime',
  'Cephalexin',
  'Ciprofloxacin',
  'Clindamycin',
  'Co-trimoxazole',
  'Doxycycline',
  'Erythromycin',
  'Gentamicin',
  'Imipenem',
  'Levofloxacin',
  'Meropenem',
  'Nitrofurantoin',
  'Norfloxacin',
  'Ofloxacin',
  'Penicillin',
  'Piperacillin/Tazobactam',
  'Tetracycline',
  'Tobramycin',
  'Vancomycin',
];

// ─── Test & Parameter Definitions ───────

interface TestDef {
  code: string;
  name: string;
  deptCode: string;
  methodCode: string;
  sourceCode: string;
  category: string;
  price: number;
  prefix: string;
  sortOrder: number;
  parameters: ParamDef[];
}

interface ParamDef {
  name: string;
  unitCode: string;
  inputType: string;
  gender: string;
  referenceRange: string;
  sortOrder: number;
  isHeading: boolean;
  defaultValue?: string;
  options?: string;
  growthOptions?: string;
  trackGrowth?: boolean;
}

interface PackageDef {
  code: string;
  name: string;
  description: string;
  price: number;
  testCodes: string[];
}

const TESTS: TestDef[] = [
  // ── Hematology ──
  {
    code: 'CBC',
    name: 'Complete Blood Count (CBC)',
    deptCode: 'HEMATO',
    methodCode: 'AA',
    sourceCode: 'BLOOD',
    category: 'Hematology',
    price: 500,
    prefix: 'HEM',
    sortOrder: 1,
    parameters: [
      {
        name: 'Hemoglobin',
        unitCode: 'GDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '13.0 - 17.0 (M) / 11.5 - 15.5 (F) g/dL',
        sortOrder: 1,
        isHeading: false,
      },
      {
        name: 'RBC Count',
        unitCode: 'CELLS',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '4.5 - 5.5 (M) / 4.0 - 5.0 (F) million/μL',
        sortOrder: 2,
        isHeading: false,
      },
      {
        name: 'WBC Count',
        unitCode: 'CELLS',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '4,000 - 11,000 /μL',
        sortOrder: 3,
        isHeading: false,
      },
      {
        name: 'Platelet Count',
        unitCode: 'CELLS',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '1.5 - 4.5 lakh/μL',
        sortOrder: 4,
        isHeading: false,
      },
      {
        name: 'Hematocrit (PCV)',
        unitCode: 'PCT',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '40 - 54 (M) / 36 - 46 (F) %',
        sortOrder: 5,
        isHeading: false,
      },
      {
        name: 'MCV',
        unitCode: 'FL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '80 - 100 fL',
        sortOrder: 6,
        isHeading: false,
      },
      {
        name: 'MCH',
        unitCode: 'PG',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '27 - 34 pg',
        sortOrder: 7,
        isHeading: false,
      },
      {
        name: 'MCHC',
        unitCode: 'GDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '32 - 36 g/dL',
        sortOrder: 8,
        isHeading: false,
      },
      {
        name: 'RDW',
        unitCode: 'PCT',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '11.5 - 14.5 %',
        sortOrder: 9,
        isHeading: false,
      },
      {
        name: 'Differential Count',
        unitCode: '',
        inputType: 'freetext',
        gender: 'Both',
        referenceRange: '',
        sortOrder: 10,
        isHeading: true,
      },
      {
        name: 'Neutrophils',
        unitCode: 'PCT',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '40 - 80 %',
        sortOrder: 11,
        isHeading: false,
      },
      {
        name: 'Lymphocytes',
        unitCode: 'PCT',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '20 - 40 %',
        sortOrder: 12,
        isHeading: false,
      },
      {
        name: 'Monocytes',
        unitCode: 'PCT',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '2 - 10 %',
        sortOrder: 13,
        isHeading: false,
      },
      {
        name: 'Eosinophils',
        unitCode: 'PCT',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '1 - 6 %',
        sortOrder: 14,
        isHeading: false,
      },
      {
        name: 'Basophils',
        unitCode: 'PCT',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '0 - 1 %',
        sortOrder: 15,
        isHeading: false,
      },
    ],
  },
  {
    code: 'ESR',
    name: 'Erythrocyte Sedimentation Rate (ESR)',
    deptCode: 'HEMATO',
    methodCode: 'MANUAL',
    sourceCode: 'BLOOD',
    category: 'Hematology',
    price: 150,
    prefix: 'HEM',
    sortOrder: 2,
    parameters: [
      {
        name: 'ESR (1st Hour)',
        unitCode: 'UL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '1 - 10 (M) / 1 - 20 (F) mm/hr',
        sortOrder: 1,
        isHeading: false,
      },
    ],
  },
  {
    code: 'PTINR',
    name: 'Prothrombin Time / INR',
    deptCode: 'HEMATO',
    methodCode: 'AA',
    sourceCode: 'PLASMA',
    category: 'Hematology',
    price: 400,
    prefix: 'HEM',
    sortOrder: 3,
    parameters: [
      {
        name: 'Prothrombin Time',
        unitCode: 'UL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '11 - 15 sec',
        sortOrder: 1,
        isHeading: false,
      },
      {
        name: 'INR',
        unitCode: 'RATIO',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '0.8 - 1.2',
        sortOrder: 2,
        isHeading: false,
      },
    ],
  },
  {
    code: 'BTCT',
    name: 'Bleeding Time / Clotting Time',
    deptCode: 'HEMATO',
    methodCode: 'MANUAL',
    sourceCode: 'BLOOD',
    category: 'Hematology',
    price: 100,
    prefix: 'HEM',
    sortOrder: 4,
    parameters: [
      {
        name: 'Bleeding Time',
        unitCode: 'UL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '1 - 3 min',
        sortOrder: 1,
        isHeading: false,
      },
      {
        name: 'Clotting Time',
        unitCode: 'UL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '3 - 7 min',
        sortOrder: 2,
        isHeading: false,
      },
    ],
  },
  {
    code: 'ABGRP',
    name: 'Blood Grouping & Rh Typing',
    deptCode: 'HEMATO',
    methodCode: 'MANUAL',
    sourceCode: 'BLOOD',
    category: 'Hematology',
    price: 150,
    prefix: 'HEM',
    sortOrder: 5,
    parameters: [
      {
        name: 'Blood Group',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: '',
        sortOrder: 1,
        isHeading: false,
        options: 'A+,A-,B+,B-,AB+,AB-,O+,O-',
      },
      {
        name: 'Rh Type',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: '',
        sortOrder: 2,
        isHeading: false,
        options: 'Positive,Negative',
      },
    ],
  },

  // ── Biochemistry ──
  {
    code: 'BSF',
    name: 'Blood Sugar (Fasting)',
    deptCode: 'BIOCH',
    methodCode: 'AA',
    sourceCode: 'SERUM',
    category: 'Biochemistry',
    price: 120,
    prefix: 'BIO',
    sortOrder: 1,
    parameters: [
      {
        name: 'Glucose (Fasting)',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '70 - 110 mg/dL',
        sortOrder: 1,
        isHeading: false,
      },
    ],
  },
  {
    code: 'BSPP',
    name: 'Blood Sugar (Post Prandial)',
    deptCode: 'BIOCH',
    methodCode: 'AA',
    sourceCode: 'SERUM',
    category: 'Biochemistry',
    price: 120,
    prefix: 'BIO',
    sortOrder: 2,
    parameters: [
      {
        name: 'Glucose (PP)',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '< 140 mg/dL',
        sortOrder: 1,
        isHeading: false,
      },
    ],
  },
  {
    code: 'BSR',
    name: 'Blood Sugar (Random)',
    deptCode: 'BIOCH',
    methodCode: 'AA',
    sourceCode: 'SERUM',
    category: 'Biochemistry',
    price: 120,
    prefix: 'BIO',
    sortOrder: 3,
    parameters: [
      {
        name: 'Glucose (Random)',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '< 200 mg/dL',
        sortOrder: 1,
        isHeading: false,
      },
    ],
  },
  {
    code: 'HBA1C',
    name: 'HbA1c (Glycosylated Hemoglobin)',
    deptCode: 'BIOCH',
    methodCode: 'AA',
    sourceCode: 'BLOOD',
    category: 'Biochemistry',
    price: 600,
    prefix: 'BIO',
    sortOrder: 4,
    parameters: [
      {
        name: 'HbA1c',
        unitCode: 'PCT',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '< 6.5 % (Diabetic: > 6.5%)',
        sortOrder: 1,
        isHeading: false,
      },
    ],
  },
  {
    code: 'LIPID',
    name: 'Lipid Profile',
    deptCode: 'BIOCH',
    methodCode: 'AA',
    sourceCode: 'SERUM',
    category: 'Biochemistry',
    price: 650,
    prefix: 'BIO',
    sortOrder: 5,
    parameters: [
      {
        name: 'Total Cholesterol',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '< 200 mg/dL',
        sortOrder: 1,
        isHeading: false,
      },
      {
        name: 'Triglycerides',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '< 150 mg/dL',
        sortOrder: 2,
        isHeading: false,
      },
      {
        name: 'HDL Cholesterol',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '> 40 (M) / > 50 (F) mg/dL',
        sortOrder: 3,
        isHeading: false,
      },
      {
        name: 'LDL Cholesterol',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '< 130 mg/dL',
        sortOrder: 4,
        isHeading: false,
      },
      {
        name: 'VLDL',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '5 - 40 mg/dL',
        sortOrder: 5,
        isHeading: false,
      },
      {
        name: 'TC/HDL Ratio',
        unitCode: 'RATIO',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '< 5.0',
        sortOrder: 6,
        isHeading: false,
      },
    ],
  },
  {
    code: 'LFT',
    name: 'Liver Function Test (LFT)',
    deptCode: 'BIOCH',
    methodCode: 'AA',
    sourceCode: 'SERUM',
    category: 'Biochemistry',
    price: 750,
    prefix: 'BIO',
    sortOrder: 6,
    parameters: [
      {
        name: 'Liver Enzymes',
        unitCode: '',
        inputType: 'freetext',
        gender: 'Both',
        referenceRange: '',
        sortOrder: 1,
        isHeading: true,
      },
      {
        name: 'SGOT / AST',
        unitCode: 'UL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '8 - 45 U/L',
        sortOrder: 2,
        isHeading: false,
      },
      {
        name: 'SGPT / ALT',
        unitCode: 'UL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '7 - 56 U/L',
        sortOrder: 3,
        isHeading: false,
      },
      {
        name: 'ALP (Alkaline Phosphatase)',
        unitCode: 'UL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '44 - 147 U/L',
        sortOrder: 4,
        isHeading: false,
      },
      {
        name: 'GGT',
        unitCode: 'UL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '9 - 48 U/L',
        sortOrder: 5,
        isHeading: false,
      },
      {
        name: 'Bilirubin',
        unitCode: '',
        inputType: 'freetext',
        gender: 'Both',
        referenceRange: '',
        sortOrder: 6,
        isHeading: true,
      },
      {
        name: 'Total Bilirubin',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '< 1.2 mg/dL',
        sortOrder: 7,
        isHeading: false,
      },
      {
        name: 'Direct Bilirubin',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '< 0.3 mg/dL',
        sortOrder: 8,
        isHeading: false,
      },
      {
        name: 'Indirect Bilirubin',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '< 0.9 mg/dL',
        sortOrder: 9,
        isHeading: false,
      },
      {
        name: 'Proteins',
        unitCode: '',
        inputType: 'freetext',
        gender: 'Both',
        referenceRange: '',
        sortOrder: 10,
        isHeading: true,
      },
      {
        name: 'Total Protein',
        unitCode: 'GDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '6.4 - 8.3 g/dL',
        sortOrder: 11,
        isHeading: false,
      },
      {
        name: 'Albumin',
        unitCode: 'GDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '3.5 - 5.0 g/dL',
        sortOrder: 12,
        isHeading: false,
      },
      {
        name: 'Globulin',
        unitCode: 'GDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '2.0 - 3.5 g/dL',
        sortOrder: 13,
        isHeading: false,
      },
      {
        name: 'A/G Ratio',
        unitCode: 'RATIO',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '1.0 - 2.0',
        sortOrder: 14,
        isHeading: false,
      },
    ],
  },
  {
    code: 'KFT',
    name: 'Kidney Function Test (KFT)',
    deptCode: 'BIOCH',
    methodCode: 'AA',
    sourceCode: 'SERUM',
    category: 'Biochemistry',
    price: 650,
    prefix: 'BIO',
    sortOrder: 7,
    parameters: [
      {
        name: 'Serum Creatinine',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '0.6 - 1.2 (M) / 0.5 - 1.0 (F) mg/dL',
        sortOrder: 1,
        isHeading: false,
      },
      {
        name: 'Blood Urea',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '15 - 40 mg/dL',
        sortOrder: 2,
        isHeading: false,
      },
      {
        name: 'BUN',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '7 - 20 mg/dL',
        sortOrder: 3,
        isHeading: false,
      },
      {
        name: 'Uric Acid',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '3.4 - 7.0 (M) / 2.4 - 6.0 (F) mg/dL',
        sortOrder: 4,
        isHeading: false,
      },
      {
        name: 'Sodium (Na+)',
        unitCode: 'MMOL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '136 - 145 mmol/L',
        sortOrder: 5,
        isHeading: false,
      },
      {
        name: 'Potassium (K+)',
        unitCode: 'MMOL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '3.5 - 5.1 mmol/L',
        sortOrder: 6,
        isHeading: false,
      },
      {
        name: 'Chloride (Cl-)',
        unitCode: 'MMOL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '98 - 107 mmol/L',
        sortOrder: 7,
        isHeading: false,
      },
    ],
  },
  {
    code: 'BIO_CALCIUM',
    name: 'Serum Calcium',
    deptCode: 'BIOCH',
    methodCode: 'AA',
    sourceCode: 'SERUM',
    category: 'Biochemistry',
    price: 300,
    prefix: 'BIO',
    sortOrder: 8,
    parameters: [
      {
        name: 'Total Calcium',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '8.5 - 10.5 mg/dL',
        sortOrder: 1,
        isHeading: false,
      },
    ],
  },
  {
    code: 'BIO_URIC',
    name: 'Serum Uric Acid',
    deptCode: 'BIOCH',
    methodCode: 'AA',
    sourceCode: 'SERUM',
    category: 'Biochemistry',
    price: 250,
    prefix: 'BIO',
    sortOrder: 9,
    parameters: [
      {
        name: 'Uric Acid',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '3.4 - 7.0 (M) / 2.4 - 6.0 (F) mg/dL',
        sortOrder: 1,
        isHeading: false,
      },
    ],
  },

  // ── Microbiology ──
  {
    code: 'URINE_RM',
    name: 'Urine Routine & Microscopy',
    deptCode: 'MICRO',
    methodCode: 'MICRO',
    sourceCode: 'URINE',
    category: 'Microbiology',
    price: 200,
    prefix: 'MIC',
    sortOrder: 1,
    parameters: [
      {
        name: 'Physical Examination',
        unitCode: '',
        inputType: 'freetext',
        gender: 'Both',
        referenceRange: '',
        sortOrder: 1,
        isHeading: true,
      },
      {
        name: 'Color',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Pale Yellow',
        sortOrder: 2,
        isHeading: false,
        options: 'Pale Yellow,Yellow,Dark Yellow,Amber,Red,Brown,Colorless',
      },
      {
        name: 'Appearance',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Clear',
        sortOrder: 3,
        isHeading: false,
        options: 'Clear,Slightly Turbid,Turbid,Hazy',
      },
      {
        name: 'Specific Gravity',
        unitCode: 'RATIO',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '1.005 - 1.030',
        sortOrder: 4,
        isHeading: false,
      },
      {
        name: 'pH',
        unitCode: '',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '4.5 - 8.0',
        sortOrder: 5,
        isHeading: false,
      },
      {
        name: 'Chemical Examination',
        unitCode: '',
        inputType: 'freetext',
        gender: 'Both',
        referenceRange: '',
        sortOrder: 6,
        isHeading: true,
      },
      {
        name: 'Protein',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Nil',
        sortOrder: 7,
        isHeading: false,
        options: 'Nil,Trace,1+,2+,3+,4+',
      },
      {
        name: 'Glucose',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Nil',
        sortOrder: 8,
        isHeading: false,
        options: 'Nil,Trace,1+,2+,3+,4+',
      },
      {
        name: 'Ketones',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Nil',
        sortOrder: 9,
        isHeading: false,
        options: 'Nil,Trace,1+,2+,3+',
      },
      {
        name: 'Blood',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Nil',
        sortOrder: 10,
        isHeading: false,
        options: 'Nil,Trace,1+,2+,3+',
      },
      {
        name: 'Bilirubin',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Nil',
        sortOrder: 11,
        isHeading: false,
        options: 'Nil,1+,2+,3+',
      },
      {
        name: 'Urobilinogen',
        unitCode: '',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '0.1 - 1.0 Ehrlich U/dL',
        sortOrder: 12,
        isHeading: false,
      },
      {
        name: 'Nitrite',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Negative',
        sortOrder: 13,
        isHeading: false,
        options: 'Negative,Positive',
      },
      {
        name: 'Leukocytes',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Nil',
        sortOrder: 14,
        isHeading: false,
        options: 'Nil,Trace,1+,2+,3+',
      },
      {
        name: 'Microscopic Examination',
        unitCode: '',
        inputType: 'freetext',
        gender: 'Both',
        referenceRange: '',
        sortOrder: 15,
        isHeading: true,
      },
      {
        name: 'RBCs',
        unitCode: 'CELLS',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '0 - 2 /hpf',
        sortOrder: 16,
        isHeading: false,
      },
      {
        name: 'WBCs',
        unitCode: 'CELLS',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '0 - 5 /hpf',
        sortOrder: 17,
        isHeading: false,
      },
      {
        name: 'Epithelial Cells',
        unitCode: 'CELLS',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '1 - 5 /lpf',
        sortOrder: 18,
        isHeading: false,
      },
      {
        name: 'Casts',
        unitCode: '',
        inputType: 'freetext',
        gender: 'Both',
        referenceRange: 'Nil',
        sortOrder: 19,
        isHeading: false,
      },
      {
        name: 'Crystals',
        unitCode: '',
        inputType: 'freetext',
        gender: 'Both',
        referenceRange: 'Nil',
        sortOrder: 20,
        isHeading: false,
      },
    ],
  },
  {
    code: 'STOOL',
    name: 'Stool Examination (Routine)',
    deptCode: 'MICRO',
    methodCode: 'MICRO',
    sourceCode: 'STOOL',
    category: 'Microbiology',
    price: 200,
    prefix: 'MIC',
    sortOrder: 2,
    parameters: [
      {
        name: 'Physical Examination',
        unitCode: '',
        inputType: 'freetext',
        gender: 'Both',
        referenceRange: '',
        sortOrder: 1,
        isHeading: true,
      },
      {
        name: 'Color',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Brown',
        sortOrder: 2,
        isHeading: false,
        options: 'Brown,Black,Red,Pale Yellow,Green',
      },
      {
        name: 'Consistency',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Formed',
        sortOrder: 3,
        isHeading: false,
        options: 'Formed,Soft,Semi-Formed,Watery,Hard',
      },
      {
        name: 'Mucus',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Nil',
        sortOrder: 4,
        isHeading: false,
        options: 'Nil,1+,2+,3+',
      },
      {
        name: 'Blood',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Nil',
        sortOrder: 5,
        isHeading: false,
        options: 'Nil,Occult,Frank',
      },
      {
        name: 'Microscopic Examination',
        unitCode: '',
        inputType: 'freetext',
        gender: 'Both',
        referenceRange: '',
        sortOrder: 6,
        isHeading: true,
      },
      {
        name: 'Pus Cells',
        unitCode: 'CELLS',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '0 - 5 /hpf',
        sortOrder: 7,
        isHeading: false,
      },
      {
        name: 'RBCs',
        unitCode: 'CELLS',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '0 - 2 /hpf',
        sortOrder: 8,
        isHeading: false,
      },
      {
        name: 'Ova / Cysts',
        unitCode: '',
        inputType: 'freetext',
        gender: 'Both',
        referenceRange: 'Nil',
        sortOrder: 9,
        isHeading: false,
      },
    ],
  },
  {
    code: 'URINE_CS',
    name: 'Urine Culture & Sensitivity (C/S)',
    deptCode: 'MICRO',
    methodCode: 'CAS',
    sourceCode: 'URINE',
    category: 'Microbiology',
    price: 500,
    prefix: 'MIC',
    sortOrder: 3,
    parameters: [
      {
        name: 'Culture Results',
        unitCode: '',
        inputType: 'organism',
        gender: 'Both',
        referenceRange: 'No Growth',
        sortOrder: 1,
        isHeading: false,
        growthOptions: '["Scanty","Moderate","Heavy","No Growth"]',
        trackGrowth: true,
      },
    ],
  },
  {
    code: 'SPUTUM_CS',
    name: 'Sputum Culture & Sensitivity (C/S)',
    deptCode: 'MICRO',
    methodCode: 'CAS',
    sourceCode: 'SPUTUM',
    category: 'Microbiology',
    price: 600,
    prefix: 'MIC',
    sortOrder: 4,
    parameters: [
      {
        name: 'Culture Results',
        unitCode: '',
        inputType: 'organism',
        gender: 'Both',
        referenceRange: 'No Growth',
        sortOrder: 1,
        isHeading: false,
        growthOptions: '["Scanty","Moderate","Heavy","No Growth"]',
        trackGrowth: true,
      },
    ],
  },
  {
    code: 'GRAM_STAIN',
    name: 'Gram Stain',
    deptCode: 'MICRO',
    methodCode: 'MICRO',
    sourceCode: 'SWAB',
    category: 'Microbiology',
    price: 150,
    prefix: 'MIC',
    sortOrder: 5,
    parameters: [
      {
        name: 'Gram-positive Cocci',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Nil',
        sortOrder: 1,
        isHeading: false,
        options: 'Nil,1+,2+,3+,4+',
      },
      {
        name: 'Gram-negative Bacilli',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Nil',
        sortOrder: 2,
        isHeading: false,
        options: 'Nil,1+,2+,3+,4+',
      },
      {
        name: 'Yeast Cells',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Nil',
        sortOrder: 3,
        isHeading: false,
        options: 'Nil,Present',
      },
      {
        name: 'Pus Cells',
        unitCode: 'CELLS',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '0 - 5 /hpf',
        sortOrder: 4,
        isHeading: false,
      },
      {
        name: 'Epithelial Cells',
        unitCode: 'CELLS',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '1 - 5 /lpf',
        sortOrder: 5,
        isHeading: false,
      },
    ],
  },

  // ── Serology ──
  {
    code: 'WIDAL',
    name: 'Widal Test (Slide & Tube)',
    deptCode: 'SERO',
    methodCode: 'MANUAL',
    sourceCode: 'SERUM',
    category: 'Serology',
    price: 300,
    prefix: 'SER',
    sortOrder: 1,
    parameters: [
      {
        name: 'S. Typhi "O" Antigen',
        unitCode: '',
        inputType: 'freetext',
        gender: 'Both',
        referenceRange: '< 1:80',
        sortOrder: 1,
        isHeading: false,
      },
      {
        name: 'S. Typhi "H" Antigen',
        unitCode: '',
        inputType: 'freetext',
        gender: 'Both',
        referenceRange: '< 1:160',
        sortOrder: 2,
        isHeading: false,
      },
      {
        name: 'S. Paratyphi "AH"',
        unitCode: '',
        inputType: 'freetext',
        gender: 'Both',
        referenceRange: '< 1:80',
        sortOrder: 3,
        isHeading: false,
      },
      {
        name: 'S. Paratyphi "BH"',
        unitCode: '',
        inputType: 'freetext',
        gender: 'Both',
        referenceRange: '< 1:80',
        sortOrder: 4,
        isHeading: false,
      },
    ],
  },
  {
    code: 'DENGUE_NS1',
    name: 'Dengue NS1 Antigen',
    deptCode: 'SERO',
    methodCode: 'ELISA',
    sourceCode: 'SERUM',
    category: 'Serology',
    price: 1200,
    prefix: 'SER',
    sortOrder: 2,
    parameters: [
      {
        name: 'NS1 Antigen',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Negative',
        sortOrder: 1,
        isHeading: false,
        options: 'Positive,Negative',
      },
    ],
  },
  {
    code: 'DENGUE_IGM',
    name: 'Dengue IgG / IgM',
    deptCode: 'SERO',
    methodCode: 'ELISA',
    sourceCode: 'SERUM',
    category: 'Serology',
    price: 1500,
    prefix: 'SER',
    sortOrder: 3,
    parameters: [
      {
        name: 'Dengue IgG',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Negative',
        sortOrder: 1,
        isHeading: false,
        options: 'Positive,Negative',
      },
      {
        name: 'Dengue IgM',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Negative',
        sortOrder: 2,
        isHeading: false,
        options: 'Positive,Negative',
      },
    ],
  },
  {
    code: 'HBSAG',
    name: 'HBsAg (Hepatitis B Surface Antigen)',
    deptCode: 'SERO',
    methodCode: 'ELISA',
    sourceCode: 'SERUM',
    category: 'Serology',
    price: 400,
    prefix: 'SER',
    sortOrder: 4,
    parameters: [
      {
        name: 'HBsAg',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Non-reactive',
        sortOrder: 1,
        isHeading: false,
        options: 'Reactive,Non-reactive',
      },
    ],
  },
  {
    code: 'ANTI_HCV',
    name: 'Anti-HCV (Hepatitis C Antibody)',
    deptCode: 'SERO',
    methodCode: 'ELISA',
    sourceCode: 'SERUM',
    category: 'Serology',
    price: 500,
    prefix: 'SER',
    sortOrder: 5,
    parameters: [
      {
        name: 'Anti-HCV',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Non-reactive',
        sortOrder: 1,
        isHeading: false,
        options: 'Reactive,Non-reactive',
      },
    ],
  },
  {
    code: 'ANTI_HIV',
    name: 'Anti-HIV (1 & 2)',
    deptCode: 'SERO',
    methodCode: 'ELISA',
    sourceCode: 'SERUM',
    category: 'Serology',
    price: 500,
    prefix: 'SER',
    sortOrder: 6,
    parameters: [
      {
        name: 'Anti-HIV',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Non-reactive',
        sortOrder: 1,
        isHeading: false,
        options: 'Reactive,Non-reactive',
      },
    ],
  },
  {
    code: 'VDRL',
    name: 'VDRL / RPR (Syphilis Screening)',
    deptCode: 'SERO',
    methodCode: 'MANUAL',
    sourceCode: 'SERUM',
    category: 'Serology',
    price: 250,
    prefix: 'SER',
    sortOrder: 7,
    parameters: [
      {
        name: 'VDRL / RPR',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Non-reactive',
        sortOrder: 1,
        isHeading: false,
        options: 'Reactive,Non-reactive',
      },
    ],
  },
  {
    code: 'TPHA',
    name: 'TPHA (Treponema Pallidum Hemagglutination)',
    deptCode: 'SERO',
    methodCode: 'MANUAL',
    sourceCode: 'SERUM',
    category: 'Serology',
    price: 400,
    prefix: 'SER',
    sortOrder: 8,
    parameters: [
      {
        name: 'TPHA',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Non-reactive',
        sortOrder: 1,
        isHeading: false,
        options: 'Reactive,Non-reactive',
      },
    ],
  },
  {
    code: 'MALARIA',
    name: 'Malaria Antigen Test (Pan/Pf)',
    deptCode: 'SERO',
    methodCode: 'MANUAL',
    sourceCode: 'BLOOD',
    category: 'Serology',
    price: 350,
    prefix: 'SER',
    sortOrder: 9,
    parameters: [
      {
        name: 'Malaria Pan Antigen',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Negative',
        sortOrder: 1,
        isHeading: false,
        options: 'Positive,Negative',
      },
      {
        name: 'Malaria Pf Antigen',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Negative',
        sortOrder: 2,
        isHeading: false,
        options: 'Positive,Negative',
      },
    ],
  },
  {
    code: 'TYPHIDOT',
    name: 'Typhoid IgG / IgM (Card Test)',
    deptCode: 'SERO',
    methodCode: 'ELISA',
    sourceCode: 'SERUM',
    category: 'Serology',
    price: 600,
    prefix: 'SER',
    sortOrder: 10,
    parameters: [
      {
        name: 'Typhoid IgG',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Negative',
        sortOrder: 1,
        isHeading: false,
        options: 'Positive,Negative',
      },
      {
        name: 'Typhoid IgM',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Negative',
        sortOrder: 2,
        isHeading: false,
        options: 'Positive,Negative',
      },
    ],
  },
  {
    code: 'PREGNANCY',
    name: 'Pregnancy Test (Urine - hCG)',
    deptCode: 'SERO',
    methodCode: 'MANUAL',
    sourceCode: 'URINE',
    category: 'Serology',
    price: 200,
    prefix: 'SER',
    sortOrder: 11,
    parameters: [
      {
        name: 'hCG (Urine)',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Female',
        referenceRange: 'Negative',
        sortOrder: 1,
        isHeading: false,
        options: 'Positive,Negative',
      },
    ],
  },

  // ── Immunology ──
  {
    code: 'CRP',
    name: 'C-Reactive Protein (CRP)',
    deptCode: 'IMMUNO',
    methodCode: 'ELISA',
    sourceCode: 'SERUM',
    category: 'Immunology',
    price: 400,
    prefix: 'IMM',
    sortOrder: 1,
    parameters: [
      {
        name: 'CRP',
        unitCode: 'MGDL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '< 6 mg/L',
        sortOrder: 1,
        isHeading: false,
      },
    ],
  },
  {
    code: 'RA_FACTOR',
    name: 'Rheumatoid Factor (RA Factor)',
    deptCode: 'IMMUNO',
    methodCode: 'ELISA',
    sourceCode: 'SERUM',
    category: 'Immunology',
    price: 500,
    prefix: 'IMM',
    sortOrder: 2,
    parameters: [
      {
        name: 'RA Factor',
        unitCode: 'IUL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '< 14 IU/mL',
        sortOrder: 1,
        isHeading: false,
      },
    ],
  },
  {
    code: 'ASO_TITER',
    name: 'ASO Titer (Anti-Streptolysin O)',
    deptCode: 'IMMUNO',
    methodCode: 'ELISA',
    sourceCode: 'SERUM',
    category: 'Immunology',
    price: 500,
    prefix: 'IMM',
    sortOrder: 3,
    parameters: [
      {
        name: 'ASO Titer',
        unitCode: 'IUL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '< 200 IU/mL',
        sortOrder: 1,
        isHeading: false,
      },
    ],
  },
  {
    code: 'ANA',
    name: 'Antinuclear Antibody (ANA)',
    deptCode: 'IMMUNO',
    methodCode: 'ELISA',
    sourceCode: 'SERUM',
    category: 'Immunology',
    price: 1500,
    prefix: 'IMM',
    sortOrder: 4,
    parameters: [
      {
        name: 'ANA',
        unitCode: '',
        inputType: 'picklist',
        gender: 'Both',
        referenceRange: 'Negative',
        sortOrder: 1,
        isHeading: false,
        options: 'Positive,Negative',
      },
    ],
  },
  {
    code: 'TSH',
    name: 'Thyroid Stimulating Hormone (TSH)',
    deptCode: 'IMMUNO',
    methodCode: 'ELISA',
    sourceCode: 'SERUM',
    category: 'Immunology',
    price: 500,
    prefix: 'IMM',
    sortOrder: 5,
    parameters: [
      {
        name: 'TSH',
        unitCode: 'IUL',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '0.35 - 5.50 μIU/mL',
        sortOrder: 1,
        isHeading: false,
      },
    ],
  },
  {
    code: 'FT4',
    name: 'Free T4 (Thyroxine)',
    deptCode: 'IMMUNO',
    methodCode: 'ELISA',
    sourceCode: 'SERUM',
    category: 'Immunology',
    price: 500,
    prefix: 'IMM',
    sortOrder: 6,
    parameters: [
      {
        name: 'Free T4',
        unitCode: '',
        inputType: 'numeric',
        gender: 'Both',
        referenceRange: '0.8 - 2.0 ng/dL',
        sortOrder: 1,
        isHeading: false,
      },
    ],
  },
];

// ─── Test Packages ───────

const PACKAGES: PackageDef[] = [
  {
    code: 'PKG_FULL_HEALTH',
    name: 'Complete Health Checkup',
    description:
      'Comprehensive health screening including CBC, Lipid Profile, LFT, KFT, Blood Sugar, and Urine Analysis',
    price: 2500,
    testCodes: ['CBC', 'BSF', 'LIPID', 'LFT', 'KFT', 'URINE_RM'],
  },
  {
    code: 'PKG_BASIC_HEALTH',
    name: 'Basic Health Checkup',
    description:
      'Essential health screening with CBC, Blood Sugar, and Lipid Profile',
    price: 1200,
    testCodes: ['CBC', 'BSF', 'LIPID'],
  },
  {
    code: 'PKG_CARDIAC',
    name: 'Cardiac Risk Profile',
    description:
      'Cardiac assessment including Lipid Profile, Blood Sugar, and related markers',
    price: 1500,
    testCodes: ['LIPID', 'BSF', 'BSPP', 'HBA1C'],
  },
  {
    code: 'PKG_LIVER',
    name: 'Liver Function Profile',
    description: 'Comprehensive liver function assessment',
    price: 1200,
    testCodes: ['LFT', 'CBC', 'BSF'],
  },
  {
    code: 'PKG_KIDNEY',
    name: 'Kidney Function Profile',
    description: 'Kidney health assessment with electrolytes',
    price: 1200,
    testCodes: ['KFT', 'CBC'],
  },
  {
    code: 'PKG_DIABETES',
    name: 'Diabetes Profile',
    description: 'Complete diabetes workup including fasting, PP, and HbA1c',
    price: 1000,
    testCodes: ['BSF', 'BSPP', 'BSR', 'HBA1C'],
  },
  {
    code: 'PKG_FEVER',
    name: 'Fever Profile',
    description:
      'Comprehensive fever workup including CBC, Widal, Dengue, Typhoid, Malaria, and CRP',
    price: 3000,
    testCodes: [
      'CBC',
      'WIDAL',
      'DENGUE_NS1',
      'DENGUE_IGM',
      'TYPHIDOT',
      'MALARIA',
      'CRP',
    ],
  },
  {
    code: 'PKG_THYROID',
    name: 'Thyroid Profile',
    description: 'Thyroid function assessment',
    price: 1200,
    testCodes: ['TSH', 'FT4'],
  },
  {
    code: 'PKG_PREGNANCY',
    name: 'Antenatal Profile (Pregnancy)',
    description:
      'Essential antenatal screening including CBC, Blood Group, Blood Sugar, HIV, HBsAg, VDRL, and Urine',
    price: 2000,
    testCodes: ['CBC', 'ABGRP', 'BSF', 'ANTI_HIV', 'HBSAG', 'VDRL', 'URINE_RM'],
  },
  {
    code: 'PKG_PRE_EMPLOY',
    name: 'Pre-Employment Checkup',
    description: 'Standard pre-employment health screening',
    price: 1500,
    testCodes: ['CBC', 'BSF', 'URINE_RM', 'STOOL', 'LFT'],
  },
  {
    code: 'PKG_DENGUE',
    name: 'Dengue Profile',
    description: 'Complete dengue workup including CBC, NS1, IgG/IgM',
    price: 2500,
    testCodes: ['CBC', 'DENGUE_NS1', 'DENGUE_IGM'],
  },
];

// ─── Helper ───────

const getById = (
  arr: { id: string; [key: string]: any }[],
  key: string,
  val: string,
) => arr.find((i) => i[key] === val)!.id;

// ────────────────────────────────────────────────────────────────
// MAIN SEED FUNCTION
// ────────────────────────────────────────────────────────────────

async function main() {
  console.log('🌱 Starting seed...\n');

  // ── Step 1: RBAC ──
  console.log('━━━ RBAC ─────');
  const allPermissions: { id: string; resource: string; action: string }[] = [];
  for (const group of PERMISSION_MATRIX) {
    for (const action of group.actions) {
      const perm = await prisma.permission.upsert({
        where: { resource_action: { resource: group.resource, action } },
        create: {
          resource: group.resource,
          action,
          description: `${action} on ${group.resource}`,
        },
        update: {},
      });
      allPermissions.push(perm);
    }
  }
  console.log(`  ✓ ${allPermissions.length} permissions`);

  for (const roleData of SYSTEM_ROLES) {
    const role = await prisma.role.upsert({
      where: { name: roleData.name },
      create: {
        name: roleData.name,
        description: roleData.description,
        isSystem: roleData.isSystem,
      },
      update: { description: roleData.description },
    });
    const targetPermissions = roleData.grantAll
      ? allPermissions
      : allPermissions.filter((p) =>
          roleData.permissions?.includes(`${p.resource}:${p.action}`),
        );
    for (const perm of targetPermissions) {
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: role.id, permissionId: perm.id },
        },
        create: { roleId: role.id, permissionId: perm.id },
        update: {},
      });
    }
    console.log(`  ✓ Role "${roleData.name}"`);
  }

  const superadminRole = await prisma.role.findUnique({ where: { name: 'Superadmin' } });
  const adminRole = await prisma.role.findUnique({ where: { name: 'Admin' } });

  // Find-or-create the admin user. Prefer an existing user with username
  // 'admin' so re-seeding never creates a duplicate; fall back to the
  // default email for fresh installs.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- seed script mirrors existing `as any` upsert below
  let adminUser: any = await prisma.user.findUnique({ where: { username: 'admin' } });
  if (!adminUser) {
    adminUser = await (prisma.user as any).upsert({
      where: { email: 'admin@lis.local' },
      create: {
        name: 'System Administrator',
        username: 'admin',
        email: 'admin@lis.local',
        password: await bcrypt.hash('Admin@123', 10),
      },
      update: {},
    });
  }

  // The superior Superadmin role (all permissions) is allocated to the admin
  // user by default, alongside the Admin role for backward compatibility.
  for (const role of [superadminRole, adminRole]) {
    if (role) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: adminUser.id, roleId: role.id } },
        create: { userId: adminUser.id, roleId: role.id },
        update: {},
      });
    }
  }
  console.log(`  ✓ Admin: ${adminUser.username} / Admin@123 (roles: Superadmin, Admin)\n`);

  // ── Step 2: Master Data ──
  console.log('━━━ Master Data ─────');

  const depts: {
    id: string;
    code: string | null;
    name: string;
    sortOrder: number | null;
  }[] = [];
  for (const d of DEPARTMENTS) {
    const dept = await prisma.department.upsert({
      where: { name: d.name },
      create: d,
      update: {},
    });
    depts.push(dept);
    console.log(`  Dept: ${dept.name}`);
  }

  const methods: { id: string; code: string | null; name: string }[] = [];
  for (const m of METHODS) {
    // Upsert by code first (more stable unique key), fall back to name
    let method;
    if (m.code) {
      method = await prisma.testMethod.upsert({
        where: { code: m.code },
        create: m,
        update: {},
      });
    } else {
      method = await prisma.testMethod.upsert({
        where: { name: m.name },
        create: m,
        update: {},
      });
    }
    methods.push(method);
  }
  console.log(`  ✓ ${methods.length} methods`);

  const sources: { id: string; code: string | null; name: string }[] = [];
  for (const s of SOURCES) {
    let source;
    if (s.code) {
      source = await prisma.testSource.upsert({
        where: { code: s.code },
        create: s,
        update: {},
      });
    } else {
      source = await prisma.testSource.upsert({
        where: { name: s.name },
        create: s,
        update: {},
      });
    }
    sources.push(source);
  }
  console.log(`  ✓ ${sources.length} sources`);

  const units: { id: string; code: string | null; name: string }[] = [];
  for (const u of UNITS) {
    let unit;
    if (u.code) {
      unit = await prisma.testUnit.upsert({
        where: { code: u.code },
        create: u,
        update: {},
      });
    } else {
      unit = await prisma.testUnit.upsert({
        where: { name: u.name },
        create: u,
        update: {},
      });
    }
    units.push(unit);
  }
  console.log(`  ✓ ${units.length} units`);

  const orgs: { id: string; name: string }[] = [];
  for (const o of ORGANISMS) {
    const org = await prisma.testOrganism.upsert({
      where: { name: o.name },
      create: { code: o.prefix, name: o.name, prefix: o.prefix },
      update: {},
    });
    orgs.push(org);
  }
  console.log(`  ✓ ${orgs.length} organisms`);

  const abs: { id: string; name: string }[] = [];
  const usedCodes = new Set<string>();
  for (const a of ANTIBIOTICS) {
    // Generate a unique code: strip non-letters, take first 4, dedup with suffix
    let baseCode = a.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase() || a.slice(0, 4).toUpperCase();
    let code = baseCode;
    let suffix = 1;
    while (usedCodes.has(code)) {
      code = baseCode.slice(0, 3) + String(suffix);
      suffix++;
    }
    usedCodes.add(code);
    const ab = await prisma.testAntibiotic.upsert({
      where: { name: a },
      create: { code, name: a },
      update: {},
    });
    abs.push(ab);
  }
  console.log(`  ✓ ${abs.length} antibiotics\n`);

  // ── Step 3: Tests & Parameters ──
  console.log('━━━ Tests & Parameters ─────');

  const deptByCode = (code: string) => getById(depts, 'code', code);
  const methodByCode = (code: string) => getById(methods, 'code', code);
  const sourceByCode = (code: string) => getById(sources, 'code', code);
  const unitByCode = (code: string) => {
    if (!code) return null;
    return getById(units, 'code', code);
  };

  let testCount = 0;
  let paramCount = 0;

  for (const t of TESTS) {
    const test = await prisma.laboratoryTest.upsert({
      where: { code: t.code },
      create: {
        code: t.code,
        name: t.name,
        departmentId: deptByCode(t.deptCode),
        methodId: methodByCode(t.methodCode),
        sourceId: sourceByCode(t.sourceCode),
        category: t.category,
        price: t.price,
        prefix: t.prefix,
        sortOrder: t.sortOrder,
        isActive: true,
      },
      update: {},
    });
    testCount++;

    // Delete existing parameters for this test (so re-running seed is idempotent)
    await prisma.testParameter.deleteMany({ where: { testId: test.id } });

    for (const p of t.parameters) {
      const unitId = p.unitCode ? unitByCode(p.unitCode) : null;
      const parameterData: any = {
        testId: test.id,
        name: p.name,
        inputType: p.inputType,
        gender: p.gender,
        referenceRange: p.referenceRange,
        sortOrder: p.sortOrder,
        isHeading: p.isHeading,
        ...(p.defaultValue ? { defaultValue: p.defaultValue } : {}),
        ...(p.options ? { options: p.options } : {}),
      };

      // Handle microbiology-specific fields
      if (p.inputType === 'organism') {
        if (p.growthOptions) {
          parameterData.growthOptions = p.growthOptions;
        }
        if (p.trackGrowth) {
          parameterData.trackGrowth = p.trackGrowth;
        }
        // Link all antibiotics and organisms for C&S parameters
        parameterData.antibioticIds = abs.map((a) => a.id).join(',');
        parameterData.organismIds = orgs.map((o) => o.id).join(',');
      }

      if (unitId) {
        parameterData.unitId = unitId;
      }

      await prisma.testParameter.create({ data: parameterData });
      paramCount++;
    }

    console.log(
      `  ${t.code.padEnd(20)} ${t.name.padEnd(40)} ${t.parameters.length} params`,
    );
  }
  console.log(`  ✓ ${testCount} tests, ${paramCount} parameters\n`);

  // ── Step 4: Test Packages ──
  console.log('━━━ Test Packages ─────');

  let pkgCount = 0;

  for (const pk of PACKAGES) {
    const pkg = await prisma.testPackage.upsert({
      where: { code: pk.code },
      create: {
        code: pk.code,
        name: pk.name,
        description: pk.description,
        price: pk.price,
        isActive: true,
      },
      update: {},
    });

    // Link tests to package
    for (const testCode of pk.testCodes) {
      const test = await prisma.laboratoryTest.findUnique({
        where: { code: testCode },
      });
      if (test) {
        await prisma.testPackageItem.upsert({
          where: { packageId_testId: { packageId: pkg.id, testId: test.id } },
          create: { packageId: pkg.id, testId: test.id },
          update: {},
        });
      } else {
        console.log(
          `  ⚠ Package "${pk.code}": Test "${testCode}" not found, skipping`,
        );
      }
    }

    pkgCount++;
    console.log(
      `  ${pk.code.padEnd(20)} ${pk.name.padEnd(40)} ${pk.price} NPR (${pk.testCodes.length} tests)`,
    );
  }
  console.log(`  ✓ ${pkgCount} packages\n`);

  // ── Step 5: Counters ──
  console.log('━━━ Counters ─────');

  await prisma.counter.upsert({
    where: { id: 'lab_no' },
    create: { id: 'lab_no', value: 100000 },
    update: {},
  });
  await prisma.counter.upsert({
    where: { id: 'bill_no' },
    create: { id: 'bill_no', value: 100000 },
    update: {},
  });
  console.log('  ✓ lab_no, bill_no counters initialized\n');

  // ── Step 6: Analyzers (for API Integration) ──
  console.log('━━━ Analyzers ─────');

  const hematologyDept = depts.find(d => d.code === 'HEMATO');
  const biochemDept = depts.find(d => d.code === 'BIOCH');

  await prisma.analyzer.upsert({
    where: { code: 'HEMA-01' },
    create: {
      code: 'HEMA-01',
      name: 'Sysmex XN-1000',
      model: 'XN-1000',
      manufacturer: 'Sysmex Corporation',
      interfaceType: 'LIS',
      departmentId: hematologyDept?.id || null,
      isActive: true,
    },
    update: {},
  });
  await prisma.analyzer.upsert({
    where: { code: 'CHEM-01' },
    create: {
      code: 'CHEM-01',
      name: 'Roche Cobas c501',
      model: 'c501',
      manufacturer: 'Roche Diagnostics',
      interfaceType: 'LIS',
      departmentId: biochemDept?.id || null,
      isActive: true,
    },
    update: {},
  });
  console.log('  ✓ Analyzers: HEMA-01 (Sysmex XN-1000), CHEM-01 (Roche Cobas c501)\n');

  // ── Step 7: Workflow Stage Permissions ──
  console.log('━━━ Lab Workflow ─────');

  const entryRole = await prisma.role.findUnique({ where: { name: 'Lab Technician' } });
  const verifyRole = await prisma.role.findUnique({ where: { name: 'Lab Technician' } });
  const authorizeRole = await prisma.role.findUnique({ where: { name: 'Doctor' } });
  const dispatchRole = await prisma.role.findUnique({ where: { name: 'Receptionist' } });

  const workflowStages = [
    { stage: 'entry', roleId: entryRole!.id, isRequired: true, sortOrder: 1 },
    { stage: 'verification', roleId: verifyRole!.id, isRequired: true, sortOrder: 2 },
    { stage: 'authorization', roleId: authorizeRole!.id, isRequired: true, sortOrder: 3 },
    { stage: 'dispatch', roleId: dispatchRole!.id, isRequired: true, sortOrder: 4 },
  ];

  for (const ws of workflowStages) {
    await prisma.workflowStagePermission.upsert({
      where: {
        stage_roleId: { stage: ws.stage, roleId: ws.roleId },
      },
      create: ws,
      update: { isRequired: ws.isRequired },
    });
  }
  console.log('  ✓ 4 workflow stages configured: Entry → Verification → Authorization → Dispatch\n');

  console.log('✅ Seed completed successfully!');
  console.log(`   Admin login: ${adminUser.username} / Admin@123`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
