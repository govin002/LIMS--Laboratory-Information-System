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

// ─── Department Signatures ───────────────────────────────────
export const signatureApi = {
  list: ()            => api.get<any[]>('/signatures'),
  listGrouped: ()     => api.get<any[]>('/signatures?grouped=true'),
  listByDept: (id: string) => api.get<any[]>(`/signatures?departmentId=${id}`),
  create: (d: any)    => api.post<any>('/signatures', d),
  update: (id: string, d: any) => api.patch<any>(`/signatures/${id}`, d),
  remove: (id: string) => api.delete(`/signatures/${id}`),
};

// ─── Templates ──────────────────────────────────────────────
export const templateApi = {
  list: ()            => api.get<any[]>('/templates'),
  getByType: (type: string) => api.get<any[]>(`/templates?type=${type}`),
  getByTypeCategory: (type: string, category: string) =>
    api.get<any>(`/templates/${type}/${category}`),
  getDefault: (type: string) => api.get<any>(`/templates/default/${type}`),
  getById: (id: string) => api.get<any>(`/templates/${id}`),
  upsert: (d: any)    => api.post<any>('/templates', d),
  remove: (id: string) => api.delete(`/templates/${id}`),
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


