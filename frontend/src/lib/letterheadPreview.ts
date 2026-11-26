/* ═══════════════════════════════════════════════════════════════
   Letterhead report preview — data assembly (pure TS, no React)
   ────────────────────────────────────────────────────────────────
   Builds the LetterheadReportData consumed by the
   <LetterheadReportPreview/> component. Kept separate from the
   component so the file only exports components (fast-refresh rule).
   ═══════════════════════════════════════════════════════════════ */

import { userApi } from './api-settings';
import { formatShortDate, getPatientName, adToBsDate } from './utils';
import { getDepartmentName } from './reportHelpers';
import { loadPrintSettings, getReportLayoutSettings } from './reportDataMapper';

/* ─── Types ─────────────────────────────────────────────────── */

export interface Signatory {
  name?: string;
  designation?: string;
  roleLabel?: string;
  regNo?: string;
  signatureImage?: string;
}

export interface LetterheadReportDepartment {
  name: string;
  tests: Array<{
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

export interface LetterheadReportData {
  orgName?: string;
  orgAddress?: string;
  orgPhone?: string;
  orgEmail?: string;
  letterheadUrl?: string;
  logoUrl?: string;
  patientId?: string;
  labNo?: string;
  patientName?: string;
  collectedDate?: string;
  ageSex?: string;
  contactNo?: string;
  verifiedDate?: string;
  reportingDate?: string;
  departments?: LetterheadReportDepartment[];
  signatures?: Signatory[];
  printedBy?: string;
  printedAt?: string;
  footerNote?: string;
}

/* ─── Minimal shapes (kept loose — the app passes DTO-like data) ─ */

interface PatientLike {
  patientId?: string;
  title?: string | null;
  firstName?: string;
  lastName?: string;
  name?: string | null;
  age?: string | number | null;
  ageUnit?: string | null;
  sex?: string | null;
  mobile?: string | null;
}

interface BillLike {
  labNo?: string | null;
  billedAt?: string | Date | null;
  patient?: PatientLike | null;
}

interface ItemLike {
  collectedAt?: string | Date | null;
  specimen?: { testResults?: Array<{ verifiedAt?: string | Date | null }> } | null;
}

interface StaffUserLike {
  id?: string;
  username?: string;
  isActive?: boolean;
  name?: string;
  designation?: string;
  nmcNo?: string;
  signatureImage?: string;
}

export interface TestLike {
  name: string;
  department?: string;
  method?: string;
  results?: LetterheadReportDepartment['tests'][number]['results'];
}

/* ─── Constants ─────────────────────────────────────────────── */

/** Format a report date per the lab's reportLayout.dateFormat setting:
    "BOTH" → "Sep 25, 2026 (2083-06-09 BS)", "BS" → "2083-06-09 BS",
    "AD" → "Sep 25, 2026". Falls back to AD when BS conversion fails. */
function formatReportDate(adDate: string | Date | null): string {
  const ad = formatShortDate(adDate);
  if (ad === '-' || !ad) return ad;
  const layout = getReportLayoutSettings();
  if (layout.dateFormat === 'AD') return ad;
  const bs = adToBsDate(adDate);
  if (!bs) return ad;
  return layout.dateFormat === 'BS' ? `${bs} BS` : `${ad} (${bs} BS)`;
}

const FOOTER_NOTE =
  'Note: The results of this test should be interpreted together with other laboratory ' +
  'findings and the patient\u2019s clinical condition. This report is for clinical guidance ' +
  'only and not for legal purpose.';

/* ─── Half-page (A5 landscape) fitting estimate ─────────────── */

/** Printable height of a half page (A5 landscape, 8mm top/bottom margins)
    in CSS px @96dpi: 148mm − 16mm = 132mm ≈ 499px. */
export const HALF_PAGE_PRINTABLE_PX = 499;

/* Fixed element heights on the printed sheet (CSS px), matching the
   LetterheadReportPreview styles and CALIBRATED against real A5-landscape
   headless-Chrome prints (pdf.js text positions): rows are 19px, one 8-row
   test fits on a half page but a 9th row pushes the signature footer (an
   atomic break-inside:avoid block ≈110px) onto a second page.

   NOTE: these stay coupled to the .half-page compact-header rules in
   src/index.css — if those CSS values change, re-run a headless A5 print
   and recalibrate here, or the Auto paper-size decision will drift. */
const COMPACT_HEADER_PX = 103; // compact letterhead + patient grid (.half-page CSS)
const RESULTS_TOP_PADDING_PX = 12; // the results container's padding-top
const SIG_FOOTER_PX = 110; // signature blocks + printed footer, as one unit
const DEPT_HEADING_PX = 32;
const TEST_NAME_PX = 30;
const RESULT_TABLE_HEADER_PX = 20;
const PARAM_ROW_PX = 19;

/** Estimated printed height (px) of the report on a half page, using the
    same visibility rules as the sheet (only entered parameters count).
    `signatureGapPx` is the blank comments/endnotes space reserved above the
    signature block (Settings → Print Settings) — it consumes printable
    height too, so it must be part of the fit decision. */
export function estimateHalfPageReportPx(data: LetterheadReportData, signatureGapPx = 0): number {
  let h = COMPACT_HEADER_PX + RESULTS_TOP_PADDING_PX;
  for (const dept of data.departments || []) {
    const visibleTests = (dept.tests || [])
      .map(t => ({ results: (t.results || []).filter(r => r.isHeader || Boolean(r.result)) }))
      .filter(({ results }) => results.length > 0);
    if (visibleTests.length === 0) continue;
    h += DEPT_HEADING_PX;
    for (const { results } of visibleTests) {
      h += TEST_NAME_PX + RESULT_TABLE_HEADER_PX + results.length * PARAM_ROW_PX;
    }
  }
  return h + signatureGapPx + SIG_FOOTER_PX;
}

/** Whether the report fits on a single half page (A5 landscape). A small
    slack keeps the decision conservative so a borderline report isn't cut.
    Accepts the configured signature gap so the comments/endnotes space is
    included in the fit decision. */
export function fitsOnHalfPage(data: LetterheadReportData, signatureGapPx = 0): boolean {
  return estimateHalfPageReportPx(data, signatureGapPx) <= HALF_PAGE_PRINTABLE_PX - 25;
}

/* ─── Helpers ───────────────────────────────────────────────── */

export function formatReportStamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/**
 * Resolve the report signatories (the "MLT / LAB Technician" blocks with
 * NHPC numbers at the bottom of the sheet).
 *
 * Signatories now live on staff user accounts (designation + nmcNo +
 * signatureImage were merged into `users`). We pick the first few active
 * staff whose designation/name looks like a lab signatory (MLT, technician,
 * pathologist, …) and fall back to any active staff when none match.
 */
export async function resolveSignatories(max = 3): Promise<Signatory[]> {
  try {
    // First, try to use the assigned staff from Print Settings (Settings → Signatures).
    // Each position slot may have a userId linking to a staff user account.
    const printSettings = loadPrintSettings();
    const assignedSigs = (printSettings.signatures || [])
      .filter(s => s.active && s.userId)
      .slice(0, max);

    if (assignedSigs.length > 0) {
      // Fetch staff data for the assigned users
      const { data } = await userApi.list();
      const allUsers: StaffUserLike[] = data || [];
      const result: Signatory[] = [];
      for (const sig of assignedSigs) {
        const user = allUsers.find(u => u.id === sig.userId);
        if (user && user.isActive !== false) {
          const designation = user.designation || sig.role || '';
          const roleLabel =
            /mlt|tech/i.test(designation) && !/technician/i.test(designation) ? 'LAB TECHNICIAN' : '';
          result.push({
            name: user.name || sig.label || '',
            designation,
            roleLabel: sig.role || roleLabel,
            regNo: user.nmcNo || sig.regNo || '',
            signatureImage: user.signatureImage || '',
          });
        }
      }
      if (result.length > 0) return result;
    }

    // Fallback: auto-pick from staff by designation keywords (legacy behavior).
    // Admin/system accounts (e.g. the seeded "System Administrator") must never
    // be auto-picked as report signatories — reports are signed by lab staff.
    const isAdminLike = (u: StaffUserLike) =>
      /^admin$/i.test(u.username || '') ||
      /system administrator|administrator|^admin\b/i.test(u.name || '') ||
      /admin/i.test(u.designation || '');
    const { data } = await userApi.list();
    const users: StaffUserLike[] = (data || []).filter((u) => u?.isActive !== false && !isAdminLike(u));
    const signatoryLike = users.filter((u) => {
      const desig = u.designation || '';
      const name = u.name || '';
      return (
        /mlt|technician|lab|patholog|micro|senior|manager/i.test(desig) ||
        /dr\.|patholog|technician|mlt|micro/i.test(name)
      );
    });
    const pool = signatoryLike.length > 0 ? signatoryLike : users;
    return pool.slice(0, max).map((u) => {
      const designation = u.designation || '';
      const roleLabel =
        /mlt|tech/i.test(designation) && !/technician/i.test(designation) ? 'LAB TECHNICIAN' : '';
      return {
        name: u.name || '',
        designation,
        roleLabel,
        regNo: u.nmcNo || '',
        signatureImage: u.signatureImage || '',
      };
    });
  } catch {
    return [];
  }
}

/**
 * Build the full LetterheadReportData from a bill + its loaded items + the
 * structured tests (the `tests` array produced by buildReportObject, or an
 * equivalent shape). Everything the preview sheet needs is derived here, so
 * the two result pages just call this one function and render
 * <LetterheadReportPreview/>.
 */
export async function buildLetterheadPreviewData(
  bill: BillLike,
  items: ItemLike[],
  tests: TestLike[],
  siteSettings: Record<string, string>,
  currentUser: { name?: string } | null,
): Promise<LetterheadReportData> {
  const patient = bill?.patient || {};
  const layout = getReportLayoutSettings();

  // Group tests by department so the sheet shows "BIOCHEMISTRY" style headings
  // (skipped when reportLayout.groupByDepartment is off — tests then flow in
  // order under a single anonymous group).
  if (layout.groupByDepartment) {
    const deptMap = new Map<string, LetterheadReportDepartment['tests']>();
    for (const t of tests || []) {
      const dept = (t.department || getDepartmentName(t.name)).toUpperCase().replace(/ REPORT$/, '').trim() || 'PATHOLOGY';
      if (!deptMap.has(dept)) deptMap.set(dept, []);
      deptMap.get(dept)!.push(t);
    }
    var departments = Array.from(deptMap.entries()).map(([name, tests]) => ({ name, tests }));
  } else {
    var departments: LetterheadReportDepartment[] = tests?.length
      ? [{ name: '', tests: tests as LetterheadReportDepartment['tests'] }]
      : [];
  }

  // Verified date: the latest verifiedAt across the covered items.
  let verifiedAt: string | Date | null = null;
  for (const it of items) {
    const va = it?.specimen?.testResults?.[0]?.verifiedAt;
    if (va) {
      const t = new Date(va).getTime();
      if (verifiedAt === null || t > new Date(verifiedAt).getTime()) verifiedAt = va;
    }
  }

  const apiBase = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
  const letterheadFilename = siteSettings['lab_letterhead'];
  const logoFilename = siteSettings['lab_logo'];

  return {
    orgName: siteSettings['orgName'] || siteSettings['organizationName'] || '',
    orgAddress: siteSettings['orgAddress'] || siteSettings['address'] || '',
    orgPhone: siteSettings['orgPhone'] || siteSettings['phone'] || '',
    orgEmail: siteSettings['orgEmail'] || siteSettings['email'] || '',
    letterheadUrl: letterheadFilename ? `${apiBase}/uploads/branding/${letterheadFilename}` : '',
    logoUrl: logoFilename ? `${apiBase}/uploads/branding/${logoFilename}` : '',
    patientId: patient.patientId || '',
    labNo: bill?.labNo || '',
    patientName: getPatientName(patient as { title?: string | null; firstName: string; lastName: string; middleName?: string | null }),
    collectedDate: layout.showCollectedDate
      ? formatReportDate(items[0]?.collectedAt ?? bill?.billedAt ?? null)
      : '',
    ageSex: layout.showAgeSex ? `${patient.age || ''}${patient.ageUnit || ''}/${patient.sex || ''}` : '',
    contactNo: layout.showContactNo ? patient.mobile || '' : '',
    verifiedDate: layout.showVerifiedDate && verifiedAt ? formatReportDate(verifiedAt) : '',
    reportingDate: layout.showReportingDate ? formatReportDate(bill?.billedAt ?? null) : '',
    departments,
    signatures: await resolveSignatories(3),
    printedBy: layout.showPrintedBy ? (currentUser?.name || 'System') : '',
    printedAt: formatReportStamp(new Date()),
    footerNote: layout.showFooterNote ? FOOTER_NOTE : '',
  };
}
