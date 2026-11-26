import api from './api';

/**
 * Download a file through the authenticated axios instance.
 *
 * Use this instead of `window.open(url)`: a new tab does not go through the
 * API base URL, the CSRF header or the token-refresh queue, and a relative
 * URL hits the SPA instead of the backend.
 */
export async function downloadFile(
  path: string,
  filename: string,
  params?: Record<string, string | undefined>,
  accept = 'text/csv',
): Promise<void> {
  const cleanParams = Object.fromEntries(
    Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== ''),
  );
  const response = await api.get(path, {
    params: cleanParams,
    responseType: 'blob',
    headers: { Accept: accept },
  });
  const blobUrl = window.URL.createObjectURL(response.data as Blob);
  try {
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    window.URL.revokeObjectURL(blobUrl);
  }
}
