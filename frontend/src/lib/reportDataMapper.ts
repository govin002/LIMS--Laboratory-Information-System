/* ═══════════════════════════════════════════════════════════════
   Report Data Mapper
   
   Pure types, config, and data transformation for lab reports.
   No React, no side effects — just report-specific utilities.
   ═══════════════════════════════════════════════════════════════ */

import { getFlagStatus } from './reportHelpers';
import { siteApi } from './api-settings';

/* ─── Signature Position Type ────────────────────────────── */

export type SignaturePosition = 'left' | 'center-left' | 'center' | 'center-right' | 'right';

/* ─── Print Settings Storage Version ─────────────────────── */

/**
 * Version of the local `lims_print_settings` cache format.
 *
 * v1 (no `_version` field) = per-browser settings saved before settings
 * became server-backed. Those caches must NOT be trusted for compliance   * rules (minPrintStatus) — the server is the source
 * of truth now. Bump this whenever the meaning of stored settings changes
 * so stale caches are migrated instead of silently overriding lab-wide rules.
 */
export const PRINT_SETTINGS_VERSION = 2;

export const PRINT_SETTINGS_KEY = 'lims_print_settings';

/* ─── Print Settings Interface ───────────────────────────── */

export interface PrintSettings {
  letterheadImage?: string | null;
  letterheadEnabled?: boolean;
  footerImage?: string | null;
  footerEnabled?: boolean;
  watermarkImage?: string | null;
  showFlags?: boolean;
  boldFlags?: boolean;
  showUnit?: boolean;
  showRefRange?: boolean;
  showMethod?: boolean;
  showSerialNum?: boolean;
  showQRCode?: boolean;
  showBarcode?: boolean;
  themeColor?: string;
  signatures?: Array<{
    id: string;
    label: string;
    role: string;
    regNo: string;
    active: boolean;
    position: SignaturePosition;
    /** Staff user ID assigned to this position (links to users table) */
    userId?: string;
    /** When true, a report warning is shown if this position has no assigned staff */
    required?: boolean;
    /** Per-position signature image override (base64 data URL). When set, takes precedence over the staff profile image. */
    signatureImage?: string;
  }>;
  showHeaderBorder?: boolean;
  reportTitle?: string;
  minPrintStatus?: 'result_entered' | 'verified' | 'authorized';
  /** Signature block placement on printed reports: true (default) repeats the
      block at the bottom of every printed page; false shows it once, on the
      last page only. Configured lab-wide in Settings → Print Settings. */
  repeatSignatures?: boolean;
  /**
   * Sticker / label layout settings for sample collection barcodes.
   * All sizes are in mm, font sizes in pt.
   */
  sticker?: {
    widthMm?: number;       // default 50.8 (2 in)
    heightMm?: number;      // default 25.4 (1 in)
    paddingMm?: number;     // default 1.5
    gapMm?: number;         // default 0.5
    patientNamePt?: number; // default 6
    labLinePt?: number;     // default 5
    detailLinePt?: number;  // default 4.5
    barcodeWidthPx?: number;// default 160
    barcodeHeightPx?: number;// default 30
    /** Barcode symbology for the sticker (default CODE128). CODE128 is the
        most compact; CODE39 for legacy instruments that require it. */
    barcodeFormat?: 'CODE128' | 'CODE39' | 'EAN13';
    /** Page margin (mm) around the sticker sheet when printing. 0 (default)
        prints edge-to-edge for die-cut labels and also removes the space the
        browser would otherwise fill with its own header/footer. Raise it for
        roll/cut stock whose driver needs an unprintable-area buffer. */
    pageMarginMm?: number;
  };
  /**
   * Report page layout: printable-area margins (injected as the @page print
   * rule) and the blank gap reserved where a pre-printed letterhead sits on
   * physical stationery when printing "Without Header".
   */
  reportPage?: {
    /** Full-page (A4) top/bottom page margin in mm (default 10) */
    marginYMm?: number;
    /** Full-page (A4) left page margin in mm (default 12) */
    marginLeftMm?: number;
    /** Full-page (A4) right page margin in mm (default 12) */
    marginRightMm?: number;
    /** Half-page (A5 landscape) top/bottom page margin in mm (default 8) */
    halfMarginYMm?: number;
    /** Half-page (A5 landscape) left page margin in mm (default 10) */
    halfMarginLeftMm?: number;
    /** Half-page (A5 landscape) right page margin in mm (default 10) */
    halfMarginRightMm?: number;
    /** Gap (px) reserved below the page edge on A4 when header is omitted (default 110) */
    noHeaderGapPx?: number;
    /** Gap (px) reserved on compact half-page sheets when header is omitted (default 40) */
    noHeaderGapHalfPx?: number;
    /** Blank space (px) reserved above the signature block for handwritten
        comments / endnotes (default 60). Applied on the report sheet, the
        printout, and the downloaded PDF. */
    signatureGapPx?: number;
  };
  /**
   * Report content layout: which sections/details appear on the lab report.
   * Applied to the on-screen sheet, the printout, and the downloaded PDF.
   */
  reportLayout?: {
    /** Show the Collected Date row in the patient grid (default true) */
    showCollectedDate?: boolean;
    /** Show the Verified Date row in the patient grid (default true) */
    showVerifiedDate?: boolean;
    /** Show the Reporting Date row in the patient grid (default true) */
    showReportingDate?: boolean;
    /** Date format on the report: AD (Gregorian), BS (Nepali), or BOTH
        (default BOTH — "Sep 25, 2026 (2083-06-09 BS)") */
    dateFormat?: 'AD' | 'BS' | 'BOTH';
    /** Show the Age/Sex grid row (default true) */
    showAgeSex?: boolean;
    /** Show the Contact No grid row (default true) */
    showContactNo?: boolean;
    /** Show the "Printed By" line in the report footer (default true) */
    showPrintedBy?: boolean;
    /** Show the italic clinical-guidance footer note (default true) */
    showFooterNote?: boolean;
    /** Show the "*** End of Laboratory Report ***" marker (default true;
        PDF only — the sheet never renders it) */
    showEndMarker?: boolean;
    /** Group tests under uppercase department headings (default true).
        Off → tests flow in order without department banners. */
    groupByDepartment?: boolean;
  };
  /**
   * Client-side cache format marker. Never sent to the server — it exists so
   * `loadPrintSettings()` can detect stale (pre-server-backed) caches and
   * migrate them instead of letting old per-browser rules win.
   */
  _version?: number;
}

/* ─── Default Signatures ─────────────────────────────────── */

const DEFAULT_SIGNATURES: NonNullable<PrintSettings['signatures']> = [
  { id: 'pos-left', label: 'Left', role: '', regNo: '', active: true, position: 'left', userId: '', required: false, signatureImage: '' },
  { id: 'pos-center-left', label: 'Center Left', role: '', regNo: '', active: true, position: 'center-left', userId: '', required: false, signatureImage: '' },
  { id: 'pos-center', label: 'Center', role: '', regNo: '', active: true, position: 'center', userId: '', required: false, signatureImage: '' },
  { id: 'pos-center-right', label: 'Center Right', role: '', regNo: '', active: true, position: 'center-right', userId: '', required: false, signatureImage: '' },
  { id: 'pos-right', label: 'Right', role: '', regNo: '', active: true, position: 'right', userId: '', required: false, signatureImage: '' },
];

/* ─── Default Print Settings ─────────────────────────────── */

export function getDefaultPrintSettings(): PrintSettings {
  return {
    letterheadImage: null,
    letterheadEnabled: true,
    footerImage: null,
    footerEnabled: false,
    watermarkImage: null,
    showFlags: true,
    boldFlags: true,
    showUnit: true,
    showRefRange: true,
    showMethod: true,
    showSerialNum: false,
    showQRCode: true,
    showBarcode: false,
    themeColor: '#004080',
    signatures: DEFAULT_SIGNATURES.map(s => ({ ...s })),
    showHeaderBorder: true,
    reportTitle: 'PATHOLOGY REPORT',
    minPrintStatus: 'verified',
    repeatSignatures: true,
    sticker: {
      widthMm: 50.8,
      heightMm: 25.4,
      paddingMm: 1.5,
      gapMm: 0.5,
      patientNamePt: 6,
      labLinePt: 5,
      detailLinePt: 4.5,
      barcodeWidthPx: 160,
      barcodeHeightPx: 30,
      pageMarginMm: 0,
      barcodeFormat: 'CODE128',
    },
    reportPage: {
      marginYMm: 10,
      marginLeftMm: 12,
      marginRightMm: 12,
      halfMarginYMm: 8,
      halfMarginLeftMm: 10,
      halfMarginRightMm: 10,
      noHeaderGapPx: 110,
      noHeaderGapHalfPx: 40,
      signatureGapPx: 60,
    },
    reportLayout: {
      showCollectedDate: true,
      showVerifiedDate: true,
      showReportingDate: true,
      dateFormat: 'BOTH',
      showAgeSex: true,
      showContactNo: true,
      showPrintedBy: true,
      showFooterNote: true,
      showEndMarker: true,
      groupByDepartment: true,
    },
  };
}

/* ─── Load / Save Print Settings ─────────────────────────── */

export function loadPrintSettings(): PrintSettings {
  try {
    const stored = localStorage.getItem(PRINT_SETTINGS_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as Partial<PrintSettings>;
      const cachedVersion = typeof parsed._version === 'number' ? parsed._version : 1;

      if (cachedVersion < PRINT_SETTINGS_VERSION) {
        // Migration: this cache predates the current format. It may be a
        // pre-server-backed per-browser cache, or a server-synced cache written
        // before the version stamp existed (its rules were already correct, and
        // the next server sync re-applies them). Either way, preserve the
        // cosmetic settings but reset the compliance rules to defaults — the
        // server rules are synced on app load and are the source of truth. The
        // `_version` marker is stamped on, so this runs exactly once per browser.
        const defaults = getDefaultPrintSettings();
        const migrated: PrintSettings = {
          ...defaults,
          ...parsed,
          minPrintStatus: defaults.minPrintStatus,
          _version: PRINT_SETTINGS_VERSION,
        };
        localStorage.setItem(PRINT_SETTINGS_KEY, JSON.stringify(migrated));
        return migrated;
      }

      return { ...getDefaultPrintSettings(), ...parsed };
    }
  } catch { /* ignore */ }
  return getDefaultPrintSettings();
}

/**
 * Return report page layout settings (margins + no-header gap), filling in
 * any missing fields from defaults.
 */
export function getReportPageSettings() {
  const p = loadPrintSettings().reportPage || {};
  const d = getDefaultPrintSettings().reportPage!;
  return {
    marginYMm: p.marginYMm ?? d.marginYMm!,
    marginLeftMm: p.marginLeftMm ?? d.marginLeftMm!,
    marginRightMm: p.marginRightMm ?? d.marginRightMm!,
    halfMarginYMm: p.halfMarginYMm ?? d.halfMarginYMm!,
    halfMarginLeftMm: p.halfMarginLeftMm ?? d.halfMarginLeftMm!,
    halfMarginRightMm: p.halfMarginRightMm ?? d.halfMarginRightMm!,
    noHeaderGapPx: p.noHeaderGapPx ?? d.noHeaderGapPx!,
    noHeaderGapHalfPx: p.noHeaderGapHalfPx ?? d.noHeaderGapHalfPx!,
    signatureGapPx: p.signatureGapPx ?? d.signatureGapPx!,
  };
}

/** Return report content-layout settings, filling any missing fields from
    defaults. Drives which sections/details the report shows. */
export function getReportLayoutSettings() {
  const r = loadPrintSettings().reportLayout || {};
  const d = getDefaultPrintSettings().reportLayout!;
  return {
    showCollectedDate: r.showCollectedDate ?? d.showCollectedDate!,
    showVerifiedDate: r.showVerifiedDate ?? d.showVerifiedDate!,
    showReportingDate: r.showReportingDate ?? d.showReportingDate!,
    dateFormat: r.dateFormat ?? d.dateFormat!,
    showAgeSex: r.showAgeSex ?? d.showAgeSex!,
    showContactNo: r.showContactNo ?? d.showContactNo!,
    showPrintedBy: r.showPrintedBy ?? d.showPrintedBy!,
    showFooterNote: r.showFooterNote ?? d.showFooterNote!,
    showEndMarker: r.showEndMarker ?? d.showEndMarker!,
    groupByDepartment: r.groupByDepartment ?? d.groupByDepartment!,
  };
}

/** Build the injected @page print rule for the selected paper size from the
    configured margins. CSS shorthand order is top right bottom left — left
    and right are applied independently. */
export function buildPrintPageRule(
  size: 'full' | 'half',
  s: ReturnType<typeof getReportPageSettings>,
): string {
  return size === 'half'
    ? `@page { size: A5 landscape; margin: ${s.halfMarginYMm}mm ${s.halfMarginRightMm}mm ${s.halfMarginYMm}mm ${s.halfMarginLeftMm}mm; }`
    : `@page { size: A4; margin: ${s.marginYMm}mm ${s.marginRightMm}mm ${s.marginYMm}mm ${s.marginLeftMm}mm; }`;
}

/**
 * Return sticker layout settings, filling in any missing fields from defaults.
 */
export function getStickerSettings() {
  const print = loadPrintSettings();
  const s = print.sticker || {};
  const d = getDefaultPrintSettings().sticker!;
  return {
    widthMm: s.widthMm ?? d.widthMm!,
    heightMm: s.heightMm ?? d.heightMm!,
    paddingMm: s.paddingMm ?? d.paddingMm!,
    gapMm: s.gapMm ?? d.gapMm!,
    patientNamePt: s.patientNamePt ?? d.patientNamePt!,
    labLinePt: s.labLinePt ?? d.labLinePt!,
    detailLinePt: s.detailLinePt ?? d.detailLinePt!,
    barcodeWidthPx: s.barcodeWidthPx ?? d.barcodeWidthPx!,
    barcodeHeightPx: s.barcodeHeightPx ?? d.barcodeHeightPx!,
    pageMarginMm: s.pageMarginMm ?? d.pageMarginMm!,
    barcodeFormat: s.barcodeFormat ?? d.barcodeFormat!,
  };
}

/**
 * Fetch the lab-wide print settings from the backend (site_settings table,
 * key 'print_settings'). Falls back to the local cache when the server is
 * unreachable or no key has been saved yet.
 *
 * The backend copy is the source of truth for print workflow rules
 * (minPrintStatus, column visibility) so that every
 * browser/user follows the same enforced rules.
 */
export async function loadPrintSettingsFromServer(): Promise<PrintSettings> {
  try {
    const res = await siteApi.get();
    const raw = (res.data || {})['print_settings'];
    if (raw && typeof raw === 'string') {
      const merged: PrintSettings = {
        ...getDefaultPrintSettings(),
        ...JSON.parse(raw),
        _version: PRINT_SETTINGS_VERSION,
      };
      // Refresh the local cache so synchronous readers see the server values.
      localStorage.setItem(PRINT_SETTINGS_KEY, JSON.stringify(merged));
      return merged;
    }
  } catch { /* fall through to cache */ }
  return loadPrintSettings();
}

/**
 * Persist print settings to the backend (site_settings) AND update the local
 * cache. The local cache keeps synchronous reads fast and provides an offline
 * fallback, while the backend copy is the shared source of truth.
 *
 * Returns true when the backend save succeeded, false when it failed
 * (local cache is still updated either way). Callers should surface the
 * failure so operators know the rules are not yet active lab-wide.
 */
export async function savePrintSettings(settings: PrintSettings): Promise<boolean> {
  // Stamp the current cache version locally, but keep the version marker out
  // of the server payload (it is a client-only cache concern).
  const { _version, ...serverPayload } = settings;
  void _version;
  localStorage.setItem(
    PRINT_SETTINGS_KEY,
    JSON.stringify({ ...serverPayload, _version: PRINT_SETTINGS_VERSION }),
  );
  try {
    await siteApi.update('print_settings', JSON.stringify(serverPayload));
    return true;
  } catch {
    // keep local copy; server will sync on next load
    return false;
  }
}

/* ─── Report Input Type ──────────────────────────────────── */

export interface ReportInput {
  patientName?: string;
  ageGender?: string;
  labNo?: string;
  reportNo?: string;
  entryDate?: string;
  refBy?: string;
  sampleType?: string;
  status?: string;
  patientId?: string;
  remarks?: string;
  tests?: Array<{
    name: string;
    department?: string;
    method?: string;
    results?: Array<{
      isHeader?: boolean;
      name: string;
      result?: string;
      unit?: string;
      normalRange?: string;
      method?: string;
      flag?: string | null;
    }>;
  }>;
}

/* ─── Built Report Data Shape ────────────────────────────── */

/** Shape of the object returned by `buildReportData`, sent to the backend
 * PDF generator. Mirrors the backend `PdfReportData` fields plus the
 * letterhead-sheet extras (`contactNo`, `collectedDate`, `verifiedDate`,
 * `reportingDate`, `printedBy`, `printedAt`, `footerNote`). */
export interface BuiltReportData {
  patientName?: string;
  ageGender?: string;
  labNo?: string;
  reportNo?: string;
  entryDate?: string;
  refBy?: string;
  sampleType?: string;
  status?: string;
  patientId?: string;
  remarks?: string;
  themeColor?: string;
  reportTitle?: string;
  letterheadEnabled: boolean;
  showFlags: boolean;
  boldFlags: boolean;
  showUnit: boolean;
  showRefRange: boolean;
  showMethod: boolean;
  showSerialNum: boolean;
  signatures?: Array<{
    id: string;
    label: string;
    role: string;
    regNo: string;
    active: boolean;
    position?: SignaturePosition;
    designation?: string;
    roleLabel?: string;
    required?: boolean;
  }>;
  tests: Array<{
    name: string;
    department?: string;
    method?: string;
    results: Array<{
      isHeader?: boolean;
      name: string;
      result?: string;
      unit?: string;
      normalRange?: string;
      method?: string;
      flag?: string | null;
    }>;
  }>;
  orgName: string;
  orgAddress: string;
  orgEmail: string;
  orgPhone: string;
  letterheadImage: string | null;
  contactNo?: string;
  collectedDate?: string;
  verifiedDate?: string;
  reportingDate?: string;
  printedBy?: string;
  printedAt?: string;
  footerNote?: string;
  /** Blank space (px) above the signature block for handwritten comments/endnotes. */
  signatureGapPx?: number;
  /** Content-layout flags forwarded to the backend PDF renderer. When omitted,
      the lab-wide reportLayout settings are applied automatically. */
  reportLayout?: {
    showAgeSex?: boolean;
    showContactNo?: boolean;
    showCollectedDate?: boolean;
    showVerifiedDate?: boolean;
    showReportingDate?: boolean;
    showPrintedBy?: boolean;
    showFooterNote?: boolean;
    showEndMarker?: boolean;
    groupByDepartment?: boolean;
  };
}

/* ─── Build Report Data for PDF Generation ───────────────── */

/**
 * Extra letterhead-sheet fields passed through to the generated PDF so the
 * downloaded report matches the on-screen LetterheadReportPreview (patient
 * grid dates, printed-by stamp, and staff signatories with NHPC numbers).
 */
export interface ReportPdfExtras {
  signatures?: Array<{
    name?: string;
    designation?: string;
    roleLabel?: string;
    regNo?: string;
    signatureImage?: string;
  }>;
  contactNo?: string;
  collectedDate?: string;
  verifiedDate?: string;
  reportingDate?: string;
  printedBy?: string;
  printedAt?: string;
  footerNote?: string;
  /** Blank space (px) above the signature block for handwritten comments/endnotes. */
  signatureGapPx?: number;
  /** Content-layout flags consumed by the backend PDF renderer. */
  reportLayout?: {
    showAgeSex?: boolean;
    showContactNo?: boolean;
    showCollectedDate?: boolean;
    showVerifiedDate?: boolean;
    showReportingDate?: boolean;
    showPrintedBy?: boolean;
    showFooterNote?: boolean;
    showEndMarker?: boolean;
    groupByDepartment?: boolean;
  };
}

export async function buildReportData(
  report: ReportInput | undefined,
  templateData: Record<string, string> | undefined,
  settings: PrintSettings,
  withHeader: boolean,
  extra?: ReportPdfExtras,
): Promise<BuiltReportData> {
  // Compute flags for all results
  const computedTests = (report?.tests || []).map(t => ({
    name: t.name,
    department: t.department,
    method: t.method,
    results: (t.results || []).map(r => {
      if (r.isHeader) return { ...r, flag: null };
      const flag = getFlagStatus(r, r.result);
      return { ...r, flag };
    }),
  }));

  // Fetch site settings for org info
  const apiBase = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
  let orgName = 'GOVINDA PATHOLOGY';
  let orgAddress = 'Hospital Road, Main City, Nepal | Phone: +977 1-4523800';
  let orgEmail = '';
  let orgPhone = '';
  let labLetterhead = '';

  try {
    const res = await siteApi.get();
    const s = res.data || res;
    if (s.orgName) orgName = s.orgName;
    if (s.orgAddress) orgAddress = s.orgAddress;
    if (s.orgEmail) orgEmail = s.orgEmail;
    if (s.orgPhone) orgPhone = s.orgPhone;
    if (s.lab_letterhead) labLetterhead = `${apiBase}/uploads/branding/${s.lab_letterhead}`;
  } catch { /* use defaults */ }

  return {
    patientName: report?.patientName || templateData?.patientName,
    ageGender: report?.ageGender || templateData?.ageGender,
    labNo: report?.labNo || templateData?.labNo,
    reportNo: report?.reportNo,
    entryDate: report?.entryDate || templateData?.entryDate,
    refBy: report?.refBy || templateData?.refBy,
    sampleType: report?.sampleType,
    status: report?.status,
    patientId: report?.patientId || templateData?.patientId,
    remarks: report?.remarks,
    themeColor: settings.themeColor,
    reportTitle: settings.reportTitle,
    letterheadEnabled: withHeader,
    showFlags: settings.showFlags ?? true,
    boldFlags: settings.boldFlags ?? true,
    showUnit: settings.showUnit ?? true,
    showRefRange: settings.showRefRange ?? true,
    showMethod: settings.showMethod ?? true,
    showSerialNum: settings.showSerialNum ?? false,
    signatures: extra?.signatures
      ? extra.signatures.map(s => ({
          id: 'staff-signatory',
          label: s.name || '',
          role: s.designation || s.roleLabel || '',
          regNo: s.regNo || '',
          active: true,
          designation: s.designation || '',
          roleLabel: s.roleLabel || '',
        }))
      : settings.signatures?.filter(s => s.active),
    tests: computedTests,
    orgName, orgAddress, orgEmail, orgPhone,
    letterheadImage: templateData?.labLetterhead || labLetterhead || settings.letterheadImage || null,
    contactNo: extra?.contactNo,
    collectedDate: extra?.collectedDate,
    verifiedDate: extra?.verifiedDate,
    reportingDate: extra?.reportingDate,
    printedBy: extra?.printedBy,
    printedAt: extra?.printedAt,
    footerNote: extra?.footerNote,
    signatureGapPx: extra?.signatureGapPx,
    reportLayout: extra?.reportLayout ?? getReportLayoutSettings(),
  };
}

/* ─── Signature Validation ──────────────────────────────── */

/** Result of checking whether required signature positions are filled. */
export interface SignatureValidationResult {
  /** True when every active+required position has a userId assigned. */
  valid: boolean;
  /** Human-readable list of missing required position labels. */
  missingPositions: string[];
}

/**
 * Check whether every *required* signature position in the print settings has
 * a staff user assigned. Positions that are inactive or not marked required
 * are ignored.
 *
 * @param settings  The current print settings (loaded via loadPrintSettings / loadPrintSettingsFromServer)
 * @returns         Validation result with missing position labels
 */
export function validateRequiredSignatures(settings: PrintSettings): SignatureValidationResult {
  const requiredSlots = (settings.signatures || []).filter(s => s.required && s.active);
  const missing = requiredSlots.filter(s => !s.userId);
  return {
    valid: missing.length === 0,
    missingPositions: missing.map(s => {
      const pos = POSITIONS_MAP[s.position] || s.position;
      return `${pos} (assigned: ${s.label || 'empty'})`;
    }),
  };
}

/** Human-readable map for signature positions. */
const POSITIONS_MAP: Record<SignaturePosition, string> = {
  'left': 'Left',
  'center-left': 'Center Left',
  'center': 'Center',
  'center-right': 'Center Right',
  'right': 'Right',
};
