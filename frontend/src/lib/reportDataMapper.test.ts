import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the site-settings API so load/save run purely against localStorage.
vi.mock('./api-settings', () => ({
  siteApi: {
    get: vi.fn(),
    update: vi.fn(),
  },
}));

import { siteApi } from './api-settings';
import {
  PRINT_SETTINGS_KEY,
  PRINT_SETTINGS_VERSION,
  getDefaultPrintSettings,
  loadPrintSettings,
  loadPrintSettingsFromServer,
  savePrintSettings,
} from './reportDataMapper';

const KEY = PRINT_SETTINGS_KEY;

const mockedSiteApi = vi.mocked(siteApi);

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

// ─── Version migration ────────────────────────────────────────
describe('print-settings cache version migration', () => {
  it('migrates a v1 cache: preserves cosmetic settings but resets compliance rules to defaults', () => {
    // Simulate a pre-server-backed per-browser cache (no _version field).
    localStorage.setItem(
      KEY,
      JSON.stringify({
        themeColor: '#123456',
        reportTitle: 'MY LAB REPORT',
        showQRCode: false,
        minPrintStatus: 'result_entered', // stale per-browser rule
      }),
    );

    const result = loadPrintSettings();

    // Cosmetic settings survive the migration…
    expect(result.themeColor).toBe('#123456');
    expect(result.reportTitle).toBe('MY LAB REPORT');
    expect(result.showQRCode).toBe(false);
    // …but compliance rules reset to defaults so server rules win.
    expect(result.minPrintStatus).toBe(getDefaultPrintSettings().minPrintStatus);
  });

  it('stamps the current version so the migration runs exactly once', () => {
    localStorage.setItem(KEY, JSON.stringify({ themeColor: '#abcdef', minPrintStatus: 'result_entered' }));

    loadPrintSettings(); // first load migrates + stamps
    const first = JSON.parse(localStorage.getItem(KEY)!) as any;
    expect(first._version).toBe(PRINT_SETTINGS_VERSION);

    // Second load: version matches, so the cache is trusted as-is — the
    // migrated cosmetic value survives and rules are NOT reset again.
    const second = loadPrintSettings();
    expect(second.themeColor).toBe('#abcdef');
    expect(second.minPrintStatus).toBe(getDefaultPrintSettings().minPrintStatus);
  });

  it('keeps a current-version cache untouched', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        themeColor: '#112233',
        minPrintStatus: 'authorized',
        _version: PRINT_SETTINGS_VERSION,
      }),
    );

    const result = loadPrintSettings();
    expect(result.minPrintStatus).toBe('authorized');
    expect(result.themeColor).toBe('#112233');
  });

  it('handles corrupt JSON gracefully', () => {
    localStorage.setItem(KEY, '{not valid json');
    const result = loadPrintSettings();
    expect(result).toEqual(getDefaultPrintSettings());
  });
});

// ─── Save behaviour ───────────────────────────────────────────
describe('savePrintSettings version handling', () => {
  it('stamps the version in the local cache but strips it from the server payload', async () => {
    const settings = getDefaultPrintSettings();
    settings.themeColor = '#445566';
    settings.minPrintStatus = 'authorized';

    mockedSiteApi.update.mockResolvedValue({} as any);
    const ok = await savePrintSettings(settings);

    expect(ok).toBe(true);
    expect(mockedSiteApi.update).toHaveBeenCalledTimes(1);
    const serverPayload = JSON.parse(String(mockedSiteApi.update.mock.calls[0][1])) as any;
    expect(serverPayload._version).toBeUndefined();
    expect(serverPayload.minPrintStatus).toBe('authorized');

    const cached = JSON.parse(localStorage.getItem(KEY)!) as any;
    expect(cached._version).toBe(PRINT_SETTINGS_VERSION);
  });
});

// ─── Server load behaviour ────────────────────────────────────
describe('loadPrintSettingsFromServer version handling', () => {
  it('stamps the current version when caching server rules', async () => {
    mockedSiteApi.get.mockResolvedValue({
      data: { print_settings: JSON.stringify({ minPrintStatus: 'authorized' }) },
    } as any);

    const result = await loadPrintSettingsFromServer();
    expect(result.minPrintStatus).toBe('authorized');

    const cached = JSON.parse(localStorage.getItem(KEY)!) as any;
    expect(cached._version).toBe(PRINT_SETTINGS_VERSION);
  });

  it('falls back to the local cache when the server has no print_settings key', async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ themeColor: '#778899', minPrintStatus: 'verified', _version: PRINT_SETTINGS_VERSION }),
    );
    mockedSiteApi.get.mockResolvedValue({ data: {} } as any);

    const result = await loadPrintSettingsFromServer();
    expect(result.themeColor).toBe('#778899');
  });
});
