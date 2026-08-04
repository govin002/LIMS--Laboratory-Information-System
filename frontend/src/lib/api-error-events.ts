// ─── API Error Events ─────────────────────────────────────────
// Lightweight pub/sub to decouple axios interceptor errors
// from the Snackbar UI. No React dependencies — works anywhere.

export interface ApiErrorEvent {
  message: string;
  status?: number;
  method?: string;
  url?: string;
  timestamp: number;
}

type Listener = (event: ApiErrorEvent) => void;

const listeners = new Set<Listener>();

export function onApiError(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitApiError(event: Omit<ApiErrorEvent, 'timestamp'>) {
  const fullEvent: ApiErrorEvent = { ...event, timestamp: Date.now() };
  listeners.forEach((fn) => fn(fullEvent));
}

/** Derive a human-readable message from an axios error response. */
export function getErrorMessage(error: any): string {
  if (error.response?.data?.message) return error.response.data.message;
  if (error.response?.data?.error) return error.response.data.error;
  if (error.message === 'Network Error') return 'Network error — check your connection';
  if (error.code === 'ECONNABORTED') return 'Request timed out';
  return error.message || 'An unexpected error occurred';
}
