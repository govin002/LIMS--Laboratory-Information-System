import { describe, it, expect, vi, beforeEach } from 'vitest';
import api from './api';

// Mock the api module (axios instance with interceptors)
vi.mock('./api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
}));

const mockedApi = vi.mocked(api);

beforeEach(() => {
  vi.clearAllMocks();
});

// ─── Imports after mocks ──────────────────────────────
import {
  deptApi,
  testApi,
  paramApi,
  packageApi,
  doctorApi,
  unitApi,
  methodApi,
  sourceApi,
  organismApi,
  antibioticApi,
  userApi,
  rbacApi,
  templateApi,
  auditApi,
  siteApi,
} from './api-settings';

describe('deptApi', () => {
  it('list calls GET /departments', async () => {
    mockedApi.get.mockResolvedValue({ data: [{ id: '1', name: 'Hematology' }] });
    const res = await deptApi.list();
    expect(mockedApi.get).toHaveBeenCalledWith('/departments');
    expect(res.data).toEqual([{ id: '1', name: 'Hematology' }]);
  });

  it('create calls POST /departments with payload', async () => {
    const payload = { name: 'Biochemistry', code: 'BIO' };
    mockedApi.post.mockResolvedValue({ data: { id: '2', ...payload } });
    const res = await deptApi.create(payload);
    expect(mockedApi.post).toHaveBeenCalledWith('/departments', payload);
    expect(res.data.name).toBe('Biochemistry');
  });

  it('update calls PATCH /departments/:id', async () => {
    const payload = { name: 'Updated' };
    mockedApi.patch.mockResolvedValue({ data: { id: '1', ...payload } });
    await deptApi.update('1', payload);
    expect(mockedApi.patch).toHaveBeenCalledWith('/departments/1', payload);
  });

  it('remove calls DELETE /departments/:id', async () => {
    mockedApi.delete.mockResolvedValue({});
    await deptApi.remove('1');
    expect(mockedApi.delete).toHaveBeenCalledWith('/departments/1');
  });
});

describe('testApi', () => {
  it('list calls GET /tests', async () => {
    mockedApi.get.mockResolvedValue({ data: [] });
    await testApi.list();
    expect(mockedApi.get).toHaveBeenCalledWith('/tests');
  });

  it('active calls GET /tests/active', async () => {
    mockedApi.get.mockResolvedValue({ data: [] });
    await testApi.active();
    expect(mockedApi.get).toHaveBeenCalledWith('/tests/active');
  });

  it('create calls POST /tests', async () => {
    const payload = { code: 'CBC', name: 'CBC' };
    mockedApi.post.mockResolvedValue({ data: payload });
    await testApi.create(payload);
    expect(mockedApi.post).toHaveBeenCalledWith('/tests', payload);
  });

  it('update calls PATCH /tests/:id', async () => {
    mockedApi.patch.mockResolvedValue({ data: {} });
    await testApi.update('1', { name: 'New' });
    expect(mockedApi.patch).toHaveBeenCalledWith('/tests/1', { name: 'New' });
  });

  it('remove calls DELETE /tests/:id', async () => {
    mockedApi.delete.mockResolvedValue({});
    await testApi.remove('1');
    expect(mockedApi.delete).toHaveBeenCalledWith('/tests/1');
  });
});

describe('paramApi', () => {
  it('list calls GET /tests/:id/parameters', async () => {
    mockedApi.get.mockResolvedValue({ data: [] });
    await paramApi.list('test-1');
    expect(mockedApi.get).toHaveBeenCalledWith('/tests/test-1/parameters');
  });

  it('create calls POST /tests/:testId/parameters', async () => {
    mockedApi.post.mockResolvedValue({ data: {} });
    await paramApi.create('test-1', { name: 'WBC' });
    expect(mockedApi.post).toHaveBeenCalledWith('/tests/test-1/parameters', { name: 'WBC' });
  });

  it('update calls PATCH /tests/parameters/:paramId', async () => {
    mockedApi.patch.mockResolvedValue({ data: {} });
    await paramApi.update('param-1', { name: 'RBC' });
    expect(mockedApi.patch).toHaveBeenCalledWith('/tests/parameters/param-1', { name: 'RBC' });
  });

  it('remove calls DELETE /tests/parameters/:paramId', async () => {
    mockedApi.delete.mockResolvedValue({});
    await paramApi.remove('param-1');
    expect(mockedApi.delete).toHaveBeenCalledWith('/tests/parameters/param-1');
  });
});

describe('packageApi', () => {
  it('list calls GET /test-packages', async () => {
    mockedApi.get.mockResolvedValue({ data: [] });
    await packageApi.list();
    expect(mockedApi.get).toHaveBeenCalledWith('/test-packages');
  });

  it('create calls POST /test-packages', async () => {
    mockedApi.post.mockResolvedValue({ data: {} });
    await packageApi.create({ code: 'PKG1', name: 'Health Checkup' });
    expect(mockedApi.post).toHaveBeenCalledWith('/test-packages', { code: 'PKG1', name: 'Health Checkup' });
  });

  it('update calls PATCH /test-packages/:id', async () => {
    mockedApi.patch.mockResolvedValue({ data: {} });
    await packageApi.update('pkg-1', { name: 'Updated' });
    expect(mockedApi.patch).toHaveBeenCalledWith('/test-packages/pkg-1', { name: 'Updated' });
  });
});

describe('doctorApi', () => {
  it('list calls GET /doctors', async () => {
    mockedApi.get.mockResolvedValue({ data: [] });
    await doctorApi.list();
    expect(mockedApi.get).toHaveBeenCalledWith('/doctors');
  });

  it('create calls POST /doctors', async () => {
    mockedApi.post.mockResolvedValue({ data: {} });
    await doctorApi.create({ name: 'Dr. Test' });
    expect(mockedApi.post).toHaveBeenCalledWith('/doctors', { name: 'Dr. Test' });
  });
});

describe('metadata APIs (unit, method, source, organism, antibiotic)', () => {
  const testCases = [
    { name: 'unitApi', api: unitApi, basePath: '/test-units' },
    { name: 'methodApi', api: methodApi, basePath: '/test-methods' },
    { name: 'sourceApi', api: sourceApi, basePath: '/test-sources' },
    { name: 'organismApi', api: organismApi, basePath: '/test-organisms' },
    { name: 'antibioticApi', api: antibioticApi, basePath: '/test-antibiotics' },
  ];

  testCases.forEach(({ name, api, basePath }) => {
    describe(name, () => {
      it('list calls GET ' + basePath, async () => {
        mockedApi.get.mockResolvedValue({ data: [] });
        await api.list();
        expect(mockedApi.get).toHaveBeenCalledWith(basePath);
      });

      it('create calls POST ' + basePath, async () => {
        mockedApi.post.mockResolvedValue({ data: {} });
        await api.create({ name: 'Test', code: 'T' });
        expect(mockedApi.post).toHaveBeenCalledWith(basePath, { name: 'Test', code: 'T' });
      });

      it('update calls PATCH ' + basePath + '/:id', async () => {
        mockedApi.patch.mockResolvedValue({ data: {} });
        await api.update('1', { name: 'Updated' });
        expect(mockedApi.patch).toHaveBeenCalledWith(basePath + '/1', { name: 'Updated' });
      });

      it('remove calls DELETE ' + basePath + '/:id', async () => {
        mockedApi.delete.mockResolvedValue({});
        await api.remove('1');
        expect(mockedApi.delete).toHaveBeenCalledWith(basePath + '/1');
      });
    });
  });
});

describe('userApi', () => {
  it('list calls GET /users', async () => {
    mockedApi.get.mockResolvedValue({ data: [] });
    await userApi.list();
    expect(mockedApi.get).toHaveBeenCalledWith('/users');
  });

  it('create calls POST /users', async () => {
    mockedApi.post.mockResolvedValue({ data: {} });
    await userApi.create({ username: 'test', name: 'Test User' });
    expect(mockedApi.post).toHaveBeenCalledWith('/users', { username: 'test', name: 'Test User' });
  });
});

describe('rbacApi', () => {
  it('getPermissions calls GET /rbac/permissions', async () => {
    mockedApi.get.mockResolvedValue({ data: {} });
    await rbacApi.getPermissions();
    expect(mockedApi.get).toHaveBeenCalledWith('/rbac/permissions');
  });

  it('getRoles calls GET /rbac/roles', async () => {
    mockedApi.get.mockResolvedValue({ data: [] });
    await rbacApi.getRoles();
    expect(mockedApi.get).toHaveBeenCalledWith('/rbac/roles');
  });

  it('createRole calls POST /rbac/roles', async () => {
    mockedApi.post.mockResolvedValue({ data: {} });
    await rbacApi.createRole({ name: 'Tech', permissionIds: [] });
    expect(mockedApi.post).toHaveBeenCalledWith('/rbac/roles', { name: 'Tech', permissionIds: [] });
  });

  it('setPermissions calls PUT /rbac/roles/:id/permissions', async () => {
    mockedApi.put.mockResolvedValue({ data: {} });
    await rbacApi.setPermissions('role-1', ['perm-1']);
    expect(mockedApi.put).toHaveBeenCalledWith('/rbac/roles/role-1/permissions', { permissionIds: ['perm-1'] });
  });
});

describe('templateApi', () => {
  it('list calls GET /templates', async () => {
    mockedApi.get.mockResolvedValue({ data: [] });
    await templateApi.list();
    expect(mockedApi.get).toHaveBeenCalledWith('/templates');
  });

  it('getByType calls GET /templates?type=report', async () => {
    mockedApi.get.mockResolvedValue({ data: [] });
    await templateApi.getByType('report');
    expect(mockedApi.get).toHaveBeenCalledWith('/templates?type=report');
  });
});

describe('auditApi', () => {
  it('list calls GET /audit-logs', async () => {
    mockedApi.get.mockResolvedValue({ data: [] });
    await auditApi.list();
    expect(mockedApi.get).toHaveBeenCalledWith('/audit-logs');
  });
});

describe('siteApi', () => {
  it('get calls GET /site-settings', async () => {
    mockedApi.get.mockResolvedValue({ data: {} });
    await siteApi.get();
    expect(mockedApi.get).toHaveBeenCalledWith('/site-settings');
  });

  it('update calls PATCH /site-settings with key and value', async () => {
    mockedApi.patch.mockResolvedValue({ data: {} });
    await siteApi.update('lab_name', 'City Lab');
    expect(mockedApi.patch).toHaveBeenCalledWith('/site-settings', { key: 'lab_name', value: 'City Lab' });
  });

  it('uploadLogo sends FormData to POST /site-settings/logo', async () => {
    mockedApi.post.mockResolvedValue({ data: {} });
    const file = new File([''], 'logo.png', { type: 'image/png' });
    await siteApi.uploadLogo(file);
    expect(mockedApi.post).toHaveBeenCalledWith(
      '/site-settings/logo',
      expect.any(FormData),
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
  });

  it('uploadLetterhead sends FormData to POST /site-settings/letterhead', async () => {
    mockedApi.post.mockResolvedValue({ data: {} });
    const file = new File([''], 'letterhead.png', { type: 'image/png' });
    await siteApi.uploadLetterhead(file);
    expect(mockedApi.post).toHaveBeenCalledWith(
      '/site-settings/letterhead',
      expect.any(FormData),
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
  });

  it('uploadLoginImages sends FormData with multiple files', async () => {
    mockedApi.post.mockResolvedValue({ data: [] });
    const files = [
      new File([''], 'img1.png', { type: 'image/png' }),
      new File([''], 'img2.png', { type: 'image/png' }),
    ];
    await siteApi.uploadLoginImages(files);
    expect(mockedApi.post).toHaveBeenCalledWith(
      '/site-settings/login-images',
      expect.any(FormData),
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
  });

  it('getLoginImages calls GET /site-settings/login-images', async () => {
    mockedApi.get.mockResolvedValue({ data: [] });
    await siteApi.getLoginImages();
    expect(mockedApi.get).toHaveBeenCalledWith('/site-settings/login-images');
  });

  it('deleteLoginImage calls DELETE /site-settings/login-images/:id', async () => {
    mockedApi.delete.mockResolvedValue({});
    await siteApi.deleteLoginImage('img-1');
    expect(mockedApi.delete).toHaveBeenCalledWith('/site-settings/login-images/img-1');
  });
});
