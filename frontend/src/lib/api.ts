import axios from 'axios';
import { emitApiError, getErrorMessage } from './api-error-events';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3000',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true, // Send httpOnly cookies (access_token, refresh_token)
});

// ── CSRF Protection ─────────────────────────────────────────
// Read the csrf_token cookie (non-httpOnly, set by server on login/refresh)
// and attach it as X-CSRF-Token header on mutating requests.

function getCsrfToken(): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)csrf_token=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

api.interceptors.request.use((config) => {
  const mutatingMethods = ['post', 'put', 'patch', 'delete'];
  if (mutatingMethods.includes(config.method ?? '')) {
    const token = getCsrfToken();
    if (token) {
      config.headers['X-CSRF-Token'] = token;
    }
  }
  return config;
});

// ── Refresh token flow ──────────────────────────────────────
// Tracks whether a token refresh is in progress so concurrent 401s
// are queued and retried after a single refresh call.

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
}> = [];

function processQueue(error: unknown) {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error);
    } else {
      resolve(null);
    }
  });
  failedQueue = [];
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const originalRequest = error.config;

    // Don't intercept auth flow requests themselves
    if (
      !originalRequest ||
      originalRequest.url?.includes('/auth/login') ||
      originalRequest.url?.includes('/auth/refresh') ||
      originalRequest.url?.includes('/auth/logout')
    ) {
      return Promise.reject(error);
    }

    // Attempt refresh on 401 responses OR 403 CSRF token errors
    const isCsrfError = error.response?.status === 403 &&
      error.response?.data?.message === 'Missing CSRF token';
    if (error.response?.status !== 401 && !isCsrfError) {
      // Non-auth error — emit global notification
      emitApiError({
        message: getErrorMessage(error),
        status: error.response?.status,
        method: originalRequest.method,
        url: originalRequest.url,
      });
      return Promise.reject(error);
    }

    // Prevent infinite retry loops
    if ((originalRequest as any)._retry) {
      return Promise.reject(error);
    }

    // If a refresh is already in progress, queue this request
    if (isRefreshing) {
      return new Promise<unknown>((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then(() => {
        return api(originalRequest);
      });
    }

    (originalRequest as any)._retry = true;
    isRefreshing = true;

    try {
      await api.post('/auth/refresh');
      // Refresh succeeded — retry all queued requests
      processQueue(null as unknown);
      return api(originalRequest);
    } catch (refreshError) {
      // Refresh failed — reject all queued requests and redirect to login
      processQueue(refreshError);
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);

export default api;

// ─── Auth API ────────────────────────────────────────────────

export async function loginApi(username: string, password: string) {
  const { data } = await api.post('/auth/login', { username, password });
  return data; // { user: { id, name, email, roles, permissions } }
}

export async function refreshApi() {
  const { data } = await api.post('/auth/refresh');
  return data; // { user: { id, name, email, roles, permissions } }
}

export async function logoutApi() {
  const { data } = await api.post('/auth/logout');
  return data;
}

export async function getMeApi() {
  const { data } = await api.get('/auth/me');
  return data; // { user: { id, name, email, roles, permissions } }
}

export async function changePasswordApi(currentPassword: string, newPassword: string) {
  const { data } = await api.post('/auth/change-password', { currentPassword, newPassword });
  return data; // { message: 'Password changed successfully' }
}

// ─── Patients API ────────────────────────────────────────────

export async function getPatients(page = 1, limit = 100, startDate?: string, endDate?: string, clientId?: string) {
  const params: any = { page, limit };
  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;
  if (clientId) params.clientId = clientId;
  const { data } = await api.get('/patients', { params });
  return data;
}

export async function searchPatients(query: string, searchBy?: string, startDate?: string, endDate?: string, clientId?: string) {
  const params: any = { q: query };
  if (searchBy) params.searchBy = searchBy;
  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;
  if (clientId) params.clientId = clientId;
  const { data } = await api.get('/patients/search', { params });
  return data;
}

export async function getPatient(id: string) {
  const { data } = await api.get(`/patients/${id}`);
  return data;
}

export async function createPatient(payload: any) {
  const { data } = await api.post('/patients', payload);
  return data;
}

export async function updatePatient(id: string, payload: any) {
  const { data } = await api.patch(`/patients/${id}`, payload);
  return data;
}

// ─── Tests API ───────────────────────────────────────────────

export async function getActiveTests() {
  const { data } = await api.get('/tests/active');
  return data;
}

export async function getAllTests() {
  const { data } = await api.get('/tests');
  return data;
}

export async function getTestParameters(testId: string) {
  const { data } = await api.get(`/tests/${testId}/parameters`);
  return data;
}

// ─── Departments API ─────────────────────────────────────────

export async function getDepartments() {
  const { data } = await api.get('/departments');
  return data;
}

// ─── Test Packages API ───────────────────────────────────────

export async function getTestPackages() {
  const { data } = await api.get('/test-packages');
  return data;
}

// ─── Bills API ───────────────────────────────────────────────

export async function getBills(page = 1, limit = 50, light = true, patientId?: string, startDate?: string, endDate?: string, clientId?: string) {
  const params: any = { page, limit, light };
  if (patientId) params.patientId = patientId;
  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;
  if (clientId) params.clientId = clientId;
  const res = await api.get('/bills', { params });
  warnIfTruncated(res.headers?.['x-total-count'], res.data, page, limit);
  return res.data;
}

// Worklists (Sample Collection, Result Entry) fetch the first 200 bills only.
// The server reports the real total in X-Total-Count; tell the user when rows
// were cut off instead of letting pending samples silently disappear.
let lastTruncationWarning = { key: '', at: 0 };
function warnIfTruncated(totalHeader: unknown, data: unknown, page: number, limit: number) {
  const total = Number(totalHeader);
  if (!Array.isArray(data) || !Number.isFinite(total)) return;
  const shownUpTo = (page - 1) * limit + data.length;
  if (total <= shownUpTo) return;
  const key = `${page}:${limit}:${total}`;
  const now = Date.now();
  if (key === lastTruncationWarning.key && now - lastTruncationWarning.at < 60_000) return;
  lastTruncationWarning = { key, at: now };
  emitApiError({
    message: `Showing ${shownUpTo} of ${total} bills — narrow the date range to see the rest.`,
  });
}

export async function getBill(id: string) {
  const { data } = await api.get(`/bills/${id}`);
  return data;
}

export async function createBill(payload: any) {
  const { data } = await api.post('/bills', payload);
  return data;
}

export async function updateBillStatus(id: string, status: string) {
  const { data } = await api.patch(`/bills/${id}/status`, { status });
  return data;
}

/**
 * Register a bill print on the server. Increments the copy counter and returns
 * the new copy number (e.g. { copyNo: 2 }) to display on the printed bill.
 */
export async function registerBillPrint(id: string) {
  const { data } = await api.post(`/bills/${id}/print`);
  return data;
}

export async function collectSample(itemId: string, labNo?: string, collectedBy?: string) {
  const { data } = await api.post(`/bills/collect/${itemId}`, { labNo, collectedBy });
  return data;
}

export async function undoCollection(itemId: string) {
  const { data } = await api.post(`/bills/undo-collect/${itemId}`);
  return data;
}

export async function cancelBillItem(itemId: string, reason: string, cancelledBy: string, refundAmount?: number) {
  const { data } = await api.post(`/bills/cancel-item/${itemId}`, { reason, cancelledBy, refundAmount });
  return data;
}

export async function getCancelledItems(startDate?: string, endDate?: string) {
  const params: any = {};
  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;
  const { data } = await api.get('/bills/cancelled', { params });
  return data;
}

// ─── Results API ─────────────────────────────────────────────

export async function upsertResult(itemId: string, payload: any) {
  const { data } = await api.post(`/results/${itemId}`, payload);
  return data;
}

export async function getResultsByBill(billId: string) {
  const { data } = await api.get(`/results/bill/${billId}`);
  return data;
}

export async function getResultsByPatient(patientId: string) {
  const { data } = await api.get(`/results/patient/${patientId}`);
  return data;
}

export async function reopenResult(itemId: string) {
  const { data } = await api.post(`/results/${itemId}/reopen`);
  return data;
}

export async function retestResult(itemId: string, payload: any) {
  const { data } = await api.post(`/results/${itemId}/retest`, payload);
  return data;
}

export async function getResultHistory(billItemId: string) {
  const { data } = await api.get(`/results/history/${billItemId}`);
  return data;
}

// ─── Dashboard API ───────────────────────────────────────────

export async function getDashboardStats(startDate?: string, endDate?: string) {
  const params: any = {};
  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;
  try {
    const { data } = await api.get('/dashboard/stats', { params });
    return data;
  } catch (err) {
    throw err;
  }
}

// ─── PDF Export API ──────────────────────────────────────────

export async function downloadPdfReport(reportData: any) {
  const { data } = await api.post('/pdf-export/report', reportData, {
    responseType: 'blob',
  });
  return data; // Blob
}

/**
 * Validate print rules + register dispatch-on-print for a report before the
 * browser print dialog opens. Mirrors the server-side enforcement used by
 * Save As PDF (/pdf-export/report) without generating a PDF. Throws (HTTP
 * error) when any bill item is below the configured minimum print status.
 */
export async function registerReportPrint(billItemIds: string[]) {
  const { data } = await api.post('/pdf-export/print', { billItemIds });
  return data;
}

// ─── Site Settings API ───────────────────────────────────────

export async function getSiteSettings() {
  const { data } = await api.get('/site-settings');
  return data;
}

export async function getLoginImages() {
  const { data } = await api.get('/site-settings/login-images');
  return data;
}
