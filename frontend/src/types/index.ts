// ─── API Types matching backend DTOs ─────────────────────────

export interface User {
  id: string;
  name: string;
  email: string;
  roles: string[];
  permissions: string[];
}

export interface MeResponse {
  user: User;
}

export interface Patient {
  id: string;
  patientId: string;
  title: string | null;
  firstName: string;
  middleName: string | null;
  lastName: string;
  age: number;
  ageUnit: string;
  sex: string;
  dob: string | null;
  bloodGroup: string | null;
  mobile: string;
  email: string | null;
  address: string | null;
  agent: string;
  source: string;
  refDoctorId: string | null;
  clientId: string | null;
  client?: { id: string; name: string; code: string } | null;
  photo: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePatientPayload {
  firstName: string;
  lastName: string;
  age: number;
  sex: string;
  mobile: string;
  title?: string;
  middleName?: string;
  ageUnit?: string;
  dob?: string;
  bloodGroup?: string;
  email?: string;
  address?: string;
  agent?: string;
  source?: string;
  refDoctorId?: string;
  clientId?: string;
  photo?: string;
}

export interface LaboratoryTest {
  id: string;
  code: string;
  name: string;
  departmentId: string | null;
  department: string;
  methodId: string | null;
  sourceId: string | null;
  prefix: string | null;
  sufix: string | null;
  category: string | null;
  price: number;
  sortOrder: number;
  isActive: boolean;
  parameters: TestParameter[];
}

export interface TestParameter {
  id: string;
  testId: string;
  name: string;
  unitId: string | null;
  unit: string | null;
  defaultValue: string | null;
  inputType: string;
  options: string | null;
  gender: string;
  /** Inclusive lower age bound in months for this row's reference range (null = unbounded) */
  ageMinMonths?: number | null;
  /** Inclusive upper age bound in months (null = unbounded) */
  ageMaxMonths?: number | null;
  referenceRange: string | null;
  sortOrder: number;
  isHeading: boolean;
  decimalPlaces: number | null;
  growthOptions: string | null;
  antibioticIds: string | null;
  trackGrowth: boolean;
  organismIds: string | null;
}

export interface Department {
  id: string;
  code: string | null;
  name: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface TestPackage {
  id: string;
  code: string;
  name: string;
  description: string | null;
  price: number;
  isActive: boolean;
  tests: { test: LaboratoryTest }[];
}

export interface BillItem {
  id: string;
  billId: string;
  testId: string;
  price: number;
  discount: number;
  netAmount: number;
  status: string;
  collectedAt: string | null;
  collectedBy: string | null;
  test: LaboratoryTest & { department?: string };
  specimen?: Specimen | null;
}

export interface Payment {
  id: string;
  billId: string;
  amount: number;
  paymentMode: string;
  transactionId: string | null;
  collectedBy: string;
  createdAt: string;
}

export interface Bill {
  id: string;
  billNo: string;
  labNo: string | null;
  patientId: string;
  clientId: string | null;
  client?: { id: string; name: string; code: string } | null;
  subTotal: number;
  discount: number;
  totalAmount: number;
  status: string;
  billedAt: string;
  printCount?: number;
  patient: Patient & { refDoctor?: string | null };
  items: BillItem[];
  payments: Payment[];
}

export interface CreateBillPayload {
  patientId: string;
  clientId?: string;
  items: { testId: string; price: number; discount?: number; netAmount: number }[];
  payments?: { amount: number; paymentMode?: string; transactionId?: string }[];
  subTotal?: number;
  discount?: number;
  totalAmount?: number;
  status?: string;
}

export interface Specimen {
  id: string;
  billItemId: string;
  barcode: string;
  specimenType: string;
  status: string;
  collectedAt: string;
  collectedBy: string;
  receivedAt: string | null;
  testResults?: TestResult[];
}

export interface TestResult {
  id: string;
  specimenId: string;
  status: string;
  remarks: string | null;
  performedBy: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  authorizedBy: string | null;
  authorizedAt: string | null;
  dispatchedBy: string | null;
  dispatchedAt: string | null;
  isRetest: boolean;
  parentResultId: string | null;
  parameterResults: ParameterResult[];
  cultureFindings?: CultureFinding[];
}

export interface ParameterResult {
  id: string;
  testResultId: string;
  parameterId: string;
  value: string | null;
  isAbnormal: boolean;
  remarks: string | null;
  parameter?: TestParameter;
}

export interface CultureFinding {
  id: string;
  testResultId: string;
  organismId: string;
  growth: string | null;
  colonyCount: string | null;
  remarks: string | null;
  organism?: { id: string; name: string; code: string };
  astResults?: AstResult[];
}

export interface AstResult {
  id: string;
  cultureFindingId: string;
  antibioticId: string;
  susceptibility: string;
  micValue: string | null;
  antibiotic?: { id: string; name: string; code: string };
}

export interface DashboardStats {
  totalPatients: number;
  totalVisits: number;
  samplesToday: number;
  revenueToday: number;
  pendingReports: number;
}

export interface CancelledItem {
  id: string;
  billId: string;
  billNo: string;
  labNo: string | null;
  billedAt: string;
  billStatus: string;
  test: { id: string; code: string; name: string };
  price: number;
  discount: number;
  netAmount: number;
  patient: { id: string; patientId: string; firstName: string; lastName: string };
  patientName: string;
  reason: string | null;
  cancelledBy: string;
  cancelledAt: string | null;
  refunds: { id: string; amount: number; collectedBy: string; createdAt: string }[];
  totalRefund: number;
}

export interface SiteSettings {
  [key: string]: string;
}
