import api from './api';
import type {
  Department, Doctor, LaboratoryTest, TestParameter, TestPackage,
  User, SiteSettings,
} from '../types';

// ─── Departments ────────────────────────────────────────────
export const deptApi = {
  list: ()            => api.get<Department[]>('/departments'),
  create: (d: Partial<Department>) => api.post<Department>('/departments', d),
  update: (id: string, d: Partial<Department>) => api.patch<Department>(`/departments/${id}`, d),
  remove: (id: string) => api.delete(`/departments/${id}`),
};

// ─── Tests + Parameters ────────────────────────────────────
export const testApi = {
  list: ()            => api.get<LaboratoryTest[]>('/tests'),
  active: ()          => api.get<LaboratoryTest[]>('/tests/active'),
  create: (d: any)    => api.post<LaboratoryTest>('/tests', d),
  update: (id: string, d: any) => api.patch<LaboratoryTest>(`/tests/${id}`, d),
  remove: (id: string) => api.delete(`/tests/${id}`),
};

export const paramApi = {
  list: (testId: string)        => api.get<TestParameter[]>(`/tests/${testId}/parameters`),
  create: (testId: string, d: any) => api.post<TestParameter>(`/tests/${testId}/parameters`, d),
  update: (paramId: string, d: any) => api.patch<TestParameter>(`/tests/parameters/${paramId}`, d),
  remove: (paramId: string)     => api.delete(`/tests/parameters/${paramId}`),
};

// ─── Test Packages ──────────────────────────────────────────
export const packageApi = {
  list: ()            => api.get<TestPackage[]>('/test-packages'),
  create: (d: any)    => api.post<TestPackage>('/test-packages', d),
  update: (id: string, d: any) => api.patch<TestPackage>(`/test-packages/${id}`, d),
  remove: (id: string) => api.delete(`/test-packages/${id}`),
};

// ─── Doctors ────────────────────────────────────────────────
export const doctorApi = {
  list: ()            => api.get<Doctor[]>('/doctors'),
  getById: (id: string) => api.get<Doctor>(`/doctors/${id}`),
  create: (d: Partial<Doctor>) => api.post<Doctor>('/doctors', d),
  update: (id: string, d: Partial<Doctor>) => api.patch<Doctor>(`/doctors/${id}`, d),
  remove: (id: string) => api.delete(`/doctors/${id}`),
};

// ─── Reference Metadata ─────────────────────────────────────
export const unitApi = {
  list: ()   => api.get<any[]>('/test-units'),
  create: (d: any) => api.post<any>('/test-units', d),
  update: (id: string, d: any) => api.patch<any>(`/test-units/${id}`, d),
  remove: (id: string) => api.delete(`/test-units/${id}`),
};

export const methodApi = {
  list: ()   => api.get<any[]>('/test-methods'),
  create: (d: any) => api.post<any>('/test-methods', d),
  update: (id: string, d: any) => api.patch<any>(`/test-methods/${id}`, d),
  remove: (id: string) => api.delete(`/test-methods/${id}`),
};

export const sourceApi = {
  list: ()   => api.get<any[]>('/test-sources'),
  create: (d: any) => api.post<any>('/test-sources', d),
  update: (id: string, d: any) => api.patch<any>(`/test-sources/${id}`, d),
  remove: (id: string) => api.delete(`/test-sources/${id}`),
};

export const organismApi = {
  list: ()   => api.get<any[]>('/test-organisms'),
  create: (d: any) => api.post<any>('/test-organisms', d),
  update: (id: string, d: any) => api.patch<any>(`/test-organisms/${id}`, d),
  remove: (id: string) => api.delete(`/test-organisms/${id}`),
};

export const antibioticApi = {
  list: ()   => api.get<any[]>('/test-antibiotics'),
  create: (d: any) => api.post<any>('/test-antibiotics', d),
  update: (id: string, d: any) => api.patch<any>(`/test-antibiotics/${id}`, d),
  remove: (id: string) => api.delete(`/test-antibiotics/${id}`),
};

// ─── Users ──────────────────────────────────────────────────
export const userApi = {
  list: ()   => api.get<any[]>('/users'),
  create: (d: any) => api.post<any>('/users', d),
  update: (id: string, d: any) => api.patch<any>(`/users/${id}`, d),
  remove: (id: string) => api.delete(`/users/${id}`),
};

// ─── Roles & Permissions ────────────────────────────────────
export const rbacApi = {
  getPermissions: ()  => api.get<Record<string, any[]>>('/rbac/permissions'),
  getRoles: ()        => api.get<any[]>('/rbac/roles'),
  getRole: (id: string) => api.get<any>(`/rbac/roles/${id}`),
  createRole: (d: any) => api.post<any>('/rbac/roles', d),
  updateRole: (id: string, d: any) => api.put<any>(`/rbac/roles/${id}`, d),
  deleteRole: (id: string) => api.delete(`/rbac/roles/${id}`),
  setPermissions: (roleId: string, permissionIds: string[]) =>
    api.put(`/rbac/roles/${roleId}/permissions`, { permissionIds }),
  assignUserRoles: (userId: string, roleIds: string[]) =>
    api.put(`/rbac/users/${userId}/roles`, { roleIds }),
};

// ─── Audit Logs ─────────────────────────────────────────────
export const auditApi = {
  list: () => api.get<any[]>('/audit-logs'),
};

// ─── Site Settings ─────────────────────────────────────────
export const siteApi = {
  get: ()             => api.get<SiteSettings>('/site-settings'),
  update: (key: string, value: string) =>
    api.patch('/site-settings', { key, value }),
  // ── Branding Images (structured table) ──────────────────
  getBrandingImages: (type?: string) =>
    api.get<any[]>('/site-settings/branding-images', { params: type ? { type } : {} }),
  uploadBrandingImage: (file: File, type: 'logo' | 'letterhead' | 'footer' | 'watermark', title?: string) => {
    const fd = new FormData();
    fd.append('image', file);
    fd.append('type', type);
    if (title) fd.append('title', title);
    return api.post('/site-settings/branding-images', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  deleteBrandingImage: (id: string) => api.delete(`/site-settings/branding-images/${id}`),
  // ── Legacy per-type uploads (deprecated — kept for backward compat) ──
  uploadLogo: (file: File) => {
    const fd = new FormData();
    fd.append('logo', file);
    return api.post('/site-settings/logo', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  uploadLetterhead: (file: File) => {
    const fd = new FormData();
    fd.append('letterhead', file);
    return api.post('/site-settings/letterhead', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  uploadFooter: (file: File) => {
    const fd = new FormData();
    fd.append('footer', file);
    return api.post('/site-settings/footer', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  uploadWatermark: (file: File) => {
    const fd = new FormData();
    fd.append('watermark', file);
    return api.post('/site-settings/watermark', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  uploadLoginImages: (files: File[]) => {
    const fd = new FormData();
    files.forEach((f) => fd.append('images', f));
    return api.post('/site-settings/login-images', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  getLoginImages: ()   => api.get<any[]>('/site-settings/login-images'),
  deleteLoginImage: (id: string) => api.delete(`/site-settings/login-images/${id}`),
};

// ─── Test Comments ──────────────────────────────────────────
export const commentApi = {
  list: ()   => api.get<any[]>('/test-comments'),
  create: (d: any) => api.post<any>('/test-comments', d),
  update: (id: string, d: any) => api.patch<any>(`/test-comments/${id}`, d),
  remove: (id: string) => api.delete(`/test-comments/${id}`),
};

// ─── Workflow Config ────────────────────────────────────────
export const workflowConfigApi = {
  list: ()     => api.get<any[]>('/workflow-config'),
  getStages: () => api.get<any>('/workflow-config/stages'),
  create: (d: any) => api.post<any>('/workflow-config', d),
  update: (id: string, d: any) => api.patch<any>(`/workflow-config/${id}`, d),
  remove: (id: string) => api.delete(`/workflow-config/${id}`),
};

// ─── Clients ─────────────────────────────────────────────────
export const clientApi = {
  list: ()   => api.get<any[]>('/clients'),
  create: (d: any) => api.post<any>('/clients', d),
  update: (id: string, d: any) => api.patch<any>(`/clients/${id}`, d),
  remove: (id: string) => api.delete(`/clients/${id}`),
};

// ─── Outsource ───────────────────────────────────────────────
export const outsourceApi = {
  // Labs
  listLabs: ()   => api.get<any[]>('/outsource/labs'),
  createLab: (d: any) => api.post<any>('/outsource/labs', d),
  updateLab: (id: string, d: any) => api.patch<any>(`/outsource/labs/${id}`, d),
  removeLab: (id: string) => api.delete(`/outsource/labs/${id}`),
  // Samples
  listSamples: (status?: string) => api.get<any[]>('/outsource/samples', { params: status ? { status } : {} }),
  getSample: (id: string) => api.get<any>(`/outsource/samples/${id}`),
  createSample: (d: any) => api.post<any>('/outsource/samples', d),
  updateSample: (id: string, d: any) => api.patch<any>(`/outsource/samples/${id}`, d),
  removeSample: (id: string) => api.delete(`/outsource/samples/${id}`),
};

// ─── Monitoring ──────────────────────────────────────────────
export const monitoringApi = {
  getTestCounts: (params?: { startDate?: string; endDate?: string; groupBy?: string }) =>
    api.get<any>('/monitoring/test-counts', { params }),
  getTatReport: (params?: { startDate?: string; endDate?: string; departmentId?: string }) =>
    api.get<any>('/monitoring/tat-report', { params }),
  getPatientDelta: (params?: { startDate?: string; endDate?: string }) =>
    api.get<any>('/monitoring/patient-delta', { params }),
  getCultureReport: (params?: { startDate?: string; endDate?: string }) =>
    api.get<any>('/monitoring/culture-report', { params }),
  getPatientTestDetails: (params?: { patientId?: string; startDate?: string; endDate?: string }) =>
    api.get<any>('/monitoring/patient-test-details', { params }),
  getDeptCollection: (params?: { startDate?: string; endDate?: string }) =>
    api.get<any>('/monitoring/dept-collection', { params }),
  getAnalyzerPerformance: (params?: { startDate?: string; endDate?: string }) =>
    api.get<any>('/monitoring/analyzer-performance', { params }),
  getDiagnosisAnalysis: (params?: { startDate?: string; endDate?: string }) =>
    api.get<any>('/monitoring/diagnosis-analysis', { params }),
};

// ─── Analyte Codes (standalone management) ─────────────────
export const analyteCodeApi = {
  list: ()   => api.get<any[]>('/analyte-codes'),
  create: (d: any) => api.post<any>('/analyte-codes', d),
  update: (id: string, d: any) => api.patch<any>(`/analyte-codes/${id}`, d),
  remove: (id: string) => api.delete(`/analyte-codes/${id}`),
};

// ─── Counters (Bill No / Lab No management) ────────────────
export const counterApi = {
  get: () => api.get<{ bill_no: number; lab_no: number }>('/bills/counters'),
  set: (body: { bill_no?: number; lab_no?: number }) =>
    api.post<{ success: boolean; message: string; counters: Record<string, number> }>('/bills/counters', body),
};

// ─── Email (SMTP test & sending) ─────────────────────────────
export const emailApi = {
  sendTest: (to: string) => api.post<any>('/email/test', { to }),
  sendReport: (billItemIds: string | string[], to: string, withHeader?: boolean) => {
    // Support both single string (legacy) and array of IDs
    const payload = Array.isArray(billItemIds)
      ? { billItemIds, to, withHeader }
      : { billItemIds: [billItemIds], to, withHeader };
    return api.post<any>('/email/send-report', payload);
  },
  invalidateCache: () => api.post<any>('/email/invalidate-cache'),
};

// ─── Monitoring Dashboard (daily aggregated view) ────────────
export const monitoringDashboardApi = {
  list: (params?: { startDate?: string; endDate?: string; departmentId?: string }) =>
    api.get<any[]>('/monitoring-dashboard', { params }),
  getSummary: (params?: { startDate?: string; endDate?: string }) =>
    api.get<any>('/monitoring-dashboard/summary', { params }),
  getByDepartment: (params?: { startDate?: string; endDate?: string }) =>
    api.get<any[]>('/monitoring-dashboard/by-department', { params }),
  getTestDetails: (params?: { startDate?: string; endDate?: string; departmentId?: string }) =>
    api.get<any[]>('/monitoring-dashboard/test-details', { params }),
  exportCsv: (params?: { startDate?: string; endDate?: string; departmentId?: string }) =>
    api.get<any>('/monitoring-dashboard/csv', { params, responseType: 'blob' }),
};
