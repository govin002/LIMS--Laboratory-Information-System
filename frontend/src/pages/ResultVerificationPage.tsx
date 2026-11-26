import { useState, useEffect, useMemo, useCallback, useRef, Fragment, type ReactNode } from 'react';
import { useResizableColumns } from '../hooks/useResizableColumns';
import { ResizableColumnHeaders } from '../components/ResizableColumnHeaders';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Autocomplete from '@mui/material/Autocomplete';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Divider from '@mui/material/Divider';
import InputAdornment from '@mui/material/InputAdornment';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Avatar from '@mui/material/Avatar';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Snackbar from '@mui/material/Snackbar';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Switch from '@mui/material/Switch';

import { useTheme } from '@mui/material/styles';

// Icons
import RefreshIcon from '@mui/icons-material/Refresh';
import PreviewIcon from '@mui/icons-material/Preview';
import EditNoteIcon from '@mui/icons-material/EditNote';
import EditIcon from '@mui/icons-material/Edit';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import ApprovalIcon from '@mui/icons-material/Approval';
import CancelIcon from '@mui/icons-material/Cancel';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import EmailIcon from '@mui/icons-material/Email';
import SmsIcon from '@mui/icons-material/Sms';
import InfoIcon from '@mui/icons-material/Info';
import CloseIcon from '@mui/icons-material/Close';
import BlockIcon from '@mui/icons-material/Block';

import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import PrintIcon from '@mui/icons-material/Print';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import FilterListOffIcon from '@mui/icons-material/FilterListOff';
import PersonSearchIcon from '@mui/icons-material/PersonSearch';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import TrafficIcon from '@mui/icons-material/Traffic';
import CategoryIcon from '@mui/icons-material/Category';
import AddIcon from '@mui/icons-material/Add';
import ScienceIcon from '@mui/icons-material/Science';
import SaveIcon from '@mui/icons-material/Save';
import SendIcon from '@mui/icons-material/Send';
import LockOpenIcon from '@mui/icons-material/LockOpen';

// API & Utils
import {
  getBills, getDepartments, getBill, upsertResult, getResultHistory, cancelBillItem, downloadPdfReport, reopenResult, registerReportPrint,
} from '../lib/api';
import { methodApi, unitApi, organismApi, antibioticApi, siteApi, emailApi, clientApi, workflowConfigApi } from '../lib/api-settings';
import { useAuthStore } from '../stores/auth-store';
import { formatShortDate, bsToAdDate, adToBsDate, getPatientName } from '../lib/utils';
import { loadPrintSettings, getReportPageSettings, buildPrintPageRule, buildReportData as buildPdfReportData } from '../lib/reportDataMapper';
import StatusHistoryTimeline from '../components/StatusHistoryTimeline';
import LetterheadReportPreview from '../components/LetterheadReportPreview';
import { A4_WIDTH, A4_HEIGHT, HALF_HEIGHT } from '../components/InvoiceSummary';
import { buildLetterheadPreviewData, resolveSignatories, type LetterheadReportData } from '../lib/letterheadPreview';
import type { Bill, BillItem, Department, TestParameter } from '../types';
import { buildResultsTableTSV, buildCultureAstData, buildCultureAstString, buildReportObject, isParameterVisibleForSex } from '../lib/reportHelpers';
import { selectApplicableParameters, type DemographicContext } from '../lib/lab';
import { canTransitionToStatus, canAdvanceToStatus } from '../../../shared/workflow';

// ─── NepaliDatePicker ────────────────────────────────────────────
import NepaliDatePicker from '../components/NepaliDatePicker';
import NepaliDate from 'nepali-date-converter';

// ─── Constants ───────────────────────────────────────────────────

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'collected', label: 'Collected' },
  { value: 'findings_entered', label: 'Findings Entered' },
  { value: 'verified', label: 'Verified' },
  { value: 'authorized', label: 'Authorized' },
  { value: 'dispatched', label: 'Dispatched' },
];

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; dot: string }> = {
  pending: { label: 'Pending', color: '#92400E', bg: '#FFFBEB', dot: '#F59E0B' },
  collected: { label: 'Sample Collected', color: '#1E40AF', bg: '#EFF6FF', dot: '#3B82F6' },
  result_entered: { label: 'Findings Entered', color: '#166534', bg: '#F0FDF4', dot: '#22C55E' },
  completed: { label: 'Findings Entered', color: '#166534', bg: '#F0FDF4', dot: '#22C55E' },
  verified: { label: 'Verified', color: '#0F766E', bg: '#F0FDFA', dot: '#14B8A6' },
  authorized: { label: 'Authorized', color: '#6D28D9', bg: '#F5F3FF', dot: '#8B5CF6' },
  dispatched: { label: 'Dispatched', color: '#2563EB', bg: '#EFF6FF', dot: '#3B82F6' },
  cancelled: { label: 'Cancelled', color: '#7C3AED', bg: '#F5F3FF', dot: '#8B5CF6' },
};

/** Status dot color for the filter strip ('findings_entered' maps to the result_entered color) */
function getStatusDot(value: string): string {
  return (STATUS_CONFIG[value] || (value === 'findings_entered' ? STATUS_CONFIG.result_entered : undefined))?.dot || '#94A3B8';
}

/** A labeled, icon-headed segment of the filter panel. Highlights when its filters are active. */
function FilterZone({ icon, label, active = false, right, children, minWidth = 300, flex = 1 }: {
  icon: ReactNode;
  label: string;
  active?: boolean;
  right?: ReactNode;
  children: ReactNode;
  minWidth?: number;
  flex?: number;
}) {
  const theme = useTheme();
  return (
    <Box sx={{
      flex,
      minWidth: { xs: '100%', lg: minWidth },
      border: '1px solid',
      borderColor: active ? theme.palette.primary.main + '66' : (theme.palette.mode === 'dark' ? 'rgba(148,163,184,0.18)' : '#E2E8F0'),
      borderRadius: 1.25,
      bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
      p: 0.5,
      transition: 'border-color 0.15s ease',
    }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4, mb: 0.35 }}>
        {icon}
        <Typography sx={{
          fontSize: '0.625rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em',
          color: active ? theme.palette.primary.main : theme.palette.text.secondary,
        }}>{label}</Typography>
        <Box sx={{ flex: 1 }} />
        {right}
      </Box>
      {children}
    </Box>
  );
}

const PRIMARY_ACTIONS = [
  { key: 'preview', label: 'Preview', icon: <PreviewIcon sx={{ fontSize: 18 }} />, color: '#0F766E', permission: undefined },
  { key: 'edit', label: 'Edit', icon: <EditIcon sx={{ fontSize: 18 }} />, color: '#2563EB', permission: 'results:entry' },
  { key: 'verify', label: 'Verify', icon: <TaskAltIcon sx={{ fontSize: 18 }} />, color: '#16A34A', permission: 'results:verify' },
  { key: 'authorize', label: 'Authorize', icon: <ApprovalIcon sx={{ fontSize: 18 }} />, color: '#7C3AED', permission: 'results:authorize' },
  { key: 'dispatch', label: 'Dispatch', icon: <SendIcon sx={{ fontSize: 18 }} />, color: '#DC2626', permission: 'results:dispatch' },
];

const SECONDARY_ACTIONS = [
  { key: 'cancel', label: 'Test Cancel', icon: <CancelIcon sx={{ fontSize: 18 }} />, color: '#DC2626', permission: 'results:cancel' },
  { key: 'special_cancel', label: 'Special Cancel', icon: <BlockIcon sx={{ fontSize: 18 }} />, color: '#991B1B', permission: undefined },
  { key: 'print', label: 'Print', icon: <PrintIcon sx={{ fontSize: 18 }} />, color: '#0D9488', permission: 'reports:read' },
  { key: 'pdf', label: 'Save As PDF', icon: <PictureAsPdfIcon sx={{ fontSize: 18 }} />, color: '#DC2626', permission: 'reports:read' },
  { key: 'email', label: 'Email', icon: <EmailIcon sx={{ fontSize: 18 }} />, color: '#2563EB', permission: 'reports:read' },
  { key: 'sms', label: 'SMS', icon: <SmsIcon sx={{ fontSize: 18 }} />, color: '#7C3AED', permission: 'reports:read' },
  { key: 'detail', label: 'Service Detail', icon: <InfoIcon sx={{ fontSize: 18 }} />, color: '#6B7280', permission: undefined },
  { key: 'reopen', label: 'Reopen', icon: <LockOpenIcon sx={{ fontSize: 18 }} />, color: '#D97706', permission: 'results:reopen' },
];

type DialogType = 'preview' | 'save_pdf' | 'print' | 'edit' | 'cancel' | 'special_cancel' | 'service_detail' | 'confirm_verify' | 'confirm_dispatch' | 'email_report' | null;

// ─── Helper Functions ───────────────────────────────────────────

type FlagLevel = 'normal' | 'high' | 'low' | 'critical_high' | 'critical_low' | 'unknown';

function getFlagLevel(value: string, range: string | null): FlagLevel {
  if (!value || !range) return 'unknown';
  const num = parseFloat(value);
  if (isNaN(num)) return 'unknown';
  const rangeMatch = range.match(/^([\d.]+)\s*-\s*([\d.]+)$/);
  if (rangeMatch) {
    const low = parseFloat(rangeMatch[1]);
    const high = parseFloat(rangeMatch[2]);
    const spread = high - low;
    if (num < low) return num <= low - spread * 0.5 ? 'critical_low' : 'low';
    if (num > high) return num >= high + spread * 0.5 ? 'critical_high' : 'high';
    return 'normal';
  }
  return 'unknown';
}

function getFlagDisplay(level: FlagLevel) {
  switch (level) {
    case 'critical_high': return { label: 'CRITICAL HIGH', color: '#7F1D1D', bg: '#FEE2E2', icon: '🚨' };
    case 'critical_low': return { label: 'CRITICAL LOW', color: '#7F1D1D', bg: '#FEE2E2', icon: '🚨' };
    case 'high': return { label: 'HIGH', color: '#991B1B', bg: '#FEF2F2', icon: '↑' };
    case 'low': return { label: 'LOW', color: '#991B1B', bg: '#FEF2F2', icon: '↓' };
    case 'normal': return { label: 'NORMAL', color: '#065F46', bg: '#ECFDF5', icon: '✓' };
    default: return { label: '', color: '#94A3B8', bg: 'transparent', icon: '' };
  }
}

function parseOptions(options: string | null): string[] {
  if (!options) return [];
  try {
    const parsed = JSON.parse(options);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    return options.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

function getInputType(param: TestParameter): string {
  if (param.isHeading) return 'heading';
  if (param.inputType === 'number' || param.inputType === 'numeric') return 'number';
  if (param.inputType === 'select' && param.options) return 'select';
  if (param.inputType === 'textarea') return 'textarea';
  return 'text';
}

// ─── Types ───────────────────────────────────────────────────────

interface PatientRow {
  id: string;
  rowKey: string;
  serial: number;
  patientId: string;
  name: string;
  mobile: string;
  ageSex: string;
  labNo: string;
  billNo: string;
  billedAt: string;
  clientId: string | null;
  items: BillItem[];
}

// ─── Main Component ──────────────────────────────────────────────

export default function ResultVerificationPage() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { user } = useAuthStore();

  // ── Data ───────────────────────────────────────────────────────
  const [bills, setBills] = useState<Bill[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);

  // ── Filters ────────────────────────────────────────────────────
  const [patientSearch, setPatientSearch] = useState('');
  const [billNoSearch, setBillNoSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedDepts, setSelectedDepts] = useState<string[]>([]);
  const [textSearch, setTextSearch] = useState('');
  const [searchByLabNo, setSearchByLabNo] = useState(false);
  const [clients, setClients] = useState<any[]>([]);
  const [clientFilter, setClientFilter] = useState('');
  // Workflow stage config from Settings → Lab Workflow. Drives which workflow
  // buttons (Enter/Verify/Authorize/Dispatch) show on this page so it works in
  // parallel with the configured workflow (skipped stages hide their buttons).
  const [workflowStages, setWorkflowStages] = useState<Record<string, any>>({});

  // Date range
  const todayBS = useMemo(() => {
    const n = NepaliDate.now();
    return n.format('YYYY-MM-DD');
  }, []);
  const [fromDate, setFromDate] = useState(todayBS);
  const [toDate, setToDate] = useState(todayBS);
  // "Days back" quick-range: 0 = today only, 1 = yesterday→today, 2 = 2 days back→today, ...
  const [daysBack, setDaysBack] = useState('0');
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Tracks the selected patient across async reloads so the date reload can keep
  // the selected patient's bills merged in (instead of wiping the working panel).
  const selectedPatientIdRef = useRef<string | null>(null);

  // ── Selection ─────────────────────────────────────────────────
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  // Highlights the exact bill row that was clicked (a patient can span several rows)
  const [selectedRowKey, setSelectedRowKey] = useState<string | null>(null);
  const [selectedTests, setSelectedTests] = useState<Set<string>>(new Set());

  // ── Dialog State ──────────────────────────────────────────────
  const [dialogType, setDialogType] = useState<DialogType>(null);
  const [dialogItem, setDialogItem] = useState<BillItem | null>(null);
  const [dialogBill, setDialogBill] = useState<Bill | null>(null);
  const [resultValues, setResultValues] = useState<Record<string, string>>({});
  const [resultRemarks, setResultRemarks] = useState<Record<string, string>>({});
  const [statusHistory, setStatusHistory] = useState<any[]>([]);
  const [statusHistoryExpanded, setStatusHistoryExpanded] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [emailTo, setEmailTo] = useState('');
  const [emailWithHeader, setEmailWithHeader] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // ── Batch Edit State (useRef to avoid stale closures) ─────
  const batchQueueRef = useRef<string[]>([]);
  const batchIndexRef = useRef(0);

  // ── Keyboard Navigation for Result Entry ────────────────────
  // Refs map: paramId → HTMLInputElement for focus management
  const inputRefsMap = useRef<Map<string, HTMLInputElement>>(new Map());

  /** Register an input element for keyboard navigation */
  const registerInput = useCallback((paramId: string, el: HTMLInputElement | null) => {
    if (el) inputRefsMap.current.set(paramId, el);
    else inputRefsMap.current.delete(paramId);
  }, []);

  /** Demographic context (sex + age) of the patient on the open dialog's bill. */
  const dialogPatientCtx = useCallback((): DemographicContext | null => {
    const patient = (dialogBill?.patient as any) || {};
    if (!patient.sex && patient.age == null) return null;
    return { sex: patient.sex || '', age: Number(patient.age) || 0, ageUnit: patient.ageUnit || 'YRS' };
  }, [dialogBill]);

  /** Move focus to the next or previous non-heading parameter input */
  const moveFocus = useCallback((currentParamId: string, direction: 'next' | 'prev') => {
    // Get the current item's visible params to determine order
    const item = dialogItem;
    if (!item) return;
    const visibleParams = selectApplicableParameters(item.test?.parameters || [], dialogPatientCtx()).filter((p: any) =>
      p.isHeading || isParameterVisibleForSex(p.gender, (dialogBill?.patient as any)?.sex || '')
    );
    // Find current index (only non-heading params have inputs)
    const inputParams = visibleParams.filter((p: any) => !p.isHeading);
    const currentIdx = inputParams.findIndex((p: any) => p.id === currentParamId);
    if (currentIdx === -1) return;
    const targetIdx = direction === 'next' ? currentIdx + 1 : currentIdx - 1;
    if (targetIdx < 0 || targetIdx >= inputParams.length) return;
    const targetParam = inputParams[targetIdx];
    const targetEl = inputRefsMap.current.get(targetParam.id);
    if (targetEl) {
      targetEl.focus();
      targetEl.select();
    }
  }, [dialogItem, dialogBill]);

  /** Shared onKeyDown handler for result input fields */
  const handleResultKeyDown = useCallback((e: React.KeyboardEvent<any>, paramId: string) => {
    if (e.key === 'Enter' || e.key === '/') {
      e.preventDefault();
      moveFocus(paramId, 'next');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveFocus(paramId, 'next');
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveFocus(paramId, 'prev');
    } else if (e.key === 'Tab' && !e.shiftKey) {
      // Allow natural Tab behavior (default browser behavior)
    } else if (e.key === 'Tab' && e.shiftKey) {
      // Allow natural Shift+Tab behavior
    }
  }, [moveFocus]);

  // ── Methods (for resolving method names) ─────────────────────
  const [methods, setMethods] = useState<Record<string, string>>({});

  // ── Settings data for resolving IDs to names ───────────────
  const [units, setUnits] = useState<Record<string, string>>({});
  const [organisms, setOrganisms] = useState<Record<string, string>>({});
  const [antibiotics, setAntibiotics] = useState<Record<string, { id: string; name: string; code: string }>>({});

  useEffect(() => {
    methodApi.list().then(({ data }) => {
      const map: Record<string, string> = {};
      (data || []).forEach((m: any) => { if (m.id) map[m.id] = m.name; });
      setMethods(map);
    }).catch(() => { });
    unitApi.list().then(({ data }) => {
      const map: Record<string, string> = {};
      (data || []).forEach((m: any) => { if (m.id) map[m.id] = m.name; });
      setUnits(map);
    }).catch(() => { });
    organismApi.list().then(({ data }) => {
      const map: Record<string, string> = {};
      (data || []).forEach((m: any) => { if (m.id) map[m.id] = m.name; });
      setOrganisms(map);
    }).catch(() => { });
    antibioticApi.list().then(({ data }) => {
      const map: Record<string, { id: string; name: string; code: string }> = {};
      (data || []).forEach((m: any) => { if (m.id) map[m.id] = { id: m.id, name: m.name, code: m.code || '' }; });
      setAntibiotics(map);
    }).catch(() => { });
    clientApi.list().then(({ data }) => setClients(data || [])).catch(() => { });
    workflowConfigApi.getStages().then(({ data }) => setWorkflowStages(data || {})).catch(() => { });
  }, []);

  /** Active workflow stages (same rule as Settings → Lab Workflow): a stage is
      active when at least one assigned role is required. Falls back to the full
      4-step workflow when nothing is configured or the API hasn't loaded yet. */
  const activeStages = useMemo(() => {
    const stageKeys = ['entry', 'verification', 'authorization', 'dispatch'];
    const active = stageKeys.filter(k => (workflowStages[k]?.roles || []).some((r: any) => r.isRequired));
    return active.length > 0 ? active : stageKeys;
  }, [workflowStages]);

  /** Whether a result can move to the target status under the active workflow
      stages (shared/workflow.ts — mirrors the backend state machine so skipped
      stages shorten the chain this page follows). */
  const canTransition = useCallback(
    (from: string | undefined, to: string) => canTransitionToStatus(from, to, activeStages),
    [activeStages],
  );

  /** Whether the NEXT step after the current status is the target — decides
      which advance button (Verify / Authorize / Dispatch) to show. */
  const canAdvanceTo = useCallback(
    (from: string | undefined, to: string) => canAdvanceToStatus(from, to, activeStages),
    [activeStages],
  );

  // ── Culture Findings State ─────────────────────────────────
  const [cultureFindings, setCultureFindings] = useState<any[]>([]);

  // ── Multi-Item Edit State ─────────────────────────────────
  const [editItems, setEditItems] = useState<BillItem[]>([]);
  const [editValues, setEditValues] = useState<Record<string, Record<string, string>>>({});
  const [editRemarks, setEditRemarks] = useState<Record<string, Record<string, string>>>({});
  const [editCultureFindings, setEditCultureFindings] = useState<Record<string, any[]>>({});

  // ── Edit Dialog Column Config ─────────────────────────────────
  const [editColumnConfig] = useState<Record<string, boolean>>({
    test: true, result: true, unit: true, refRange: true, method: true, flag: true, remarks: true,
  });

  /** Load bills within the selected billed-date range (defaults to today) */
  const loadRecentBills = useCallback(async () => {
    try {
      setLoading(true);
      const fromAd = bsToAdDate(fromDate);
      const toAd = bsToAdDate(toDate);
      const data = await getBills(1, 200, true, undefined, fromAd, toAd);
      const billArray: Bill[] = Array.isArray(data) ? data : (data?.data as Bill[]) || [];
      setBills(prev => {
        // Keep the selected patient's already-loaded bills merged in so the
        // working panel survives a date-range change (mirrors loadPatientBills).
        const pid = selectedPatientIdRef.current;
        if (pid) {
          return [
            ...prev.filter(b => b.patient.id === pid),
            ...billArray.filter(b => b.patient.id !== pid),
          ];
        }
        return billArray;
      });
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, [fromDate, toDate]);

  // Debounced reload when the date range changes (same as Sample Collection)
  useEffect(() => {
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => { loadRecentBills(); }, 350);
    return () => { if (searchTimerRef.current) clearTimeout(searchTimerRef.current); };
  }, [loadRecentBills]);

  /** Load a specific patient's bills when clicking a patient row */
  const loadPatientBills = useCallback(async (patientId: string) => {
    try {
      setLoading(true);
      const data = await getBills(1, 50, true, patientId);
      // Merge into bills: replace any existing bills for this patient with fresh data
      setBills(prev => {
        const otherBills = prev.filter(b => b.patient.id !== patientId);
        return [...data, ...otherBills];
      });
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, []);

  const loadDepartments = async () => {
    try {
      const data = await getDepartments();
      setDepartments(data);
    } catch { /* silent */ }
  };

  // Refresh bills after mutations — loads patient-specific data when a patient is selected
  const refreshAfterSave = useCallback(async () => {
    if (selectedPatientId) {
      await loadPatientBills(selectedPatientId);
    } else {
      await loadRecentBills();
    }
  }, [selectedPatientId, loadPatientBills, loadRecentBills]);

  // ── Load Data ──────────────────────────────────────────────────
  useEffect(() => {
    loadDepartments();
  }, []);

  // ── Column Resize State ─────────────────────────────────────
  const { startResize, getColWidths } = useResizableColumns({
    test: 200, refRange: 110, result: 160, unit: 65, method: 75, flag: 70, remarks: 100,
  }, 'result-verification');
  const colKeys = ['test', 'refRange', 'result', 'unit', 'method', 'flag', 'remarks'] as const;

  const {
    colPxWidths: patientColWidths,
    startResize: startPatientResize,
  } = useResizableColumns({
    patient_serial: 34,
    patient_id: 80,
    patient_name: 175,
    patient_billNo: 95,
    patient_labNo: 85,
    patient_mobile: 95,
    patient_ageSex: 70,
  }, 'result-patients');

  // ── Report Preview State ────────────────────────────────────────
  const [reportData, setReportData] = useState<Record<string, string>>({});
  const [previewReport, setPreviewReport] = useState<any>(null);
  const [previewLetterhead, setPreviewLetterhead] = useState<LetterheadReportData | null>(null);
  /** Paper size for the report print dialog. Defaults to Full Page (A4);
      the user can switch to Half Page. */
  const [printPageSize, setPrintPageSize] = useState<'full' | 'half'>('full');
  /** Print option: include the letterhead/organization header on the sheet
      (off for printing onto pre-printed letterhead inside the reserved header
      area of the stationery). The blank header gap itself is configured
      lab-wide in Settings → Print Settings. */
  const [printHeader, setPrintHeader] = useState(true);
  /** Lab-wide print settings (localStorage-backed read). Drives signature
      placement here and the report-table columns further below. */
  const printSettings = loadPrintSettings();
  /** Repeat the signature block at the bottom of every printed page vs. last
      page only. Defaults to the lab-wide Settings → Print Settings value;
      overridable per print run from the print dialog sidebar. */
  const [repeatSignaturesOverride, setRepeatSignaturesOverride] = useState<boolean | null>(null);
  const repeatSignatures = repeatSignaturesOverride ?? (printSettings.repeatSignatures !== false);

  // ── Derived Data ───────────────────────────────────────────────

  const patientRows = useMemo(() => {
    const map = new Map<string, PatientRow>();
    let serial = 0;
    for (const bill of bills) {
      for (const item of bill.items) {
        if (item.status === 'pending' || item.status === 'cancelled') continue;
        const patient = bill.patient;
        // One row per unique bill number, so each bill keeps its own tests
        const key = `${patient.id}|${bill.billNo}`;
        if (!map.has(key)) {
          serial++;
          map.set(key, {
            id: patient.id, rowKey: key, serial,
            patientId: patient.patientId,
            name: `${patient.title || ''} ${patient.firstName} ${patient.lastName}`.trim(),
            mobile: patient.mobile,
            ageSex: `${patient.age}${patient.ageUnit}/${patient.sex?.charAt(0) || ''}`,
            labNo: bill.labNo || '-',
            billNo: bill.billNo,
            billedAt: bill.billedAt,
            clientId: (patient as any).clientId || null,
            items: [item],
          });
        } else {
          map.get(key)!.items.push(item);
        }
      }
    }
    return Array.from(map.values());
  }, [bills]);

  const filteredPatients = useMemo(() => {
    let result = patientRows;
    if (patientSearch) {
      const q = patientSearch.toLowerCase();
      result = result.filter(p => p.name.toLowerCase().includes(q) || p.patientId.toLowerCase().includes(q) || p.mobile.includes(q));
    }
    if (billNoSearch) {
      const q = billNoSearch.toLowerCase();
      result = result.filter(p => p.billNo.toLowerCase().includes(q));
    }
    if (clientFilter) {
      result = result.filter(p => p.clientId === clientFilter);
    }
    if (statusFilter !== 'all') {
      result = result.filter(p =>
        p.items.some(item => {
          if (statusFilter === 'collected') return item.status === 'collected';
          if (statusFilter === 'findings_entered') return ['result_entered', 'completed'].includes(item.status);
          if (statusFilter === 'verified') return item.status === 'verified';
          if (statusFilter === 'authorized') return item.status === 'authorized';
          if (statusFilter === 'dispatched') return item.status === 'dispatched';
          return true;
        })
      );
    }
    if (selectedDepts.length > 0) {
      result = result.filter(p => p.items.some(item => item.test?.department && selectedDepts.includes(item.test.department)));
    }
    if (textSearch) {
      const q = textSearch.toLowerCase();
      result = result.filter(p =>
        p.items.some(item => (item.test?.name || '').toLowerCase().includes(q)) ||
        (searchByLabNo && p.labNo.toLowerCase().includes(q))
      );
    }
    // Date range is always applied and defaults to today (same as Sample Collection)
    if (fromDate && toDate) {
      const fromAd = bsToAdDate(fromDate);
      const toAd = bsToAdDate(toDate);
      if (fromAd && toAd) {
        const from = new Date(fromAd);
        const to = new Date(toAd);
        to.setHours(23, 59, 59, 999);
        result = result.filter(p => { const d = new Date(p.billedAt); return d >= from && d <= to; });
      }
    }
    return result;
  }, [patientRows, patientSearch, billNoSearch, clientFilter, statusFilter, selectedDepts, textSearch, searchByLabNo, fromDate, toDate]);

  const testSpecs = useMemo(() => {
    if (!selectedPatientId) return [];
    // The left list is one row per bill, so a selected patient can span several
    // rows — aggregate their items so the tests panel keeps showing all bills,
    // each spec labelled with its own bill number.
    const rows = filteredPatients.filter(p => p.id === selectedPatientId);
    if (rows.length === 0) return [];
    return rows.flatMap((row) => row.items.map((item) => ({
      id: `${item.id}-spec`,
      billItemId: item.id,
      patientId: row.patientId,
      testDate: formatShortDate(item.collectedAt || row.billedAt),
      billNo: row.billNo,
      testTime: item.collectedAt
        ? new Date(item.collectedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
        : formatShortDate(row.billedAt),
      sampleNo: row.labNo,
      testName: item.test?.name || 'Unknown Test',
      identificationNo: item.test?.department || '-',
      collectedBy: item.collectedBy || '-',
      resultBy: item.specimen?.testResults?.[0]?.performedBy || '-',
      verifiedBy: item.specimen?.testResults?.[0]?.verifiedBy || '-',
      status: item.status,
      selected: selectedTests.has(item.id),
    })));
  }, [selectedPatientId, filteredPatients, selectedTests]);

  // ── Selection Handlers ─────────────────────────────────────────

  const handleSelectPatient = useCallback((patientId: string, rowKey: string) => {
    // Clicking the same bill row again deselects; clicking another bill row of
    // the same patient keeps the patient selected and just moves the highlight.
    if (selectedPatientId === patientId && selectedRowKey === rowKey) {
      setSelectedPatientId(null);
      setSelectedRowKey(null);
      selectedPatientIdRef.current = null;
      setSelectedTests(new Set());
      return;
    }
    setSelectedRowKey(rowKey);
    if (selectedPatientId !== patientId) {
      setSelectedPatientId(patientId);
      selectedPatientIdRef.current = patientId;
      setSelectedTests(new Set());
      // Fetch that patient's bills via dedicated API route
      loadPatientBills(patientId);
    }
  }, [selectedPatientId, selectedRowKey, loadPatientBills]);

  const handleToggleTest = useCallback((billItemId: string) => {
    setSelectedTests(prev => {
      const next = new Set(prev);
      if (next.has(billItemId)) next.delete(billItemId);
      else next.add(billItemId);
      return next;
    });
  }, []);

  const handleSelectAllTests = useCallback((checked: boolean) => {
    setSelectedTests(new Set(checked ? testSpecs.map(t => t.billItemId) : []));
  }, [testSpecs]);

  const handleClearFilters = useCallback(() => {
    setPatientSearch('');
    setBillNoSearch('');
    setClientFilter('');
    setStatusFilter('all');
    setSelectedDepts([]);
    setTextSearch('');
    setSearchByLabNo(false);
    setFromDate(todayBS);
    setToDate(todayBS);
    setDaysBack('0');
  }, [todayBS]);

  // "N days back → today": updates the From/To BS pickers (which drive the reload).
  const handleDaysBackChange = useCallback((value: string) => {
    setDaysBack(value);
    const n = parseInt(value, 10);
    if (isNaN(n) || n < 0) return;
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - n);
    setFromDate(adToBsDate(start) || todayBS);
    setToDate(adToBsDate(end) || todayBS);
  }, [todayBS]);

  const handleDeptToggle = useCallback((deptName: string) => {
    setSelectedDepts(prev => prev.includes(deptName) ? prev.filter(d => d !== deptName) : [...prev, deptName]);
  }, []);

  const handleDeptSelectAll = useCallback(() => {
    setSelectedDepts(departments.map(d => d.name));
  }, [departments]);

  const handleDeptClear = useCallback(() => {
    setSelectedDepts([]);
  }, []);

  // Date range is always applied and defaults to today — highlighted only once widened
  const dateFilterActive = fromDate !== todayBS || toDate !== todayBS;

  const hasActiveFilters = patientSearch || billNoSearch || clientFilter || statusFilter !== 'all' || selectedDepts.length > 0 || textSearch || searchByLabNo || dateFilterActive;

  // Count of active filters (drives the "Filters (N)" label — same signal as the clear-filters icon)
  const activeFilterCount = [patientSearch, billNoSearch, clientFilter, textSearch, searchByLabNo, statusFilter !== 'all', selectedDepts.length > 0, dateFilterActive].filter(Boolean).length;

  // Per-zone active states (highlight a zone's border/label when its filters are in use)
  const searchZoneActive = Boolean(patientSearch || billNoSearch || clientFilter || textSearch || searchByLabNo);
  const dateZoneActive = dateFilterActive;


  // ── Dialog Helpers ─────────────────────────────────────────────

  /** Build a data map for the PDF report from real patient/bill/result data */
  const buildReportData = useCallback((
    bill: any,
    item: any,
    values: Record<string, string>,
    rems: Record<string, string> = {},
    signatures: any[] = [],
    siteSettings: Record<string, string> = {},
  ): Record<string, string> => {
    const patient = bill.patient || {};
    const patientName = getPatientName(patient);
    const patientSex = (patient.sex || '').toLowerCase();
    // Demographic selection: pick the sex/age-appropriate row of each parameter group
    const params = selectApplicableParameters(
      item.test?.parameters || [],
      { sex: patient.sex || '', age: Number(patient.age) || 0, ageUnit: patient.ageUnit || 'YRS' },
    );

    // Build tab-separated results table using shared utility
    const methodId = item.test?.methodId || '';
    const resultsTable = buildResultsTableTSV(params, values, rems, patientSex, methods, methodId);

    // Build culture/AST data using shared utilities
    const cultureFindings = item.specimen?.testResults?.[0]?.cultureFindings;
    const cultureAst = buildCultureAstString(cultureFindings || [], antibiotics, Object.values(organisms).map(name => ({ id: name, name, code: '' })));

    // Build signature fields from department signatories
    // Mapped to positions: left→sig1, center-left→sig2, center→sig3, center-right→sig4, right→sig5
    const POSITION_TO_SLOT: Record<string, number> = {
      left: 1, 'center-left': 2, center: 3, 'center-right': 4, right: 5,
    };
    const sigFields: Record<string, string> = {};
    // Initialize all 5 slots as empty
    for (let i = 1; i <= 5; i++) {
      sigFields[`signature${i}`] = '_________________';
      sigFields[`sigImg${i}`] = '';
      sigFields[`sigLabel${i}`] = '';
    }
    signatures.forEach((sig: any, idx: number) => {
      // Use position if available, otherwise fall back to array index order
      const slot = POSITION_TO_SLOT[sig.position || ''] || (idx + 1);
      if (slot < 1 || slot > 5) return;
      const sigName = sig.user?.name || sig.name || '';
      const sigDesig = sig.user?.designation || sig.designation || '';
      const sigNmc = sig.user?.nmcNo || sig.nmcNo || '';
      const sigImg = sig.user?.signatureImage || sig.signatureImage || '';
      const sigLabel = sig.roleLabel || sig.label || '';
      const parts = [sigName, sigDesig, sigNmc].filter(Boolean);
      sigFields[`signature${slot}`] = parts.join('\n') || sigLabel;
      sigFields[`sigImg${slot}`] = sigImg;
      sigFields[`sigLabel${slot}`] = sigLabel;
    });

    const apiBase = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
    const logoFilename = siteSettings['lab_logo'];
    const letterheadFilename = siteSettings['lab_letterhead'];

    return {
      orgName: siteSettings['orgName'] || siteSettings['organizationName'] || '',
      orgAddress: siteSettings['orgAddress'] || siteSettings['address'] || '',
      orgPhone: siteSettings['orgPhone'] || siteSettings['phone'] || '',
      orgEmail: siteSettings['orgEmail'] || siteSettings['email'] || '',
      labLogo: logoFilename ? `${apiBase}/uploads/branding/${logoFilename}` : '',
      labLetterhead: letterheadFilename ? `${apiBase}/uploads/branding/${letterheadFilename}` : '',
      patientName,
      patientId: patient.patientId || '',
      ageSex: `${patient.age || ''}${patient.ageUnit || ''}/${patient.sex || ''}`,
      patientAddress: patient.address || '',
      patientPhoto: patient.photo
        ? (patient.photo.startsWith('http') ? patient.photo : `${apiBase}/uploads/patients/${patient.photo}`)
        : '',
      refDoctor: (patient as any).refDoctor || (bill as any).refDoctor || '',
      labNo: bill.labNo || '',
      reportNo: bill.billNo || '',
      billNo: bill.billNo || '',
      reportDate: formatShortDate(bill.billedAt),
      collectedDate: item.collectedAt ? formatShortDate(item.collectedAt) : formatShortDate(bill.billedAt),
      resultsTable,
      // Pre-structured chart data: numeric results with reference ranges
      resultsChart: JSON.stringify(
        params
          .filter((p: any) => !p.isHeading)
          .map((p: any) => {
            const val = values[p.id] || '';
            const numVal = parseFloat(val);
            if (isNaN(numVal)) return null;
            const range = (p.referenceRange || '').trim();
            let min = 0, max = 100;
            const rangeMatch = range.match(/^([\d.]+)\s*-\s*([\d.]+)$/);
            if (rangeMatch) {
              min = parseFloat(rangeMatch[1]);
              max = parseFloat(rangeMatch[2]);
            } else {
              const ltMatch = range.match(/^<\s*([\d.]+)$/);
              const gtMatch = range.match(/^>\s*([\d.]+)$/);
              if (ltMatch) { max = parseFloat(ltMatch[1]); min = 0; }
              else if (gtMatch) { min = parseFloat(gtMatch[1]); max = min * 2; }
              else return null;
            }
            if (isNaN(min) || isNaN(max) || max <= min) return null;
            if (!isParameterVisibleForSex(p.gender, patientSex)) return null;
            return {
              name: p.name,
              value: numVal,
              unit: p.unit || '',
              min,
              max,
              isAbnormal: numVal < min || numVal > max,
            };
          })
          .filter(Boolean),
      ),
      cultureAst,
      cultureAstTable: JSON.stringify(buildCultureAstData(cultureFindings || [], antibiotics, Object.values(organisms).map(name => ({ id: '', name, code: '' })))),
      footer: 'This is a computer-generated report and does not require a physical signature. Results should be interpreted by a qualified medical professional.',
      ...sigFields,
    };
  }, [methods, antibiotics, organisms]);

  const openDialog = useCallback(async (type: DialogType, itemId?: string) => {
    // Print options start from the lab-wide defaults on every fresh print run
    if (type === 'print') setRepeatSignaturesOverride(null);
    // For 'edit' with multiple tests: load ALL selected items at once
    if (type === 'edit' && selectedTests.size > 1) {
      // Items may come from different bills for the same patient
      const targetIds = Array.from(selectedTests);
      setActionLoading(true);
      try {
        // Group target IDs by their bill ID
        const billGroups = new Map<string, string[]>();
        for (const id of targetIds) {
          const bill = bills.find(b => b.items.some(i => i.id === id));
          if (bill) {
            if (!billGroups.has(bill.id)) billGroups.set(bill.id, []);
            billGroups.get(bill.id)!.push(id);
          }
        }
        if (billGroups.size === 0) throw new Error('No bills found for selected items');

        // Fetch each bill's details and collect items
        const items: any[] = [];
        let primaryBillDetail: any = null;
        for (const [billId, ids] of billGroups) {
          const billDetail = await getBill(billId);
          if (!primaryBillDetail) primaryBillDetail = billDetail;
          for (const id of ids) {
            const item = billDetail.items.find((i: any) => i.id === id);
            if (item) items.push(item);
          }
        }
        if (items.length === 0) throw new Error('No items found');

        // Load values, remarks, culture findings for all items
        const allValues: Record<string, Record<string, string>> = {};
        const allRemarks: Record<string, Record<string, string>> = {};
        const allCFs: Record<string, any[]> = {};

        for (const fullItem of items) {
          const values: Record<string, string> = {};
          const remarks: Record<string, string> = {};
          if (fullItem.specimen?.testResults?.[0]?.parameterResults) {
            for (const pr of fullItem.specimen.testResults[0].parameterResults) {
              values[pr.parameterId] = pr.value || '';
              remarks[pr.parameterId] = pr.remarks || '';
            }
          }
          // Pre-fill defaults
          const tParams = fullItem.test?.parameters || [];
          for (const p of tParams) {
            if (p.defaultValue && !values[p.id]) {
              values[p.id] = p.defaultValue;
            }
          }
          allValues[fullItem.id] = values;
          allRemarks[fullItem.id] = remarks;

          // Load culture findings
          if (fullItem.specimen?.testResults?.[0]?.cultureFindings) {
            const cfs = fullItem.specimen.testResults[0].cultureFindings.map((cf: any) => ({
              _key: Math.random().toString(36).slice(2, 9),
              organismId: cf.organismId,
              growth: cf.growth || '',
              colonyCount: cf.colonyCount || '',
              remarks: cf.remarks || '',
              astResults: (cf.astResults || []).map((ast: any) => ({
                _key: Math.random().toString(36).slice(2, 9),
                antibioticId: ast.antibioticId,
                susceptibility: ast.susceptibility || 'SENSITIVE',
                micValue: ast.micValue || '',
              })),
            }));
            allCFs[fullItem.id] = cfs;
          } else {
            // Pre-populate from configured organism IDs
            const orgParam = fullItem.test?.parameters?.find((p: any) => p.inputType === 'organism');
            const orgIds = (orgParam?.organismIds || '').split(',').filter(Boolean);
            if (orgIds.length > 0) {
              allCFs[fullItem.id] = orgIds.map((id: string) => ({
                _key: Math.random().toString(36).slice(2, 9),
                organismId: id,
                growth: '',
                colonyCount: '',
                remarks: '',
                astResults: [] as any[],
              }));
            } else {
              allCFs[fullItem.id] = [];
            }
          }
        }

        setEditItems(items);
        setEditValues(allValues);
        setEditRemarks(allRemarks);
        setEditCultureFindings(allCFs);
        setDialogBill(primaryBillDetail);
        // Also set dialogItem to first item for preview/status reference
        setDialogItem(items[0]);
        setStatusHistory([]);
        setDialogType('edit');
        setCancelReason('');
        setRefundAmount('');
      } catch (err: any) {
        setError(err.message || 'Failed to load items');
      } finally {
        setActionLoading(false);
      }
      return;
    }

    // Determine target ID: explicit itemId > batch queue > selected tests
    const targetId = itemId || (batchQueueRef.current.length > 0 ? batchQueueRef.current[batchIndexRef.current] : (selectedTests.size > 0 ? Array.from(selectedTests)[0] : null));
    if (!targetId) {
      setError('Please select a test item first');
      return;
    }

    setActionLoading(true);
    try {
      // Find the full bill containing this item
      const bill = bills.find(b => b.items.some(i => i.id === targetId));
      if (!bill) throw new Error('Bill not found');

      const billDetail = await getBill(bill.id);
      const fullItem = billDetail.items.find((i: any) => i.id === targetId);
      if (!fullItem) throw new Error('Item not found');

      // Load result values with default pre-fill and remarks
      const values: Record<string, string> = {};
      const remarks: Record<string, string> = {};
      if (fullItem.specimen?.testResults?.[0]?.parameterResults) {
        for (const pr of fullItem.specimen.testResults[0].parameterResults) {
          values[pr.parameterId] = pr.value || '';
          remarks[pr.parameterId] = pr.remarks || '';
        }
      }
      // Pre-fill configured default values for parameters that are still empty
      const tParams = fullItem.test?.parameters || [];
      for (const p of tParams) {
        if (p.defaultValue && !values[p.id]) {
          values[p.id] = p.defaultValue;
        }
      }

      let history: any[] = [];
      if (type === 'preview' || type === 'save_pdf' || type === 'print' || type === 'edit' || type === 'cancel' || type === 'special_cancel') {
        history = await getResultHistory(targetId).catch(() => []);
      }

      // Load culture findings if editing
      let cfs: any[] = [];
      if (fullItem.specimen?.testResults?.[0]?.cultureFindings) {
        cfs = fullItem.specimen.testResults[0].cultureFindings.map((cf: any) => ({
          _key: Math.random().toString(36).slice(2, 9),
          organismId: cf.organismId,
          growth: cf.growth || '',
          colonyCount: cf.colonyCount || '',
          remarks: cf.remarks || '',
          astResults: (cf.astResults || []).map((ast: any) => ({
            _key: Math.random().toString(36).slice(2, 9),
            antibioticId: ast.antibioticId,
            susceptibility: ast.susceptibility || 'SENSITIVE',
            micValue: ast.micValue || '',
          })),
        }));
      } else {
        // No saved findings — pre-populate from configured organism IDs
        const orgParam = fullItem.test?.parameters?.find((p: any) => p.inputType === 'organism');
        const orgIds = (orgParam?.organismIds || '').split(',').filter(Boolean);
        if (orgIds.length > 0) {
          cfs = orgIds.map((id: string) => ({
            _key: Math.random().toString(36).slice(2, 9),
            organismId: id,
            growth: '',
            colonyCount: '',
            remarks: '',
            astResults: [] as any[],
          }));
        }
      }

      setDialogItem(fullItem);
      setDialogBill(billDetail);
      setResultValues(values);
      setResultRemarks(remarks);
      setStatusHistory(history);
      setCultureFindings(cfs);

      // Column config will be extracted from the loaded template below (for preview)
      // For edit, the default state shows all columns

      // For preview, build the report data for PDF export
      if (type === 'preview' || type === 'save_pdf' || type === 'print') {
        try {
          setPreviewLetterhead(null);
          // Fetch site settings for org info
          let siteSettings: Record<string, string> = {};
          try {
            const { data: ss } = await siteApi.get();
            siteSettings = ss || {};
          } catch { /* no settings configured */ }

          // Resolve signature staff from Print Settings → Signatures (assigned users)
          // Falls back to auto-pick by designation keywords when no positions are assigned.
          const deptSignatures: any[] = await resolveSignatories(5);

          // Build combined results if multiple tests are selected
          if (selectedTests.size > 1) {
            // Load all selected items
            const allItemIds = Array.from(selectedTests);
            const billGroups = new Map<string, string[]>();
            for (const id of allItemIds) {
              const b = bills.find(bx => bx.items.some(i => i.id === id));
              if (b) {
                if (!billGroups.has(b.id)) billGroups.set(b.id, []);
                billGroups.get(b.id)!.push(id);
              }
            }
            const allItems: any[] = [];
            for (const [bId, ids] of billGroups) {
              const bDetail = await getBill(bId);
              for (const id of ids) {
                const it = bDetail.items.find((i: any) => i.id === id);
                if (it) allItems.push(it);
              }
            }

            // Build combined values and results table from all items
            const combinedValues: Record<string, string> = {};
            const combinedRemarks: Record<string, string> = {};
            const combinedCFs: any[] = [];
            const combinedTables: string[] = [];              for (const it of allItems) {
              if (it.specimen?.testResults?.[0]?.parameterResults) {
                for (const pr of it.specimen.testResults[0].parameterResults) {
                  combinedValues[pr.parameterId] = pr.value || '';
                  combinedRemarks[pr.parameterId] = pr.remarks || '';
                }
              }
              // Add test name as a header before its parameters
              const testParamMethodId = it.test?.methodId || '';
              const testParams = selectApplicableParameters(it.test?.parameters || [], {
                sex: billDetail.patient?.sex || '',
                age: Number(billDetail.patient?.age) || 0,
                ageUnit: billDetail.patient?.ageUnit || 'YRS',
              });
              const testResultsTsv = buildResultsTableTSV(testParams, combinedValues, combinedRemarks, (billDetail.patient?.sex || '').toLowerCase(), methods, testParamMethodId);
              if (testResultsTsv) {
                combinedTables.push(`${it.test?.name || 'Test'}\n${testResultsTsv}`);
              }
              // Collect culture findings
              if (it.specimen?.testResults?.[0]?.cultureFindings) {
                combinedCFs.push(...it.specimen.testResults[0].cultureFindings);
              }
            }

            const combinedResultsTable = combinedTables.join('\n\n');
            const combinedCultureAst = buildCultureAstString(combinedCFs, antibiotics, Object.values(organisms).map((n: string) => ({ id: n, name: n, code: '' })));

            // Build report data with combined results
            const apiBase = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
            const logoFilename = siteSettings['lab_logo'];
            const letterheadFilename = siteSettings['lab_letterhead'];
            const patient = billDetail.patient || {};
            const patientName = getPatientName(patient);

            setReportData({
              orgName: siteSettings['orgName'] || siteSettings['organizationName'] || '',
              orgAddress: siteSettings['orgAddress'] || siteSettings['address'] || '',
              orgPhone: siteSettings['orgPhone'] || siteSettings['phone'] || '',
              orgEmail: siteSettings['orgEmail'] || siteSettings['email'] || '',
              labLogo: logoFilename ? `${apiBase}/uploads/branding/${logoFilename}` : '',
              labLetterhead: letterheadFilename ? `${apiBase}/uploads/branding/${letterheadFilename}` : '',
              patientName,
              patientId: patient.patientId || '',
              ageSex: `${patient.age || ''}${patient.ageUnit || ''}/${patient.sex || ''}`,
              patientAddress: patient.address || '',
              patientPhoto: patient.photo ? (patient.photo.startsWith('http') ? patient.photo : `${apiBase}/uploads/patients/${patient.photo}`) : '',
              refDoctor: (patient as any).refDoctor || (billDetail as any).refDoctor || '',
              labNo: billDetail.labNo || '',
              reportNo: billDetail.billNo || '',
              billNo: billDetail.billNo || '',
              reportDate: formatShortDate(billDetail.billedAt),
              collectedDate: fullItem.collectedAt ? formatShortDate(fullItem.collectedAt) : formatShortDate(billDetail.billedAt),
              resultsTable: combinedResultsTable,
              resultsChart: '[]',
              cultureAst: combinedCultureAst,
              cultureAstTable: JSON.stringify(buildCultureAstData(combinedCFs, antibiotics, Object.values(organisms).map((n: string) => ({ id: n, name: n, code: '' })))),
              footer: 'This is a computer-generated report and does not require a physical signature. Results should be interpreted by a qualified medical professional.',
            });

            const multiTests = allItems.map((it: any) => ({
              name: it.test?.name || 'Test',
              department: it.test?.department || '',
              results: selectApplicableParameters(it.test?.parameters || [], {
                sex: patient.sex || '',
                age: Number(patient.age) || 0,
                ageUnit: patient.ageUnit || 'YRS',
              }).map((p: any) => {
                if (p.isHeading) return { isHeader: true, name: p.name };
                const val = combinedValues[p.id] || '';
                return { isHeader: false, name: p.name, result: val, unit: p.unit || '', normalRange: p.referenceRange || '', flag: null };
              }),
            }));
            setPreviewReport({
              patientName,
              ageGender: `${patient.age || ''}${patient.ageUnit || ''}/${patient.sex || ''}`,
              labNo: billDetail.labNo || '',
              reportNo: billDetail.billNo || '',
              entryDate: billDetail.billedAt ? formatShortDate(billDetail.billedAt) : '',
              refBy: patient.refDoctor || (billDetail as any).refDoctor || 'Dr. Self',
              patientId: patient.patientId || '',
              tests: multiTests,
            });
            setPreviewLetterhead(await buildLetterheadPreviewData(billDetail, allItems, multiTests, siteSettings, user));
          } else {
            // Single-item preview — build template data from ALL items in the bill
            const allItems = billDetail.items.filter((i: any) => i.status !== 'pending' && i.status !== 'cancelled');
            if (allItems.length > 1) {
              // Build combined template data from all items
              const patient = billDetail.patient || {};
              const patientSex = (patient.sex || '').toLowerCase();
              const combinedTables: string[] = [];
              const combinedCFs: any[] = [];
              for (const it of allItems) {
                const itVals: Record<string, string> = {};
                const itRems: Record<string, string> = {};
                if (it.specimen?.testResults?.[0]?.parameterResults) {
                  for (const pr of it.specimen.testResults[0].parameterResults) {
                    itVals[pr.parameterId] = pr.value || '';
                    itRems[pr.parameterId] = pr.remarks || '';
                  }
                }
                const tsv = buildResultsTableTSV(
                  selectApplicableParameters(it.test?.parameters || [], {
                    sex: patient.sex || '',
                    age: Number(patient.age) || 0,
                    ageUnit: patient.ageUnit || 'YRS',
                  }),
                  itVals, itRems, patientSex, methods, it.test?.methodId || '',
                );
                if (tsv) combinedTables.push(`${it.test?.name || 'Test'}\n${tsv}`);
                if (it.specimen?.testResults?.[0]?.cultureFindings) {
                  combinedCFs.push(...it.specimen.testResults[0].cultureFindings);
                }
              }
              const combinedTsv = combinedTables.join('\n\n');
              const combinedAst = buildCultureAstString(combinedCFs, antibiotics, Object.values(organisms).map((n: string) => ({ id: n, name: n, code: '' })));
              const astTable = JSON.stringify(buildCultureAstData(combinedCFs, antibiotics, Object.values(organisms).map((n: string) => ({ id: n, name: n, code: '' }))));
              setReportData({
                ...buildReportData(billDetail, fullItem, values, remarks, deptSignatures, siteSettings),
                resultsTable: combinedTsv,
                cultureAst: combinedAst,
                cultureAstTable: astTable,
                resultsChart: '[]',
              });
            } else {
              setReportData(buildReportData(billDetail, fullItem, values, remarks, deptSignatures, siteSettings));
            }
            // Build per-item values/remarks map for ALL items in the bill
            const allValues: Record<string, Record<string, string>> = {};
            const allRemarks: Record<string, Record<string, string>> = {};
            for (const it of allItems) {
              const v: Record<string, string> = {};
              const r: Record<string, string> = {};
              if (it.specimen?.testResults?.[0]?.parameterResults) {
                for (const pr of it.specimen.testResults[0].parameterResults) {
                  v[pr.parameterId] = pr.value || '';
                  r[pr.parameterId] = pr.remarks || '';
                }
              }
              allValues[it.id] = v;
              allRemarks[it.id] = r;
            }
            // If the selected item is not in allItems (shouldn't happen), add it
            if (!allValues[fullItem.id]) {
              allItems.push(fullItem);
              allValues[fullItem.id] = values;
              allRemarks[fullItem.id] = remarks;
            }
            const reportObj = buildReportObject(billDetail, allItems, allValues, allRemarks, methods);
            setPreviewReport(reportObj);
            setPreviewLetterhead(await buildLetterheadPreviewData(billDetail, allItems, reportObj.tests, siteSettings, user));
          }
        } catch { /* ignore */ }
      }

      // Pre-fill email field for email_report dialog
      if (type === 'email_report') {
        const patientEmail = (billDetail as any).patient?.email || '';
        setEmailTo(patientEmail);
        setEmailWithHeader(true);
      }

      setDialogType(type);
      setCancelReason('');
      setRefundAmount('');
    } catch (err: any) {
      setError(err.message || 'Failed to load item details');
    } finally {
      setActionLoading(false);
    }
  }, [selectedTests, bills, buildReportData, methods, antibiotics, organisms, user]);

  const closeDialog = useCallback(() => {
    setDialogType(null);
    setDialogItem(null);
    setDialogBill(null);
    setResultValues({});
    setResultRemarks({});
    setStatusHistory([]);
    setCancelReason('');
    setRefundAmount('');
    setCultureFindings([]);
    batchQueueRef.current = [];
    batchIndexRef.current = 0;
    setEditItems([]);
    setEditValues({});
    setEditRemarks({});
    setEditCultureFindings({});
    setEmailTo('');
    setEmailWithHeader(true);
    setPreviewLetterhead(null);
    setReportData({});
    setPreviewReport(null);
  }, []);

  /** Selected paper size — used by the preview box, the print @page rule and
      the compact half-page header CSS. */
  const effectivePrintPageSize: 'full' | 'half' = printPageSize;

  /** Lab-configured page layout (margins + no-header gap). Read once per
      render; cheap because it's a localStorage-backed getter. */
  const reportPageSettings = getReportPageSettings();

  /** Blank space reserved where the pre-printed letterhead sits on physical
      stationery when printing "Without Header". Sized from
      Settings → Print Settings (fallbacks: A4 110px, half page 40px). */
  const noHeaderGapPx = printHeader
    ? 0
    : effectivePrintPageSize === 'half'
      ? reportPageSettings.noHeaderGapHalfPx
      : reportPageSettings.noHeaderGapPx;

  /** Blank space above the signature block for handwritten comments/endnotes
      (Settings → Print Settings). Smaller on compact half-page sheets. */
  const signatureGapPx = Math.max(
    0,
    effectivePrintPageSize === 'half'
      ? Math.round((reportPageSettings.signatureGapPx || 0) * 0.5)
      : reportPageSettings.signatureGapPx || 0,
  );

  /** Lab-wide print settings — drives which columns appear on the report sheet. */
  const reportColumnProps = {
    showFlags: printSettings.showFlags !== false,
    showUnit: printSettings.showUnit !== false,
    showRefRange: printSettings.showRefRange !== false,
    showMethod: printSettings.showMethod !== false,
    showSerialNum: printSettings.showSerialNum === true,
  };

  /** Print the report via the hidden #report-print-area at the selected paper size.
      Runs a server-side print-rule check + dispatch-on-print first (same rules as
      Save As PDF) so a below-minimum report can never reach the printer. */
  const handlePrintReport = useCallback(async () => {
    if (!dialogBill) return;
    setActionLoading(true);
    try {
      const billItemIds = (dialogBill.items || [])
        .filter((i: any) => i.status !== 'pending' && i.status !== 'cancelled')
        .map((i: any) => i.id);
      // Server-side enforcement (non-bypassable): throws if any item is below
      // the configured minimum print status; dispatches when the rule is on.
      await registerReportPrint(billItemIds);
    } catch (err: any) {
      setActionLoading(false);
      setError(
        err?.response?.data?.message ||
          'Print blocked: report status does not meet the required minimum. Please verify/authorize the test first.',
      );
      return;
    }
    setActionLoading(false);

    // Inject the matching @page rule so the report prints on the selected size
    // (full A4 or half page ≈ A5 landscape). Cleaned up after the print dialog closes.
    const existing = document.getElementById('report-print-page-size');
    if (existing) existing.remove();
    const style = document.createElement('style');
    style.id = 'report-print-page-size';
    style.textContent = buildPrintPageRule(effectivePrintPageSize, reportPageSettings);
    document.head.appendChild(style);
    window.print();
    window.addEventListener('afterprint', () => {
      style.remove();
      // Dispatch-on-print may have moved the report to DISPATCHED — refresh so
      // the status badges reflect the server state.
      refreshAfterSave();
    }, { once: true });
  }, [effectivePrintPageSize, reportPageSettings, dialogBill, refreshAfterSave]);

  const handleValueChange = useCallback((paramId: string, value: string) => {
    setResultValues(prev => ({ ...prev, [paramId]: value }));
  }, []);

  const handleRemarksChange = useCallback((paramId: string, value: string) => {
    setResultRemarks(prev => ({ ...prev, [paramId]: value }));
  }, []);

  // ── Multi-Item Edit Handlers ────────────────────────────────
  const handleEditValueChange = useCallback((itemId: string, paramId: string, value: string) => {
    setEditValues(prev => ({
      ...prev,
      [itemId]: { ...(prev[itemId] || {}), [paramId]: value },
    }));
  }, []);

  const handleEditRemarksChange = useCallback((itemId: string, paramId: string, value: string) => {
    setEditRemarks(prev => ({
      ...prev,
      [itemId]: { ...(prev[itemId] || {}), [paramId]: value },
    }));
  }, []);


  const handleEditUpdateOrgField = useCallback((itemId: string, cfKey: string, field: string, value: string) => {
    setEditCultureFindings(prev => ({
      ...prev,
      [itemId]: (prev[itemId] || []).map(cf =>
        cf._key === cfKey ? { ...cf, [field]: value } : cf
      ),
    }));
  }, []);

  const handleEditRemoveOrganism = useCallback((itemId: string, cfKey: string) => {
    setEditCultureFindings(prev => ({
      ...prev,
      [itemId]: (prev[itemId] || []).filter(cf => cf._key !== cfKey),
    }));
  }, []);

  const handleEditInitAstResults = useCallback((itemId: string, cfKey: string) => {
    setEditCultureFindings(prev => ({
      ...prev,
      [itemId]: (prev[itemId] || []).map(cf => {
        if (cf._key !== cfKey) return cf;
        if (cf.astResults && cf.astResults.length > 0) return cf;
        const astList = Object.values(antibiotics).map((ab: any) => ({
          _key: Math.random().toString(36).slice(2, 9),
          antibioticId: ab.id,
          susceptibility: 'SENSITIVE',
          micValue: '',
        }));
        return { ...cf, astResults: astList };
      }),
    }));
  }, [antibiotics]);

  const handleEditUpdateAst = useCallback((itemId: string, cfKey: string, astKey: string, field: string, value: string) => {
    setEditCultureFindings(prev => ({
      ...prev,
      [itemId]: (prev[itemId] || []).map(cf => {
        if (cf._key !== cfKey) return cf;
        return {
          ...cf,
          astResults: (cf.astResults || []).map((ast: any) =>
            ast._key === astKey ? { ...ast, [field]: value } : ast
          ),
        };
      }),
    }));
  }, []);

  // ── Culture Finding Handlers ──────────────────────────────────

  const handleAddOrganism = useCallback(() => {
    setCultureFindings(prev => [...prev, {
      _key: Math.random().toString(36).slice(2, 9),
      organismId: '',
      growth: '',
      colonyCount: '',
      remarks: '',
      astResults: [],
    }]);
  }, []);

  const handleUpdateOrganism = useCallback((key: string, field: string, value: string) => {
    setCultureFindings(prev => prev.map(cf =>
      cf._key === key ? { ...cf, [field]: value } : cf
    ));
  }, []);

  const handleRemoveOrganism = useCallback((key: string) => {
    setCultureFindings(prev => prev.filter(cf => cf._key !== key));
  }, []);

  const handleUpdateAstResult = useCallback((cfKey: string, astKey: string, field: string, value: string) => {
    setCultureFindings(prev => prev.map(cf => {
      if (cf._key !== cfKey) return cf;
      return {
        ...cf,
        astResults: (cf.astResults || []).map((ast: any) =>
          ast._key === astKey ? { ...ast, [field]: value } : ast
        ),
      };
    }));
  }, []);

  const handleInitAstResults = useCallback((cfKey: string) => {
    // Initialize AST results from all configured antibiotics
    setCultureFindings(prev => prev.map(cf => {
      if (cf._key !== cfKey) return cf;
      if (cf.astResults && cf.astResults.length > 0) return cf; // Already have AST results
      const astList = Object.values(antibiotics).map((ab: any) => ({
        _key: Math.random().toString(36).slice(2, 9),
        antibioticId: ab.id,
        susceptibility: 'SENSITIVE',
        micValue: '',
      }));
      return { ...cf, astResults: astList };
    }));
  }, [antibiotics]);

  // (buildReportData moved above openDialog to avoid TDZ reference error)

  // ── Action Handlers ────────────────────────────────────────────

  const handleVerify = useCallback(async () => {
    const selectedIds = Array.from(selectedTests);
    if (selectedIds.length === 0) {
      setError('Please select tests to verify');
      return;
    }

    setActionLoading(true);
    let successCount = 0;
    let failCount = 0;

    for (const id of selectedIds) {
      try {
        const bill = bills.find(b => b.items.some(i => i.id === id));
        if (!bill) { failCount++; continue; }
        const billDetail = await getBill(bill.id);
        const fullItem = billDetail.items.find((i: any) => i.id === id);
        if (!fullItem) { failCount++; continue; }
        // Defense in depth: skip items that can no longer be verified
        // (e.g. already authorized) so one item can't fail the whole batch.
        if (!canTransition(fullItem.status, 'verified')) { failCount++; continue; }

        const pat = (billDetail.patient || {}) as any;
        const params = selectApplicableParameters<TestParameter>(fullItem.test?.parameters || [], {
          sex: pat.sex || '', age: Number(pat.age) || 0, ageUnit: pat.ageUnit || 'YRS',
        });
        const prsAny = fullItem.specimen?.testResults?.[0]?.parameterResults || [];
        const prs = (prsAny as Array<{ parameterId: string; value: string | null; remarks: string | null }>) || [];
        const results = params
          .filter((p: TestParameter) => !p.isHeading)
          .map((p: TestParameter) => {
            const existingPr = prs.find((pr) => pr.parameterId === p.id);
            return {
              parameterId: p.id,
              value: existingPr?.value || '',
              isAbnormal: false,
              remarks: existingPr?.remarks || null,
            };
          });

        await upsertResult(id, {
          status: 'verified',
          results,
          performedBy: user?.name || 'System',
        });
        successCount++;
      } catch {
        failCount++;
      }
    }

    await refreshAfterSave();
    setActionLoading(false);
    if (successCount > 0) setSuccessMsg(`${successCount} test(s) verified successfully${failCount > 0 ? ` (${failCount} failed)` : ''}`);
    if (failCount > 0 && successCount === 0) setError(`Failed to verify ${failCount} test(s)`);
    setSelectedTests(new Set());
  }, [selectedTests, bills, user, canTransition]);

  const handleDispatch = useCallback(async () => {
    const selectedIds = Array.from(selectedTests);
    if (selectedIds.length === 0) {
      setError('Please select tests to dispatch');
      return;
    }

    setActionLoading(true);
    let successCount = 0;
    let failCount = 0;

    for (const id of selectedIds) {
      try {
        const bill = bills.find(b => b.items.some(i => i.id === id));
        if (!bill) { failCount++; continue; }
        const billDetail = await getBill(bill.id);
        const fullItem = billDetail.items.find((i: any) => i.id === id);
        if (!fullItem) { failCount++; continue; }
        // Defense in depth: skip items that can no longer be dispatched
        // (e.g. still verifying) so one item can't fail the whole batch.
        if (!canTransition(fullItem.status, 'dispatched')) { failCount++; continue; }

        const pat = (billDetail.patient || {}) as any;
        const params = selectApplicableParameters<TestParameter>(fullItem.test?.parameters || [], {
          sex: pat.sex || '', age: Number(pat.age) || 0, ageUnit: pat.ageUnit || 'YRS',
        });
        const prsAny = fullItem.specimen?.testResults?.[0]?.parameterResults || [];
        const prs = (prsAny as Array<{ parameterId: string; value: string | null; remarks: string | null }>) || [];
        const results = params
          .filter((p: TestParameter) => !p.isHeading)
          .map((p: TestParameter) => {
            const existingPr = prs.find((pr) => pr.parameterId === p.id);
            return {
              parameterId: p.id,
              value: existingPr?.value || '',
              isAbnormal: false,
              remarks: existingPr?.remarks || null,
            };
          });

        await upsertResult(id, {
          status: 'dispatched',
          results,
          performedBy: user?.name || 'System',
        });
        successCount++;
      } catch {
        failCount++;
      }
    }

    await refreshAfterSave();
    setActionLoading(false);
    if (successCount > 0) setSuccessMsg(`${successCount} test(s) dispatched successfully${failCount > 0 ? ` (${failCount} failed)` : ''}`);
    if (failCount > 0 && successCount === 0) setError(`Failed to dispatch ${failCount} test(s)`);
    setSelectedTests(new Set());
  }, [selectedTests, bills, user, refreshAfterSave, canTransition]);

  const handleCancelTest = useCallback(async () => {
    if (!dialogItem || !cancelReason.trim()) return;
    setActionLoading(true);
    try {
      await cancelBillItem(
        dialogItem.id,
        cancelReason.trim(),
        user?.name || 'System',
        parseFloat(refundAmount) || 0,
      );
      await refreshAfterSave();
      closeDialog();
      setSuccessMsg(`Test cancelled${parseFloat(refundAmount) ? ' with refund' : ''}`);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to cancel test');
    } finally {
      setActionLoading(false);
    }
  }, [dialogItem, cancelReason, refundAmount, user, refreshAfterSave, closeDialog]);

  const handleReopenItem = useCallback(async () => {
    if (!dialogItem) return;
    setActionLoading(true);
    try {
      await reopenResult(dialogItem.id);
      await refreshAfterSave();
      closeDialog();
      setSuccessMsg('Report reopened for editing. It must pass verification and authorization again.');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to reopen the report. Please try again.');
    } finally {
      setActionLoading(false);
    }
  }, [dialogItem, refreshAfterSave, closeDialog]);

  const handleSaveResult = useCallback(async (targetStatus: string) => {
    setActionLoading(true);
    try {
      // Multi-item edit: save ALL items at once
      if (editItems.length > 0) {
        // Skip items that cannot move to the target status (e.g. a DISPATCHED
        // report cannot be re-authorized) — save the rest instead of failing
        // the whole batch. The backend enforces this too.
        const eligible = editItems.filter(item => canTransition(item.status, targetStatus));
        const skippedCount = editItems.length - eligible.length;
        if (eligible.length === 0) {
          setActionLoading(false);
          setError(`None of the selected tests can move to "${STATUS_CONFIG[targetStatus]?.label || targetStatus}" status — they are not eligible for this status change.`);
          return;
        }
        const savePromises = eligible.map(async (item) => {
          const params = selectApplicableParameters(item.test?.parameters || [], dialogPatientCtx());
          const itemCFs = editCultureFindings[item.id] || [];
          const payload: any = {
            status: targetStatus,
            results: params
              .filter((p: TestParameter) => !p.isHeading)
              .map((p: TestParameter) => ({
                parameterId: p.id,
                value: editValues[item.id]?.[p.id] || '',
                isAbnormal: ['high', 'low', 'critical_high', 'critical_low'].includes(
                  getFlagLevel(editValues[item.id]?.[p.id] || '', p.referenceRange)
                ),
                remarks: editRemarks[item.id]?.[p.id] || null,
              })),
            performedBy: user?.name || 'System',
          };
          if (itemCFs.length > 0) {
            payload.cultureFindings = itemCFs.map((cf: any) => ({
              organismId: cf.organismId,
              growth: cf.growth || null,
              colonyCount: cf.colonyCount || null,
              remarks: cf.remarks || null,
              astResults: (cf.astResults || []).map((ast: any) => ({
                antibioticId: ast.antibioticId,
                susceptibility: ast.susceptibility,
                micValue: ast.micValue || null,
              })),
            }));
          }
          await upsertResult(item.id, payload);
        });

        await Promise.all(savePromises);
        await refreshAfterSave();
        setSuccessMsg(`${eligible.length} test${eligible.length > 1 ? 's' : ''} saved as "${STATUS_CONFIG[targetStatus]?.label || targetStatus}"${skippedCount > 0 ? ` (${skippedCount} skipped — cannot move to this status)` : ''}`);
        closeDialog();
        return;
      }

      // Single-item save (preview, cancel, etc.)
      if (!dialogItem) return;
      const params = selectApplicableParameters(dialogItem.test?.parameters || [], dialogPatientCtx());
      const payload: any = {
        status: targetStatus,
        results: params
          .filter((p: TestParameter) => !p.isHeading)
          .map((p: TestParameter) => ({
            parameterId: p.id,
            value: resultValues[p.id] || '',
            isAbnormal: ['high', 'low', 'critical_high', 'critical_low'].includes(getFlagLevel(resultValues[p.id] || '', p.referenceRange)),
            remarks: resultRemarks[p.id] || null,
          })),
        performedBy: user?.name || 'System',
      };
      if (cultureFindings.length > 0) {
        payload.cultureFindings = cultureFindings.map((cf: any) => ({
          organismId: cf.organismId,
          growth: cf.growth || null,
          colonyCount: cf.colonyCount || null,
          remarks: cf.remarks || null,
          astResults: (cf.astResults || []).map((ast: any) => ({
            antibioticId: ast.antibioticId,
            susceptibility: ast.susceptibility,
            micValue: ast.micValue || null,
          })),
        }));
      }
      await upsertResult(dialogItem.id, payload);
      await refreshAfterSave();
      closeDialog();
      setSuccessMsg(`Test saved as "${STATUS_CONFIG[targetStatus]?.label || targetStatus}"`);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save result');
    } finally {
      setActionLoading(false);
    }
  }, [editItems, editValues, editRemarks, editCultureFindings, dialogItem, resultValues, resultRemarks, cultureFindings, user, refreshAfterSave, closeDialog, canTransition]);

  // ── Action Button Dispatcher ──────────────────────────────────

  const handleActionButton = useCallback(async (key: string) => {
    // Require at least one selected test for most actions
    if (['preview', 'edit', 'verify', 'authorize', 'dispatch', 'cancel', 'detail', 'pdf', 'special_cancel', 'email', 'sms', 'print', 'reopen'].includes(key) && selectedTests.size === 0) {
      setError('Please select at least one test from the table');
      return;
    }

    // For multi-select batch actions, all selected tests must have the same status
    if (selectedTests.size > 1 && ['preview', 'edit', 'verify', 'authorize', 'dispatch', 'reopen'].includes(key)) {
      const selectedStatuses = new Set<string>();
      for (const bill of bills) {
        for (const item of bill.items) {
          if (selectedTests.has(item.id)) {
            selectedStatuses.add(item.status);
          }
        }
      }
      if (selectedStatuses.size > 1) {
        const labels = Array.from(selectedStatuses).map(s => STATUS_CONFIG[s]?.label || s).join(', ');
        setError(`Cannot ${key}: selected tests have different statuses (${labels}). All tests must be at the same workflow stage.`);
        return;
      }
    }

    switch (key) {
      case 'preview':
        await openDialog('preview');
        break;
      case 'edit':
        await openDialog('edit');
        break;
      case 'verify': {
        // Only entered results can be verified — an already-AUTHORIZED (or
        // later) report cannot be re-verified (backward transition).
        let blockedStatuses: string[] = [];
        for (const bill of bills) {
          for (const item of bill.items) {
            if (selectedTests.has(item.id) && !canTransition(item.status, 'verified')) {
              blockedStatuses.push(item.status);
            }
          }
        }
        if (blockedStatuses.length > 0) {
          const labels = Array.from(new Set(blockedStatuses))
            .map(s => STATUS_CONFIG[s]?.label || s)
            .join(', ');
          setError(`Cannot verify: one or more selected tests are not eligible ("${labels}"). Only entered results can be verified — authorized reports cannot be re-verified.`);
          return;
        }
        setDialogType('confirm_verify');
        break;
      }
      case 'cancel':
        await openDialog('cancel');
        break;
      case 'detail':
        await openDialog('service_detail');
        break;
      case 'authorize': {
        // Only verified results can be authorized — a DISPATCHED (or already
        // authorized) report cannot be re-authorized (backward transition).
        let blockedStatuses: string[] = [];
        for (const bill of bills) {
          for (const item of bill.items) {
            if (selectedTests.has(item.id) && !canTransition(item.status, 'authorized')) {
              blockedStatuses.push(item.status);
            }
          }
        }
        if (blockedStatuses.length > 0) {
          const labels = Array.from(new Set(blockedStatuses))
            .map(s => STATUS_CONFIG[s]?.label || s)
            .join(', ');
          setError(`Cannot authorize: one or more selected tests are not eligible ("${labels}"). Only verified results can be authorized — dispatched reports cannot be re-authorized.`);
          return;
        }
        await openDialog('edit');
        break;
      }
      case 'dispatch': {
        // Only authorized results can be dispatched (already-dispatched reports
        // may be re-dispatched). A report below authorization cannot jump ahead.
        const blockedStatuses: string[] = [];
        for (const bill of bills) {
          for (const item of bill.items) {
            if (selectedTests.has(item.id) && !canTransition(item.status, 'dispatched')) {
              blockedStatuses.push(item.status);
            }
          }
        }
        if (blockedStatuses.length > 0) {
          const labels = Array.from(new Set(blockedStatuses))
            .map(s => STATUS_CONFIG[s]?.label || s)
            .join(', ');
          setError(`Cannot dispatch: one or more selected tests are not eligible ("${labels}"). Only authorized results can be dispatched.`);
          return;
        }
        setDialogType('confirm_dispatch');
        break;
      }
      case 'pdf':
        await openDialog('save_pdf');
        break;
      case 'special_cancel':
        await openDialog('special_cancel');
        break;
      case 'print': {
        const printSettings = loadPrintSettings();
        const minStatus = printSettings.minPrintStatus || 'verified';

        // Priority map to compare statuses
        const priorityMap: Record<string, number> = {
          'result_entered': 1, 'completed': 1,
          'verified': 2, 'authorized': 3, 'dispatched': 4,
          'pending': 0, 'collected': 0, 'cancelled': -1,
        };
        const minPriority = priorityMap[minStatus] || 2;

        // Check if selected items meet the minimum status requirement
        let canPrint = true;
        let lowestStatus = '';
        for (const bill of bills) {
          for (const item of bill.items) {
            if (selectedTests.has(item.id)) {
              const itemPriority = priorityMap[item.status] ?? 0;
              if (itemPriority < minPriority) {
                canPrint = false;
                if (!lowestStatus || itemPriority < (priorityMap[lowestStatus] ?? 0)) {
                  lowestStatus = item.status;
                }
              }
            }
          }
        }

        if (!canPrint) {
          const statusLabel = STATUS_CONFIG[lowestStatus]?.label || lowestStatus;
          const minLabel = STATUS_CONFIG[minStatus]?.label || minStatus;
          setError(`Cannot print: report status "${statusLabel}" is below the required minimum "${minLabel}". Please verify/authorize the test first.`);
          return;
        }

        // Printing dispatches the report (print and dispatch are the same action)
        setActionLoading(true);
        try {
          const selectedIds = Array.from(selectedTests);
            for (const id of selectedIds) {
              const bill = bills.find(b => b.items.some(i => i.id === id));
              if (!bill) continue;
              const billDetail = await getBill(bill.id);
              const fullItem = billDetail.items.find((i: any) => i.id === id);
              if (!fullItem) continue;

              const pat = (billDetail.patient || {}) as any;
              const params = selectApplicableParameters(fullItem.test?.parameters || [], {
                sex: pat.sex || '', age: Number(pat.age) || 0, ageUnit: pat.ageUnit || 'YRS',
              });
              const prs = fullItem.specimen?.testResults?.[0]?.parameterResults || [];
              const results = params
                .filter((p: any) => !p.isHeading)
                .map((p: any) => ({
                  parameterId: p.id,
                  value: prs.find((pr: any) => pr.parameterId === p.id)?.value || '',
                  isAbnormal: false,
                  remarks: prs.find((pr: any) => pr.parameterId === p.id)?.remarks || null,
                }));

              await upsertResult(id, {
                status: 'dispatched',
                results,
                performedBy: user?.name || 'System',
              });
            }
            await refreshAfterSave();
          } catch {
            setError('Failed to dispatch the report. Please try again.');
            return;
        } finally {
          setActionLoading(false);
        }

        await openDialog('print');
        break;
      }
      case 'email':
        // Open email dialog — pre-fill with patient's email from the selected item's bill
        await openDialog('email_report');
        break;
      case 'sms':
        setSuccessMsg('📱 SMS functionality coming soon');
        break;
      case 'reopen': {
        // Supervisor override: only verified, authorized or dispatched reports can be reopened.
        let blockedStatuses: string[] = [];
        let ids: string[] = [];
        for (const bill of bills) {
          for (const item of bill.items) {
            if (selectedTests.has(item.id)) {
              ids.push(item.id);
              if (!['verified', 'authorized', 'dispatched'].includes(item.status)) {
                blockedStatuses.push(item.status);
              }
            }
          }
        }
        if (blockedStatuses.length > 0) {
          const labels = Array.from(new Set(blockedStatuses))
            .map(s => STATUS_CONFIG[s]?.label || s)
            .join(', ');
          setError(`Cannot reopen: one or more selected tests are not eligible ("${labels}"). Only verified, authorized or dispatched reports can be reopened for editing.`);
          return;
        }
        if (ids.length === 0) return;
        setActionLoading(true);
        try {
          let reopened = 0;
          for (const id of ids) {
            await reopenResult(id);
            reopened++;
          }
          await refreshAfterSave();
          setSelectedTests(new Set());
          setSuccessMsg(`${reopened} report(s) reopened for editing. It must pass verification and authorization again.`);
        } catch (err: any) {
          setError(err.response?.data?.message || 'Failed to reopen the report. Please try again.');
        } finally {
          setActionLoading(false);
        }
        break;
      }
      default:
        break;
    }
  }, [selectedTests, openDialog, bills, refreshAfterSave, canTransition]);

  // ── Status Color Helper ────────────────────────────────────────

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'result_entered': case 'completed': return { text: '#DC2626', dot: '#DC2626', bg: '#FEF2F2', label: 'Findings Completed' };
      case 'dispatched': return { text: '#EA580C', dot: '#EA580C', bg: '#FFF7ED', label: 'Dispatched' };
      case 'verified': return { text: '#16A34A', dot: '#16A34A', bg: '#F0FDF4', label: 'Verified' };
      case 'authorized': return { text: '#6D28D9', dot: '#8B5CF6', bg: '#F5F3FF', label: 'Authorized' };
      case 'cancelled': return { text: '#7C3AED', dot: '#7C3AED', bg: '#F5F3FF', label: 'Cancelled' };
      case 'collected': return { text: '#2563EB', dot: '#2563EB', bg: '#EFF6FF', label: 'Sample Collected' };
      case 'pending': return { text: '#92400E', dot: '#F59E0B', bg: '#FFFBEB', label: 'Pending' };
      default: return { text: '#6B7280', dot: '#6B7280', bg: '#F3F4F6', label: status };
    }
  };

  // ── Styles ─────────────────────────────────────────────────────

  const actionBtnSx = (color: string) => ({
    textTransform: 'none' as const, fontWeight: 600, fontSize: '0.625rem',
    borderRadius: 1, px: 0.75, py: 0.25, minWidth: 0, lineHeight: 1.5,
    border: '1px solid', borderColor: isDark ? `${color}40` : `${color}30`,
    color: isDark ? color : color,
    bgcolor: isDark ? `${color}08` : `${color}06`,
    '&:hover': {
      bgcolor: isDark ? `${color}18` : `${color}12`,
      borderColor: isDark ? color : color,
    },
    transition: 'all 0.1s ease',
  });

  const thSx = {
    fontWeight: 700, fontSize: '0.58rem', textTransform: 'uppercase' as const,
    letterSpacing: '0.02em', color: theme.palette.text.secondary,
    bgcolor: isDark ? theme.palette.background.default : '#F8FAFC',
    borderBottom: '1.5px solid', borderBottomColor: theme.palette.primary.main,
    py: 0.28, px: 0.5, whiteSpace: 'nowrap' as const,
  };

  const tdSx = {
    py: 0.32, px: 0.6, fontSize: '0.65rem',
    borderBottom: '1px solid', borderColor: isDark ? theme.palette.divider : '#F1F5F9',
  };

  // ── Status Badge ───────────────────────────────────────────────

  const StatusBadge = useCallback(({ status, size = 'small' }: { status: string; size?: 'small' | 'medium' }) => {
    const cfg = STATUS_CONFIG[status] || { label: status, color: '#475569', bg: '#F1F5F9', dot: '#94A3B8' };
    return (
      <Box sx={{
        display: 'inline-flex', alignItems: 'center', gap: 0.5,
        px: size === 'small' ? 0.75 : 1, py: size === 'small' ? 0.15 : 0.3,
        borderRadius: 0.75, bgcolor: cfg.bg, color: cfg.color,
        fontSize: size === 'small' ? '0.625rem' : '0.6875rem',
        fontWeight: 600, whiteSpace: 'nowrap' as const,
      }}>
        <Box sx={{ width: 5, height: 5, borderRadius: '50%', bgcolor: cfg.dot, flexShrink: 0 }} />
        {cfg.label}
      </Box>
    );
  }, []);

  // ── Render ─────────────────────────────────────────────────────

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, height: '100%' }}>      {/* ═══════════════════ FILTER PANEL ══════════════════════ */}
      <Card variant="outlined" sx={{ borderRadius: 1.25, flexShrink: 0, overflow: 'hidden' }}>
        <CardContent sx={{ p: 0.5, '&:last-child': { pb: 0.5 }, display: 'flex', flexDirection: 'column', gap: 0.25 }}>
          {/* Row 1 — Search | Date */}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, alignItems: 'stretch' }}>
            {/* ── SEARCH ZONE ── */}
            <FilterZone
              icon={<PersonSearchIcon sx={{ fontSize: 13, color: theme.palette.primary.main }} />}
              label="Search"
              active={searchZoneActive}
              minWidth={460}
              flex={1.6}
            >
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, alignItems: 'center' }}>
                <TextField size="small" placeholder="Patient..." value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  slotProps={{ input: { startAdornment: <InputAdornment position="start"><PersonSearchIcon sx={{ fontSize: 14, color: theme.palette.text.disabled }} /></InputAdornment> } }}
                  sx={{ flex: '1 1 150px', minWidth: 140, '& .MuiOutlinedInput-root': { borderRadius: 1, fontSize: '0.6875rem', bgcolor: isDark ? theme.palette.background.default : '#FFFFFF' } }} />

                <TextField size="small" placeholder="Bill No..." value={billNoSearch}
                  onChange={(e) => setBillNoSearch(e.target.value)}
                  slotProps={{ input: { startAdornment: <InputAdornment position="start"><ReceiptLongIcon sx={{ fontSize: 14, color: theme.palette.text.disabled }} /></InputAdornment> } }}
                  sx={{ flex: '1 1 130px', minWidth: 120, '& .MuiOutlinedInput-root': { borderRadius: 1, fontSize: '0.6875rem', bgcolor: isDark ? theme.palette.background.default : '#FFFFFF' } }} />

                <FormControl size="small" sx={{ flex: '1 1 160px', minWidth: 150, '& .MuiOutlinedInput-root': { borderRadius: 1, fontSize: '0.6875rem', bgcolor: isDark ? theme.palette.background.default : '#FFFFFF' } }}>
                  <Select
                    value={clientFilter}
                    onChange={(e) => setClientFilter(e.target.value as string)}
                    displayEmpty
                    renderValue={(v) => v
                      ? clients.find((c) => c.id === v)?.name || ''
                      : <Typography component="span" sx={{ color: theme.palette.text.disabled, fontSize: '0.6875rem' }}>All Clients</Typography>}
                  >
                    <MenuItem value=""><em>All Clients</em></MenuItem>
                    {clients.filter((c) => c.isActive !== false).map((c) => (
                      <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <TextField size="small" placeholder="Search tests..." value={textSearch}
                  onChange={(e) => setTextSearch(e.target.value)}
                  slotProps={{ input: { startAdornment: <InputAdornment position="start"><ScienceIcon sx={{ fontSize: 14, color: theme.palette.text.disabled }} /></InputAdornment> } }}
                  sx={{ flex: '1 1 150px', minWidth: 140, '& .MuiOutlinedInput-root': { borderRadius: 1, fontSize: '0.6875rem', bgcolor: isDark ? theme.palette.background.default : '#FFFFFF' } }} />

                <FormControlLabel
                  label={<Typography variant="caption" sx={{ fontSize: '0.5625rem', fontWeight: 500 }}>Lab No</Typography>}
                  control={<Checkbox size="small" checked={searchByLabNo} onChange={(e) => setSearchByLabNo(e.target.checked)} sx={{ '&.Mui-checked': { color: theme.palette.primary.main }, p: 0.1 }} />}
                  sx={{ m: 0 }} />
              </Box>
            </FilterZone>

            {/* ── DATE ZONE ── */}
            <FilterZone
              icon={<CalendarMonthIcon sx={{ fontSize: 13, color: theme.palette.primary.main }} />}
              label="Date Range"
              active={dateZoneActive}
              minWidth={400}
              flex={1}
            >
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, alignItems: 'center' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4, flex: '1 1 170px', minWidth: 155 }}>
                  <Typography variant="caption" sx={{ fontWeight: 600, color: theme.palette.text.secondary, fontSize: '0.625rem', whiteSpace: 'nowrap' }}>From</Typography>
                  <Box sx={{ flex: 1, minWidth: 130 }}><NepaliDatePicker value={fromDate} onChange={setFromDate} size="small" fullWidth /></Box>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4, flex: '1 1 170px', minWidth: 155 }}>
                  <Typography variant="caption" sx={{ fontWeight: 600, color: theme.palette.text.secondary, fontSize: '0.625rem', whiteSpace: 'nowrap' }}>To</Typography>
                  <Box sx={{ flex: 1, minWidth: 130 }}><NepaliDatePicker value={toDate} onChange={setToDate} size="small" fullWidth /></Box>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4 }}>
                  <Typography variant="caption" sx={{ fontWeight: 600, color: theme.palette.text.secondary, fontSize: '0.625rem', whiteSpace: 'nowrap' }}>Days back</Typography>
                  <TextField
                    type="number" size="small" value={daysBack}
                    onChange={(e) => handleDaysBackChange(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }}
                    onFocus={(e) => e.target.select()}
                    slotProps={{ htmlInput: { min: 0, max: 365, style: { textAlign: 'center' } } }}
                    sx={{
                      width: 84,
                      flexShrink: 0,
                      '& .MuiOutlinedInput-root': { borderRadius: 1.25, fontSize: '0.6875rem', bgcolor: isDark ? theme.palette.background.default : '#FFFFFF' },
                      '& input[type="number"]::-webkit-outer-spin-button, & input[type="number"]::-webkit-inner-spin-button': { WebkitAppearance: 'none', margin: 0 },
                      '& input[type="number"]': { MozAppearance: 'textfield' },
                    }}
                  />
                </Box>
              </Box>
            </FilterZone>
          </Box>

          {/* Row 2 — Status | Departments */}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, alignItems: 'stretch' }}>
            {/* ── STATUS ZONE ── */}
            <FilterZone
              icon={<TrafficIcon sx={{ fontSize: 13, color: theme.palette.primary.main }} />}
              label="Status"
              active={statusFilter !== 'all'}
              minWidth={340}
              flex={1.1}
            >
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.05, alignItems: 'center' }}>
                <RadioGroup
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  sx={{ display: 'contents' }}
                >
                  {STATUS_FILTERS.map((sf) => (
                    <FormControlLabel
                      key={sf.value}
                      value={sf.value}
                      label={<Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
                        <Box sx={{ width: 5, height: 5, borderRadius: '50%', bgcolor: getStatusDot(sf.value), flexShrink: 0 }} />
                        {sf.label}
                      </Box>}
                      control={<Radio size="small" sx={{ p: 0, '&.Mui-checked': { color: theme.palette.primary.main } }} />}
                      sx={{ m: 0, mr: 0.15, '& .MuiFormControlLabel-label': { fontSize: '0.625rem', fontWeight: statusFilter === sf.value ? 600 : 400 } }}
                    />
                  ))}
                </RadioGroup>
              </Box>
            </FilterZone>

            {/* ── DEPARTMENTS ZONE ── */}
            <FilterZone
              icon={<CategoryIcon sx={{ fontSize: 13, color: theme.palette.primary.main }} />}
              label="Departments"
              active={selectedDepts.length > 0}
              minWidth={320}
              flex={1.4}
              right={departments.length > 0 ? (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
                  {selectedDepts.length > 0 && (
                    <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontSize: '0.5625rem', fontWeight: 600, mr: 0.5 }}>
                      {selectedDepts.length}/{departments.length}
                    </Typography>
                  )}
                  <Button size="small" onClick={handleDeptSelectAll} sx={{ fontSize: '0.5625rem', textTransform: 'none', fontWeight: 600, minWidth: 0, px: 0.5, color: theme.palette.primary.main }}>All</Button>
                  <Button size="small" onClick={handleDeptClear} sx={{ fontSize: '0.5625rem', textTransform: 'none', fontWeight: 600, minWidth: 0, px: 0.5, color: theme.palette.text.secondary }}>Clear</Button>
                </Box>
              ) : undefined}
            >
              {departments.length === 0 ? (
                <Typography variant="caption" sx={{ color: theme.palette.text.disabled }}>No departments configured</Typography>
              ) : (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.05, alignItems: 'center', maxHeight: 88, overflowY: 'auto' }}>
                  {departments.map((dept) => (
                    <FormControlLabel
                      key={dept.id}
                      label={dept.name}
                      control={<Checkbox size="small" checked={selectedDepts.includes(dept.name)} onChange={() => handleDeptToggle(dept.name)} sx={{ p: 0, '&.Mui-checked': { color: theme.palette.primary.main } }} />}
                      sx={{ m: 0, mr: 0.1, '& .MuiFormControlLabel-label': { fontSize: '0.625rem' } }}
                    />
                  ))}
                </Box>
              )}
            </FilterZone>
          </Box>
        </CardContent>
      </Card>

      {/* ═══════════════════ ACTIONS BAR ════════════════════════ */}
      <Box sx={{
        display: 'flex', flexWrap: 'wrap', gap: 0.5, alignItems: 'center',
        p: 0.5, borderRadius: 1.25,
        bgcolor: isDark ? 'rgba(30,58,95,0.12)' : '#F0F4F8',
        border: '1px solid', borderColor: isDark ? 'rgba(30,58,95,0.3)' : '#E2E8F0',
      }}>
        <Button variant="outlined" size="small" onClick={refreshAfterSave} sx={{ borderRadius: 1, textTransform: 'none', fontWeight: 600, fontSize: '0.6875rem', minWidth: 0, px: 0.75, py: 0.2 }}><RefreshIcon sx={{ fontSize: 13 }} /></Button>

        {/* Active-filter count + clear-all — stay on the left next to Refresh */}
        {activeFilterCount > 0 && (
          <Chip label={`${activeFilterCount} active`} size="small"
            sx={{ height: 16, fontSize: '0.5rem', fontWeight: 700, bgcolor: theme.palette.primary.main + '15', color: theme.palette.primary.main, mr: 0.25 }} />
        )}
        {hasActiveFilters && (
          <Tooltip title="Clear all filters">
            <IconButton size="small" onClick={handleClearFilters} sx={{ color: theme.palette.primary.main, '&:hover': { bgcolor: theme.palette.primary.main + '15' }, p: 0.25 }}>
              <FilterListOffIcon sx={{ fontSize: 14 }} />
            </IconButton>
          </Tooltip>
        )}

        {/* Push the action buttons to the right side of the bar */}
        <Box sx={{ flex: 1 }} />

        <Divider orientation="vertical" flexItem sx={{ mx: 0.15 }} />
        {/* Actions — compact single packed row; primary first, then secondary */}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.25, alignItems: 'center', justifyContent: 'flex-end' }}>
          {[...PRIMARY_ACTIONS, ...SECONDARY_ACTIONS]
            .filter(btn => {
              if (!btn.permission) return true;
              if (btn.key === 'reopen') {
                return user?.permissions?.includes('results:reopen') || user?.permissions?.includes('results:edit_locked');
              }
              if (btn.permission && !user?.permissions?.includes(btn.permission)) return false;
              const stageGate: Record<string, string> = { edit: 'entry', verify: 'verification', authorize: 'authorization', dispatch: 'dispatch' };
              const stage = stageGate[btn.key];
              return !stage || activeStages.includes(stage);
            })
            .map((btn) => (
              <Tooltip key={btn.key} title={btn.label}>
                <Button size="small" variant="text" startIcon={btn.icon} onClick={() => handleActionButton(btn.key)}
                  sx={{
                    ...actionBtnSx(btn.color),
                    fontSize: '0.625rem',
                    px: 0.75,
                    py: 0.2,
                    minWidth: 0,
                    '& .MuiButton-startIcon': { fontSize: 13 },
                  }}>{btn.label}</Button>
              </Tooltip>
            ))}
        </Box>
      </Box>

      {/* ═══════════════════ MAIN CONTENT ══════════════════════ */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, flex: 1, minHeight: 0 }}>

          {/* ── Split Tables ───────────────────────────────── */}
          {loading ? (
            <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Box sx={{ textAlign: 'center' }}>
                <CircularProgress size={32} sx={{ color: theme.palette.primary.main }} />
                <Typography variant="body2" sx={{ color: theme.palette.text.secondary, mt: 1 }}>Loading data...</Typography>
              </Box>
            </Box>
          ) : (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1.8fr' }, gap: 1, flex: 1, minHeight: 0 }}>
              {/* Patient List Table */}
              <Card variant="outlined" sx={{ borderRadius: 1.5, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                <Box sx={{ px: 1, py: 0.5, borderBottom: '1px solid', borderColor: theme.palette.divider, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Typography sx={{ fontSize: '0.6875rem', fontWeight: 700, color: theme.palette.text.primary }}>Patients / Bills</Typography>
                  <Chip label={`${filteredPatients.length}`} size="small"
                    sx={{ height: 18, fontSize: '0.5625rem', fontWeight: 700, bgcolor: theme.palette.primary.main + '15', color: theme.palette.primary.main }} />
                </Box>
                <TableContainer sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
                  {/* Draggable header strip synced to patientColWidths — shares the
                      same scroll container and paddings as the rows below so the
                      header and body move and align as one grid. */}
                  <ResizableColumnHeaders
                    headers={[
                      { key: 'patient_serial', label: '#' },
                      { key: 'patient_id', label: 'ID' },
                      { key: 'patient_name', label: 'NAME' },
                      { key: 'patient_billNo', label: 'BILL NO' },
                      { key: 'patient_labNo', label: 'LAB NO' },
                      { key: 'patient_mobile', label: 'MOBILE' },
                      { key: 'patient_ageSex', label: 'AGE/SEX' },
                    ]}
                    colWidthsCss={`${patientColWidths.patient_serial}px ${patientColWidths.patient_id}px ${patientColWidths.patient_name}px ${patientColWidths.patient_billNo}px ${patientColWidths.patient_labNo}px ${patientColWidths.patient_mobile}px ${patientColWidths.patient_ageSex}px`}
                    onStartResize={startPatientResize}
                    gap={0}
                    px={0.5}
                    cellPx={0.6}
                    sticky
                  />
                  {filteredPatients.length === 0 ? (
                      <Box sx={{ textAlign: 'center', py: 4 }}>
                        <Typography variant="body2" sx={{ color: theme.palette.text.disabled }}>No patients match your filters</Typography>
                        {!hasActiveFilters && (
                          <Typography variant="caption" sx={{ color: theme.palette.text.disabled, display: 'block', mt: 0.5 }}>
                            No results for this date range — try widening it via the Days back field
                          </Typography>
                        )}
                      </Box>
                    ) : (
                      <>
                        {filteredPatients.map((patient, idx) => {
                          const isSel = selectedRowKey === patient.rowKey;
                          return (
                            <Box
                              key={patient.rowKey}
                              onClick={() => handleSelectPatient(patient.id, patient.rowKey)}
                              sx={{
                                display: 'grid',
                                gridTemplateColumns: getColWidths(
                                  ['patient_serial', 'patient_id', 'patient_name', 'patient_billNo', 'patient_labNo', 'patient_mobile', 'patient_ageSex'],
                                  {
                                    patient_serial: true, patient_id: true, patient_name: true,
                                    patient_billNo: true, patient_labNo: true, patient_mobile: true, patient_ageSex: true,
                                  },
                                ),
                                gap: 0,
                                cursor: 'pointer',
                                bgcolor: isSel ? (isDark ? 'rgba(30,58,95,0.3)' : theme.palette.primary.main + '12') : idx % 2 === 1 ? (isDark ? 'rgba(255,255,255,0.02)' : '#FAFBFC') : 'transparent',
                                '&:hover': { bgcolor: isSel ? (isDark ? 'rgba(30,58,95,0.35)' : theme.palette.primary.main + '18') : (isDark ? 'rgba(30,58,95,0.12)' : '#F0F9FF') },
                                transition: 'background-color 0.1s ease',
                                px: 0.5,
                                borderBottom: '1px solid',
                                borderColor: isDark ? theme.palette.divider : '#F1F5F9',
                              }}
                            >
                              <Box sx={{ ...tdSx, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                <Typography sx={{ fontSize: '0.65rem', fontWeight: isSel ? 700 : 400, color: isSel ? theme.palette.primary.main : theme.palette.text.secondary }}>{patient.serial}</Typography>
                              </Box>
                              <Box sx={{ ...tdSx, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                <Typography sx={{ fontSize: '0.65rem', fontWeight: 600, fontFamily: 'monospace', color: isDark ? '#60A5FA' : '#1E40AF' }}>{patient.patientId}</Typography>
                              </Box>
                              <Box sx={{ ...tdSx, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                <Typography sx={{ fontSize: '0.7rem', fontWeight: 600, color: theme.palette.text.primary }}>{patient.name}</Typography>
                              </Box>
                              <Box sx={{ ...tdSx, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                <Typography sx={{ fontSize: '0.65rem', fontWeight: 600, fontFamily: 'monospace', color: theme.palette.text.secondary }}>{patient.billNo}</Typography>
                              </Box>
                              <Box sx={{ ...tdSx, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                <Typography sx={{ fontSize: '0.65rem', fontWeight: 600, fontFamily: 'monospace', color: isDark ? '#34D399' : '#0F766E' }}>{patient.labNo}</Typography>
                              </Box>
                              <Box sx={{ ...tdSx, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                <Typography sx={{ fontSize: '0.65rem', color: theme.palette.text.secondary }}>{patient.mobile}</Typography>
                              </Box>
                              <Box sx={{ ...tdSx, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                <Typography sx={{ fontSize: '0.65rem', color: theme.palette.text.secondary }}>{patient.ageSex}</Typography>
                              </Box>
                            </Box>
                          );
                        })}
                      </>
                    )}
                </TableContainer>
              </Card>

              {/* Test Specs Table */}
              <Card variant="outlined" sx={{ borderRadius: 1.5, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                <Box sx={{ px: 1, py: 0.5, borderBottom: '1px solid', borderColor: theme.palette.divider, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Typography sx={{ fontSize: '0.6875rem', fontWeight: 700, color: theme.palette.text.primary }}>Tests</Typography>
                  {selectedPatientId && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                      <FormControlLabel label={<Typography variant="caption" sx={{ fontSize: '0.5625rem', fontWeight: 500 }}>All</Typography>}
                        control={<Checkbox size="small" checked={testSpecs.length > 0 && selectedTests.size === testSpecs.length} indeterminate={selectedTests.size > 0 && selectedTests.size < testSpecs.length} onChange={(e) => handleSelectAllTests(e.target.checked)} sx={{ '&.Mui-checked': { color: theme.palette.primary.main }, p: 0.25 }} />} sx={{ mr: 0 }} />
                      <Chip label={`${testSpecs.length}`} size="small" sx={{ height: 18, fontSize: '0.5625rem', fontWeight: 700, bgcolor: '#F0FDF4', color: '#166534' }} />
                    </Box>
                  )}
                </Box>
                <TableContainer sx={{ flex: 1, overflow: 'auto' }}>
                  {!selectedPatientId ? (
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', py: 6 }}>
                      <Box sx={{ textAlign: 'center' }}>
                        <Typography sx={{ fontSize: '2rem', mb: 0.5, opacity: 0.3 }}>👈</Typography>
                        <Typography variant="body2" sx={{ color: theme.palette.text.disabled }}>Select a patient to view test details</Typography>
                      </Box>
                    </Box>
                  ) : testSpecs.length === 0 ? (
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
                      <Typography variant="body2" sx={{ color: theme.palette.text.disabled }}>No tests found for this patient</Typography>
                    </Box>
                  ) : (
                    <Table stickyHeader size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ ...thSx, width: 32, px: 0.5, textAlign: 'center' }}>
                            <Checkbox size="small" checked={testSpecs.length > 0 && selectedTests.size === testSpecs.length}
                              indeterminate={selectedTests.size > 0 && selectedTests.size < testSpecs.length}
                              onChange={(e) => handleSelectAllTests(e.target.checked)} sx={{ p: 0.25, '&.Mui-checked': { color: theme.palette.primary.main } }} />
                          </TableCell>
                          <TableCell sx={thSx}>Test Date</TableCell><TableCell sx={thSx}>Bill No</TableCell>
                          <TableCell sx={thSx}>Test Time</TableCell><TableCell sx={thSx}>Sample No</TableCell>
                          <TableCell sx={thSx}>Test Name</TableCell><TableCell sx={thSx}>ID No</TableCell>
                          <TableCell sx={thSx}>Collected By</TableCell><TableCell sx={thSx}>Result By</TableCell>
                          <TableCell sx={thSx}>Verified By</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {testSpecs.map((spec) => {
                          const statusCfg = getStatusColor(spec.status);
                          return (
                            <TableRow key={spec.id} hover onClick={() => handleToggleTest(spec.billItemId)}
                              sx={{
                                cursor: 'pointer',
                                bgcolor: spec.selected ? (isDark ? 'rgba(16,185,129,0.12)' : '#F0FDF4') : 'transparent',
                                '&:hover': { bgcolor: spec.selected ? (isDark ? 'rgba(16,185,129,0.16)' : '#ECFDF5') : (isDark ? 'rgba(255,255,255,0.03)' : '#FAFBFC') },
                                transition: 'background-color 0.1s ease',
                                '& td:first-of-type': { borderLeft: '3px solid', borderLeftColor: statusCfg.dot },
                              }}>
                              <TableCell sx={{ ...tdSx, width: 32, px: 0.5, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                                <Checkbox size="small" checked={spec.selected}
                                  onChange={() => handleToggleTest(spec.billItemId)} sx={{ p: 0.25, '&.Mui-checked': { color: '#16A34A' } }} />
                              </TableCell>
                              <TableCell sx={tdSx}><Typography sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary }}>{spec.testDate}</Typography></TableCell>
                              <TableCell sx={tdSx}><Typography sx={{ fontSize: '0.6875rem', fontWeight: 600, fontFamily: 'monospace', color: isDark ? '#A78BFA' : '#7C3AED' }}>{spec.billNo}</Typography></TableCell>
                              <TableCell sx={tdSx}><Typography sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary }}>{spec.testTime}</Typography></TableCell>
                              <TableCell sx={tdSx}><Typography sx={{ fontSize: '0.6875rem', fontWeight: 600, fontFamily: 'monospace', color: isDark ? '#34D399' : '#0F766E' }}>{spec.sampleNo}</Typography></TableCell>
                              <TableCell sx={tdSx}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                  <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: theme.palette.text.primary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 160 }}>{spec.testName}</Typography>
                                  <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.3, px: 0.6, py: 0.15, borderRadius: 0.75, bgcolor: statusCfg.bg, color: statusCfg.text, fontSize: '0.5625rem', fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}>
                                    <Box sx={{ width: 4, height: 4, borderRadius: '50%', bgcolor: statusCfg.dot }} />{statusCfg.label}
                                  </Box>
                                </Box>
                              </TableCell>
                              <TableCell sx={tdSx}><Typography sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary }}>{spec.identificationNo}</Typography></TableCell>
                              <TableCell sx={tdSx}><Typography sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary }}>{spec.collectedBy}</Typography></TableCell>
                              <TableCell sx={tdSx}><Typography sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary }}>{spec.resultBy}</Typography></TableCell>
                              <TableCell sx={tdSx}><Typography sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary }}>{spec.verifiedBy}</Typography></TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  )}
                </TableContainer>
                {selectedPatientId && testSpecs.length > 0 && (
                  <Box sx={{ px: 1, py: 0.5, borderTop: '1px solid', borderColor: theme.palette.divider, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontSize: '0.5625rem' }}>{selectedTests.size} of {testSpecs.length} selected</Typography>
                  </Box>
                )}
              </Card>
            </Box>
          )}
      </Box>

      {/* ═══════════════════ DIALOGS ══════════════════════════ */}

      {/* ── Preview — report preview dialog (Save As PDF shows the download button) ── */}
      {(dialogType === 'preview' || dialogType === 'save_pdf' || dialogType === 'print') && dialogItem && dialogBill && (
        <>
          <Dialog open onClose={closeDialog} maxWidth="xl" fullWidth slotProps={{ paper: { sx: { borderRadius: 2.5, width: '95vw', maxWidth: 1200, height: '92vh', maxHeight: 1000 } } }}>
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, fontWeight: 700, color: theme.palette.text.primary, px: 3, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
              <PictureAsPdfIcon sx={{ color: '#DC2626' }} />
              {dialogType === 'print' ? 'Print Report' : dialogType === 'save_pdf' ? 'Save Report as PDF' : 'Report Preview'}
              {dialogBill && (
                <Typography variant="caption" sx={{ color: 'text.disabled', ml: 0.5, fontSize: '0.6875rem' }}>
                  {getPatientName(dialogBill.patient as any)} · {dialogBill.billNo}
                </Typography>
              )}
              <Box sx={{ flex: 1 }} />
              <IconButton size="small" onClick={closeDialog} sx={{ color: theme.palette.text.secondary }} title="Close">
                <CloseIcon fontSize="small" />
              </IconButton>
            </DialogTitle>
            {dialogType === 'print' ? (
              /* ── Print: sidebar options + preview + footer bar ── */
              <DialogContent sx={{ p: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', bgcolor: isDark ? '#0F172A' : '#F1F5F9' }}>
                <Box sx={{ display: 'flex', flex: 1, minHeight: 0, '@media print': { display: 'none !important' } }}>
                  {/* ── Options sidebar ── */}
                  <Box sx={{
                    width: 250, flexShrink: 0, borderRight: '1px solid', borderColor: 'divider',
                    bgcolor: isDark ? '#1E293B' : '#FFFFFF', px: 2, py: 2,
                    display: 'flex', flexDirection: 'column', gap: 2.25, overflow: 'auto',
                    '@media print': { display: 'none !important' },
                  }}>
                    <Typography sx={{ fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: 'text.secondary' }}>
                      Print Options
                    </Typography>

                    <Box>
                      <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, mb: 0.75, color: 'text.primary' }}>Paper size</Typography>
                      <ToggleButtonGroup
                        fullWidth
                        size="small"
                        exclusive
                        value={printPageSize}
                        aria-label="Report paper size"
                        onChange={(_, v) => { if (v !== null) setPrintPageSize(v as 'full' | 'half'); }}
                        sx={{ '& .MuiToggleButton-root': { textTransform: 'none', fontSize: '0.75rem', fontWeight: 600, px: 1, py: 0.5 } }}
                      >
                        <ToggleButton value="full">Full Page (A4)</ToggleButton>
                        <ToggleButton value="half">Half Page</ToggleButton>
                      </ToggleButtonGroup>
                    </Box>

                    <Box>
                      <Typography sx={{ fontSize: 11, fontWeight: 600, mb: 0.75, color: 'text.primary' }}>Header</Typography>
                      <ToggleButtonGroup
                        fullWidth
                        size="small"
                        exclusive
                        value={printHeader ? 'with' : 'without'}
                        aria-label="Report letterhead header"
                        onChange={(_, v) => { if (v !== null) setPrintHeader(v === 'with'); }}
                        sx={{ '& .MuiToggleButton-root': { textTransform: 'none', fontSize: '0.75rem', fontWeight: 600, px: 1, py: 0.5 } }}
                      >
                        <ToggleButton value="with">With Header</ToggleButton>
                        <ToggleButton value="without">Without Header</ToggleButton>
                      </ToggleButtonGroup>
                      <Typography variant="caption" sx={{ display: 'block', mt: 0.5, fontSize: '0.625rem', color: 'text.secondary', lineHeight: 1.4 }}>
                        {printHeader
                          ? 'Prints the letterhead at the top of every page.'
                          : `Leaves a ${noHeaderGapPx}px blank gap for pre-printed stationery.`}
                      </Typography>
                    </Box>

                    <Box>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={repeatSignatures}
                            onChange={e => setRepeatSignaturesOverride(e.target.checked)}
                            size="small"
                          />
                        }
                        label={
                          <Box>
                            <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'text.primary' }}>Repeat signatures</Typography>
                            <Typography variant="caption" sx={{ display: 'block', fontSize: '0.625rem', color: 'text.secondary', lineHeight: 1.4 }}>
                              On: signature block at the bottom of every page. Off: last page only.
                            </Typography>
                          </Box>
                        }
                        sx={{ ml: 0, alignItems: 'flex-start', '& .MuiSwitch-root': { mt: -0.25 } }}
                      />
                    </Box>

                    <Box sx={{ mt: 'auto', pt: 1, borderTop: '1px dashed', borderColor: 'divider' }}>
                      <Typography variant="caption" sx={{ display: 'block', fontSize: '0.625rem', color: 'text.secondary', lineHeight: 1.5 }}>
                        Defaults come from Settings → Print Settings. Column visibility (flags, unit, range, method, serial #) is configured there.
                      </Typography>
                    </Box>
                  </Box>

                  {/* ── Preview pane ── */}
                  <Box sx={{ flex: 1, overflow: 'auto', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', px: 3, py: 2 }}>
                    {previewLetterhead ? (
                      <Box sx={{ width: A4_WIDTH, height: effectivePrintPageSize === 'half' ? HALF_HEIGHT : A4_HEIGHT, flexShrink: 0, overflow: 'auto', bgcolor: '#FFFFFF', borderRadius: 1 }}>
                        <LetterheadReportPreview data={previewLetterhead} repeatSignatures={repeatSignatures} showLetterhead={printHeader} noHeaderGapPx={noHeaderGapPx} signatureGapPx={signatureGapPx} {...reportColumnProps} />
                      </Box>
                    ) : (
                      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, py: 10 }}>
                        <CircularProgress size={22} />
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          Building report preview…
                        </Typography>
                      </Box>
                    )}
                  </Box>
                </Box>

                {/* ── Sticky footer bar ── */}
                <Box sx={{
                  flexShrink: 0, px: 3, py: 1.25, borderTop: '1px solid', borderColor: 'divider',
                  bgcolor: isDark ? '#1E293B' : '#FFFFFF',
                  display: 'flex', alignItems: 'center', gap: 1,
                  '@media print': { display: 'none !important' },
                }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.6875rem', flex: 1 }}>
                    {effectivePrintPageSize === 'half' ? 'Half page (A5 landscape)' : 'Full page (A4)'} · {printHeader ? 'with letterhead' : 'without letterhead'}
                  </Typography>
                  <Button
                    onClick={closeDialog}
                    sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', borderRadius: 1.25, color: theme.palette.text.secondary }}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="contained"
                    startIcon={!previewLetterhead || actionLoading ? <CircularProgress size={14} /> : <PrintIcon />}
                    disabled={!previewLetterhead || actionLoading}
                    onClick={handlePrintReport}
                    sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', borderRadius: 1.25 }}
                  >
                    Print
                  </Button>
                </Box>

                {/* Hidden print area — only this sheet is printed (via @media print CSS) */}
                {previewLetterhead && (
                  <Box id="report-print-area" sx={{ display: 'none' }}>
                    <Box className={`report-print-sheet print-adjusted${effectivePrintPageSize === 'half' ? ' half-page' : ''}`} sx={{ width: '100%' }}>
                      <LetterheadReportPreview data={previewLetterhead} repeatSignatures={repeatSignatures} showLetterhead={printHeader} noHeaderGapPx={noHeaderGapPx} signatureGapPx={signatureGapPx} {...reportColumnProps} />
                    </Box>
                  </Box>
                )}
              </DialogContent>
            ) : (
              /* ── Preview / Save-as-PDF keep the classic single-column layout ── */
              <DialogContent sx={{ px: 3, py: 2, overflow: 'auto', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', bgcolor: isDark ? '#0F172A' : '#F1F5F9' }}>
              <Box sx={{ '@media print': { display: 'none !important' } }}>
                {previewLetterhead ? (
                  /* Non-print previews (plain Preview / Save As PDF) show the
                     default layout: signatures once at the end, matching the
                     server-side PDF. The repeat option is a print-only choice. */
                  <LetterheadReportPreview data={previewLetterhead} signatureGapPx={signatureGapPx} {...reportColumnProps} />
                ) : (
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, py: 10 }}>
                    <CircularProgress size={22} />
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      Building report preview…
                    </Typography>
                  </Box>
                )}
              </Box>
            </DialogContent>
            )}
            {dialogType === 'save_pdf' && (
              <DialogActions sx={{ px: 3, pb: 2, display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                <Button
                  variant="contained"
                  startIcon={actionLoading ? <CircularProgress size={14} /> : <PictureAsPdfIcon />}
                  disabled={actionLoading}
                  onClick={async () => {
                    setActionLoading(true);
                    try {
                      const data = await buildPdfReportData(previewReport, reportData, loadPrintSettings(), true, {
                        contactNo: previewLetterhead?.contactNo,
                        collectedDate: previewLetterhead?.collectedDate,
                        verifiedDate: previewLetterhead?.verifiedDate,
                        reportingDate: previewLetterhead?.reportingDate,
                        printedBy: previewLetterhead?.printedBy,
                        printedAt: previewLetterhead?.printedAt,
                        signatureGapPx: signatureGapPx,
                        signatures: (previewLetterhead?.signatures || []).map(s => ({
                          name: s.name,
                          designation: s.designation,
                          roleLabel: s.roleLabel,
                          regNo: s.regNo,
                        })),
                      });
                      const billItemIds = (dialogBill?.items || [])
                        .filter((i: any) => i.status !== 'pending' && i.status !== 'cancelled')
                        .map((i: any) => i.id);
                      const blob = await downloadPdfReport({ ...data, billItemIds });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `lab_report_${dialogBill?.labNo || 'export'}.pdf`;
                      a.click();
                      URL.revokeObjectURL(url);
                      setSuccessMsg('PDF report downloaded');
                    } catch (err: any) {
                      setError(err?.response?.data?.message || 'Failed to generate PDF');
                    } finally {
                      setActionLoading(false);
                    }
                  }}
                  sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', borderRadius: 1.25 }}
                >
                  Download PDF
                </Button>
              </DialogActions>
            )}
          </Dialog>

          {/* Status History — floating panel */}
          {statusHistory.length > 0 && (
            <Box sx={{ position: 'fixed', bottom: 20, right: 20, zIndex: 60, maxWidth: 320, maxHeight: 200, overflow: 'auto', bgcolor: '#FFFFFF', borderRadius: 1.5, boxShadow: '0 8px 24px rgba(0,0,0,0.15)', border: '1px solid #E2E8F0', p: 1.5 }}>
              <Typography sx={{ fontSize: '0.625rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748B', mb: 0.75 }}>Status History</Typography>
              <StatusHistoryTimeline history={statusHistory} variant="floating" />
            </Box>
          )}
        </>
      )}

      {/* ── Edit Dialog (Editable ParameterGrid) — ALL items at once ── */}
      <Dialog open={dialogType === 'edit'} onClose={() => { if (!actionLoading) closeDialog(); }} maxWidth={false} fullWidth
        onKeyDown={(e) => {
          // Ctrl+Enter → save and close
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            if (actionLoading) return;
            const s = dialogItem?.status || 'collected';
            const target = ['collected', 'pending'].includes(s) ? 'completed' : s;
            handleSaveResult(target);
          }
        }}
        slotProps={{ paper: { sx: { borderRadius: 0, m: 0, width: '100vw', maxWidth: '100vw', height: '100vh', maxHeight: '100vh', overflow: 'hidden' } } }}>
        {dialogBill && (
          <>
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 3, py: 1.5, borderBottom: '1px solid', borderColor: theme.palette.divider, flexShrink: 0 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <EditNoteIcon sx={{ fontSize: 20, color: theme.palette.primary.main }} />
                <Typography sx={{ fontWeight: 700, fontSize: '1rem' }}>
                  {editItems.length > 1 ? `Editing ${editItems.length} Tests` : 'Edit Results'}
                </Typography>
                {editItems.length > 1 && (
                  <Chip label={`${editItems.length} selected`} size="small"
                    sx={{ height: 20, fontSize: '0.625rem', fontWeight: 700, bgcolor: theme.palette.primary.main + '15', color: theme.palette.primary.main }} />
                )}
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <IconButton size="small" onClick={closeDialog} disabled={actionLoading} sx={{ color: theme.palette.text.secondary }}><CloseIcon fontSize="small" /></IconButton>
              </Box>
            </DialogTitle>

            <DialogContent sx={{ px: 3, py: 2.5, overflow: 'auto' }}>
              {/* Patient Header */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2.5, p: 1.5, borderRadius: 1.5, bgcolor: isDark ? 'rgba(255,255,255,0.03)' : theme.palette.background.default, border: '1px solid', borderColor: theme.palette.divider }}>
                <Avatar sx={{ bgcolor: theme.palette.primary.main, width: 40, height: 40, borderRadius: 1.5, fontSize: '0.875rem', fontWeight: 700 }}>
                  {getPatientName(dialogBill.patient as any).split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
                </Avatar>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{getPatientName(dialogBill.patient as any)}</Typography>
                  <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                    <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Bill: <strong>{dialogBill.billNo}</strong></Typography>
                    {dialogBill.labNo && <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Lab: <strong>{dialogBill.labNo}</strong></Typography>}
                    <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Tests: <strong>{editItems.length > 0 ? `${editItems.length} selected` : (dialogItem?.test?.name || '-')}</strong></Typography>
                    <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Date: <strong>{formatShortDate(dialogBill.billedAt)}</strong></Typography>
                    {(dialogBill.patient as any)?.source && (
                      <Chip label={(dialogBill.patient as any).source} size="small"
                        sx={{ height: 18, fontSize: '0.5625rem', fontWeight: 700, bgcolor: (dialogBill.patient as any).source === 'UR' ? '#FEF2F2' : '#F8FAFC', color: (dialogBill.patient as any).source === 'UR' ? '#991B1B' : '#475569' }} />
                    )}
                  </Box>
                </Box>
              </Box>

              {/* ── ALL Selected Tests ────────────────────────────── */}
              {(editItems.length > 0 ? editItems : (dialogItem ? [dialogItem] : [])).map((item: any) => {
                const colCfg = editColumnConfig;
                const colWidths = getColWidths(colKeys, colCfg);

                const headers: { key: string; label: string }[] = [
                  colCfg.test && { key: 'test', label: 'Parameter' },
                  colCfg.refRange && { key: 'refRange', label: 'Ref Range' },
                  colCfg.result && { key: 'result', label: 'Value' },
                  colCfg.unit && { key: 'unit', label: 'Unit' },
                  colCfg.method && { key: 'method', label: 'Method' },
                  colCfg.flag && { key: 'flag', label: 'Flag' },
                  colCfg.remarks && { key: 'remarks', label: 'Remarks' },
                ].filter(Boolean) as { key: string; label: string }[];

                const methodName = item.test?.methodId ? (methods[item.test.methodId] || item.test.methodId) : '';

                return (
                  <Fragment key={item.id}>
                    {/* Test section header */}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 0.75, mb: 0.75, borderBottom: '2px solid', borderColor: theme.palette.primary.main }}>
                      <ScienceIcon sx={{ fontSize: 16, color: theme.palette.primary.main }} />
                      <Typography sx={{ fontWeight: 700, fontSize: '0.875rem' }}>{item.test?.name || 'Unknown Test'}</Typography>
                      <StatusBadge status={item.status} />
                    </Box>
                    <ResizableColumnHeaders
                      headers={headers}
                      colWidthsCss={colWidths}
                      onStartResize={startResize}
                    />
                    <Divider sx={{ mb: 0.5 }} />
                    {(() => {
                      const patientSex = (dialogBill?.patient as any)?.sex || '';
                      const allParams = selectApplicableParameters<TestParameter>(item.test?.parameters || [], dialogPatientCtx());
                      const visibleParams = allParams.filter((p: any) =>
                        p.isHeading || isParameterVisibleForSex(p.gender, patientSex)
                      );
                      if (visibleParams.length === 0) {
                        return (
                          <Typography variant="body2" sx={{ textAlign: 'center', color: theme.palette.text.disabled, py: 3 }}>No parameters for this patient</Typography>
                        );
                      }
                      return (
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, overflow: 'visible' }}>
                          {visibleParams.map((param: TestParameter, idx: number) => {
                            if (param.isHeading) {
                              return (
                                <Box key={param.id} sx={{ mt: idx > 0 ? 1.5 : 0, mb: 0.25 }}>
                                  <Typography variant="caption" sx={{ fontWeight: 700, color: theme.palette.primary.main, textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.6875rem' }}>{param.name}</Typography>
                                  <Divider sx={{ mt: 0.25 }} />
                                </Box>
                              );
                            }
                            const inputType = getInputType(param);
                            const itemValues = editItems.length > 0 ? (editValues[item.id] || {}) : resultValues;
                            const itemRemarks = editItems.length > 0 ? (editRemarks[item.id] || {}) : resultRemarks;
                            const value = itemValues[param.id] || '';
                            const remark = itemRemarks[param.id] || '';
                            const flagLevel = value ? getFlagLevel(value, param.referenceRange) : 'unknown';
                            const flagDisp = getFlagDisplay(flagLevel);
                            const isAbnormal = ['high', 'low', 'critical_high', 'critical_low'].includes(flagLevel);
                            const isCritical = flagLevel === 'critical_high' || flagLevel === 'critical_low';
                            const options = inputType === 'select' ? parseOptions(param.options) : [];
                            const borderColor = isCritical ? '#FCA5A5' : isAbnormal ? '#FCD34D' : theme.palette.divider;

                            return (
                              <Box key={param.id} sx={{
                                display: 'grid', gridTemplateColumns: colWidths, gap: 1, alignItems: 'center',
                                p: 0.75, borderRadius: 1.25,
                                bgcolor: isCritical ? (isDark ? 'rgba(239,68,68,0.08)' : '#FEF2F2') : isAbnormal ? (isDark ? 'rgba(245,158,11,0.08)' : '#FFFBEB') : 'transparent',
                                border: '1px solid', borderColor: isCritical ? (isDark ? 'rgba(239,68,68,0.25)' : '#FECACA') : isAbnormal ? (isDark ? 'rgba(245,158,11,0.25)' : '#FDE68A') : 'transparent',
                              }}>
                                {colCfg.test && (
                                  <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.8125rem' }}>{param.name}</Typography>
                                )}
                                {colCfg.refRange && (
                                  <Box>
                                    <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.5625rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block' }}>
                                      Ref
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontSize: '0.6875rem', fontStyle: 'italic' }}>{param.referenceRange || '-'}</Typography>
                                  </Box>
                                )}
                                {colCfg.result && (
                                  inputType === 'select' ? (
                                    <Autocomplete freeSolo size="small" options={options}

                                      onInputChange={(_, newValue) => {
                                        const v = newValue ?? '';
                                        if (editItems.length > 0) {
                                          handleEditValueChange(item.id, param.id, v);
                                        } else {
                                          handleValueChange(param.id, v);
                                        }
                                      }}
                                      disableClearable fullWidth
                                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5, bgcolor: isDark ? theme.palette.background.default : 'white', fontSize: '0.8125rem' } }}
                                      renderInput={(params) =>
                                        <TextField {...params} placeholder="Select or type..."
                                          onKeyDown={(e) => handleResultKeyDown(e, param.id)}
                                          inputRef={(el) => registerInput(param.id, el)}
                                          sx={{ '& .MuiOutlinedInput-root': { '& fieldset': { borderColor } } }} />
                                      } />
                                  ) : inputType === 'textarea' ? (
                                    <TextField size="small" value={value} onChange={(e) => handleValueChange(param.id, e.target.value)}
                                      onKeyDown={(e) => handleResultKeyDown(e as any, param.id)}
                                      inputRef={(el) => registerInput(param.id, el)}
                                      fullWidth multiline minRows={1} maxRows={3} placeholder="Enter..."
                                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5, bgcolor: isDark ? theme.palette.background.default : 'white', fontSize: '0.8125rem', '& fieldset': { borderColor } } }} />
                                  ) : (
                                    <TextField size="small" type={inputType === 'number' ? 'number' : 'text'} value={value}
                                      onChange={(e) => handleValueChange(param.id, e.target.value)}
                                      onKeyDown={(e) => handleResultKeyDown(e, param.id)}
                                      inputRef={(el) => registerInput(param.id, el)}
                                      fullWidth placeholder={inputType === 'number' ? '0.0' : 'Enter...'}
                                      helperText={
                                        param.referenceRange
                                          ? (isAbnormal
                                              ? (isCritical ? `Critical · Range: ${param.referenceRange}` : `Out of range · Ref: ${param.referenceRange}`)
                                              : `Ref: ${param.referenceRange}`)
                                          : undefined
                                      }
                                      FormHelperTextProps={{
                                        sx: {
                                          fontSize: '0.5625rem', m: 0, mt: 0.25, px: 0.5, lineHeight: 1.3,
                                          color: isCritical ? '#DC2626' : isAbnormal ? '#D97706' : theme.palette.text.disabled,
                                          fontWeight: isAbnormal ? 700 : 400,
                                        },
                                      }}
                                      sx={{
                                        '& .MuiOutlinedInput-root': {
                                          borderRadius: 1.5, bgcolor: isDark ? theme.palette.background.default : 'white', fontSize: '0.8125rem', '& fieldset': { borderColor },
                                          /* Hide the native up/down spinner arrows on numeric result fields */
                                          '& input[type="number"]::-webkit-outer-spin-button, & input[type="number"]::-webkit-inner-spin-button': { WebkitAppearance: 'none', margin: 0 },
                                          '& input[type="number"]': { MozAppearance: 'textfield' },
                                        },
                                      }}
                                      slotProps={{
                                        input: {
                                          sx: { fontWeight: isCritical ? 800 : isAbnormal ? 700 : 400, color: isCritical ? '#991B1B' : isAbnormal ? '#92400E' : 'inherit', pr: 0.5 },
                                          endAdornment: value && flagLevel !== 'unknown' && flagLevel !== 'normal' ? (
                                            <InputAdornment position="end">
                                              <Box sx={{
                                                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                                width: 20, height: 20, borderRadius: 0.75,
                                                bgcolor: isCritical ? '#FEE2E2' : flagDisp.bg,
                                                color: isCritical ? '#7F1D1D' : flagDisp.color,
                                                fontSize: '0.8125rem', fontWeight: 900, flexShrink: 0,
                                              }}>
                                                {flagDisp.icon}
                                              </Box>
                                            </InputAdornment>
                                          ) : null,
                                        },
                                        htmlInput: { step: 'any' },
                                      }} />
                                  )
                                )}
                                {colCfg.unit && (
                                  <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontSize: '0.75rem' }}>{param.unit || (param.unitId && units[param.unitId]) || ''}</Typography>
                                )}
                                {colCfg.method && (
                                  <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontSize: '0.6875rem' }}>{methodName || '-'}</Typography>
                                )}
                                {colCfg.flag && (
                                  <Box>
                                    {(() => {
                                      const flagDisp = getFlagDisplay(flagLevel);
                                      if (flagLevel !== 'unknown' && flagLevel !== 'normal') {
                                        return (
                                          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.3, px: 0.75, py: 0.25, borderRadius: 0.75, bgcolor: isCritical ? '#FEE2E2' : flagDisp.bg, color: isCritical ? '#7F1D1D' : flagDisp.color, fontSize: '0.625rem', fontWeight: 800, whiteSpace: 'nowrap' }}>
                                            {flagDisp.icon} {flagDisp.label}
                                          </Box>
                                        );
                                      } else if (flagLevel === 'normal') {
                                        return <Typography variant="caption" sx={{ color: '#065F46', fontSize: '0.625rem', fontWeight: 600 }}>✓</Typography>;
                                      }
                                      return null;
                                    })()}
                                  </Box>
                                )}
                                {colCfg.remarks && (
                                  <TextField size="small" value={remark} onChange={(e) => (editItems.length > 0 ? handleEditRemarksChange(item.id, param.id, e.target.value) : handleRemarksChange(param.id, e.target.value))}
                                    placeholder="-"
                                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.6875rem', bgcolor: 'transparent', '& fieldset': { borderColor: 'transparent' }, '&:hover fieldset': { borderColor: theme.palette.divider }, '&.Mui-focused fieldset': { borderColor: theme.palette.primary.main, borderWidth: 1.5 } } }}
                                    slotProps={{ htmlInput: { sx: { py: 0.75 } } }}
                                  />
                                )}
                              </Box>
                            );
                          })}
                        </Box>
                      );
                    })()}

                    {(() => {
                      const dept = (item.test?.department || '').toLowerCase();
                      const hasOrganismParam = item.test?.parameters?.some((p: any) => p.inputType === 'organism');
                      const itemCFs = editItems.length > 0 ? (editCultureFindings[item.id] || []) : cultureFindings;
                      const isCultureTest = itemCFs.length > 0 || hasOrganismParam || dept.includes('microbiology') || dept.includes('micro') || dept.includes('culture') || dept.includes('pathology');
                      if (!isCultureTest) return null;
                      return (<>
                        {/* ── Culture / AST Findings ──────────────────────── */}
                        <Divider sx={{ my: 2.5 }} />
                        <Box sx={{ px: 0.5 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                            <Typography sx={{ fontWeight: 700, color: theme.palette.text.primary, fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: 0.75 }}>
                              <ScienceIcon sx={{ fontSize: 16, color: theme.palette.primary.main }} />
                              Culture / AST Findings
                            </Typography>
                            <Button size="small" variant="outlined" startIcon={<AddIcon />}
                              onClick={handleAddOrganism}
                              sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.6875rem', py: 0.25 }}>
                              Add Organism
                            </Button>
                          </Box>

                          {itemCFs.length === 0 ? (
                            <Typography variant="body2" sx={{ color: theme.palette.text.disabled, textAlign: 'center', py: 2, fontStyle: 'italic', fontSize: '0.75rem' }}>
                              No culture findings added. Click "Add Organism" to begin.
                            </Typography>
                          ) : (
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                              {itemCFs.map((cf: any) => (
                                <Box key={cf._key} sx={{
                                  p: 1.5, borderRadius: 1.5,
                                  bgcolor: isDark ? 'rgba(255,255,255,0.02)' : '#FAFBFC',
                                  border: '1px solid', borderColor: 'divider',
                                }}>
                                  {/* Organism header row */}
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                    <FormControl size="small" sx={{ minWidth: 180, flex: 1 }}>
                                      <InputLabel>Organism</InputLabel>
                                      <Select value={cf.organismId} onChange={(e) => { if (editItems.length > 0) { handleEditUpdateOrgField(item.id, cf._key, 'organismId', e.target.value); handleEditInitAstResults(item.id, cf._key); } else { handleUpdateOrganism(cf._key, 'organismId', e.target.value); handleInitAstResults(cf._key); } }} label="Organism">
                                        <MenuItem value="">— Select —</MenuItem>
                                        {Object.entries(organisms).map(([id, name]) => (
                                          <MenuItem key={id} value={id}>{name}</MenuItem>
                                        ))}
                                      </Select>
                                    </FormControl>
                                    <FormControl size="small" sx={{ minWidth: 130 }}>
                                      <InputLabel>Growth</InputLabel>
                                      <Select value={cf.growth} onChange={(e) => editItems.length > 0 ? handleEditUpdateOrgField(item.id, cf._key, 'growth', e.target.value) : handleUpdateOrganism(cf._key, 'growth', e.target.value)} label="Growth">
                                        <MenuItem value="">—</MenuItem>
                                        <MenuItem value="Heavy">Heavy</MenuItem>
                                        <MenuItem value="Moderate">Moderate</MenuItem>
                                        <MenuItem value="Scanty">Scanty</MenuItem>
                                        <MenuItem value="No Growth">No Growth</MenuItem>
                                      </Select>
                                    </FormControl>
                                    <TextField size="small" label="Colony Count" value={cf.colonyCount}
                                      onChange={(e) => editItems.length > 0 ? handleEditUpdateOrgField(item.id, cf._key, 'colonyCount', e.target.value) : handleUpdateOrganism(cf._key, 'colonyCount', e.target.value)}
                                      sx={{ width: 110, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.75rem' } }} />
                                    <IconButton size="small" onClick={() => editItems.length > 0 ? handleEditRemoveOrganism(item.id, cf._key) : handleRemoveOrganism(cf._key)}
                                      sx={{ color: theme.palette.error.main, '&:hover': { bgcolor: isDark ? 'rgba(239,68,68,0.12)' : '#FEF2F2' } }}>
                                      <CloseIcon fontSize="small" />
                                    </IconButton>
                                  </Box>

                                  {/* Remarks row */}
                                  <TextField size="small" fullWidth label="Remarks" value={cf.remarks}
                                    onChange={(e) => editItems.length > 0 ? handleEditUpdateOrgField(item.id, cf._key, 'remarks', e.target.value) : handleUpdateOrganism(cf._key, 'remarks', e.target.value)}
                                    sx={{ mb: 1, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.75rem' } }} />

                                  {/* AST Results Grid */}
                                  {(cf.astResults && cf.astResults.length > 0) && (
                                    <>
                                      <Typography variant="caption" sx={{ fontWeight: 600, color: theme.palette.text.secondary, mb: 0.5, display: 'block', fontSize: '0.625rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                        Antibiotic Susceptibility
                                      </Typography>
                                      <Box sx={{
                                        display: 'grid',
                                        gridTemplateColumns: 'minmax(140px, 1.5fr) minmax(110px, 1fr) 80px',
                                        gap: 0.75, alignItems: 'center',
                                      }}>
                                        {['Antibiotic', 'Susceptibility', 'MIC'].map(h => (
                                          <Typography key={h} variant="caption" sx={{ fontWeight: 600, color: theme.palette.text.disabled, fontSize: '0.5625rem', textTransform: 'uppercase' }}>{h}</Typography>
                                        ))}
                                        {cf.astResults.map((ast: any) => (
                                          <>
                                            <Typography variant="body2" sx={{ fontSize: '0.75rem', fontWeight: 500 }}>
                                              {antibiotics[ast.antibioticId]?.name || ast.antibioticId || '-'}
                                            </Typography>
                                            <FormControl size="small" fullWidth>
                                              <Select value={ast.susceptibility} onChange={(e) => editItems.length > 0 ? handleEditUpdateAst(item.id, cf._key, ast._key, 'susceptibility', e.target.value) : handleUpdateAstResult(cf._key, ast._key, 'susceptibility', e.target.value)}
                                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.6875rem' } }}>
                                                <MenuItem value="SENSITIVE">
                                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                    <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#16A34A' }} /> Sensitive
                                                  </Box>
                                                </MenuItem>
                                                <MenuItem value="INTERMEDIATE">
                                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                    <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#F59E0B' }} /> Intermediate
                                                  </Box>
                                                </MenuItem>
                                                <MenuItem value="RESISTANT">
                                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                    <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#DC2626' }} /> Resistant
                                                  </Box>
                                                </MenuItem>
                                              </Select>
                                            </FormControl>
                                            <TextField size="small" value={ast.micValue}
                                              onChange={(e) => handleUpdateAstResult(cf._key, ast._key, 'micValue', e.target.value)}
                                              placeholder="-"
                                              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.6875rem' } }} />
                                          </>
                                        ))}
                                      </Box>
                                    </>
                                  )}
                                </Box>
                              ))}
                            </Box>
                          )}
                        </Box>
                      </>);
                    })()}

                    {/* Status History (collapsible) */}
                    {statusHistory.length > 0 &&
                      (() => {
                        return (
                          <Box sx={{ mt: 2.5, px: 0.5 }}>
                            <Box
                              onClick={() => setStatusHistoryExpanded((v) => !v)}
                              sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                cursor: 'pointer',
                                borderRadius: 1.25,
                                border: '1px solid',
                                borderColor: theme.palette.divider,
                                bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : '#F8FAFC',
                                px: 1.25,
                                py: 1,
                                '&:hover': { bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : '#F1F5F9' },
                              }}
                            >
                              <Box>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: theme.palette.text.primary, display: 'block', fontSize: '0.75rem' }}>
                                  Status History ({statusHistory.length})
                                </Typography>
                                <Typography variant="caption" sx={{ color: theme.palette.text.secondary, display: 'block', fontSize: '0.625rem', lineHeight: 1.25 }}>
                                  {statusHistory[statusHistory.length - 1]?.reason
                                    ? `Last action: ${statusHistory[statusHistory.length - 1].reason}`
                                    : `Last: ${statusHistory[statusHistory.length - 1]?.toStatus || '—'}`}
                                </Typography>
                              </Box>
                              <Typography
                                variant="caption"
                                sx={{
                                  color: theme.palette.text.secondary,
                                  transition: 'transform 0.15s ease',
                                  transform: statusHistoryExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                                  display: 'flex',
                                  alignItems: 'center',
                                }}
                              >
                                ▲
                              </Typography>
                            </Box>

                            {statusHistoryExpanded && (
                              <Box sx={{ mt: 1, pl: 0.5, pr: 0.75, borderRadius: 1.25, border: '1px solid', borderColor: theme.palette.divider, bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : '#FAFBFC' }}>
                                <StatusHistoryTimeline history={statusHistory} />
                              </Box>
                            )}
                          </Box>
                        );
                      })()}
                  </Fragment>
                );
              })}
            </DialogContent>


            <DialogActions sx={{ px: 3, py: 2, borderTop: '1px solid', borderColor: theme.palette.divider, justifyContent: 'space-between' }}>
              <Button size="small" onClick={closeDialog} disabled={actionLoading} sx={{ color: theme.palette.text.secondary, textTransform: 'none', fontSize: '0.75rem' }}>Cancel</Button>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                {/* Save works while the report is at the entry stage, or — with the
                    "results:edit_locked" (controller) permission — for locked reports
                    (verified/authorized/dispatched), which are saved in place. */}
                {(() => {
                  const items = editItems.length > 0 ? editItems : (dialogItem ? [dialogItem] : []);
                  const entryStages = ['collected', 'pending', 'result_entered', 'completed'];
                  const lockedStages = ['verified', 'authorized', 'dispatched'];
                  const allEntry = items.length > 0 && items.every(it => entryStages.includes(it.status));
                  // Controller override: edit a locked report in place (all items at the same locked status)
                  const canEditLocked = user?.permissions?.includes('results:edit_locked') || false;
                  const allLockedSame = items.length > 0 && lockedStages.includes(items[0].status) && items.every(it => it.status === items[0].status);
                  return allEntry || (canEditLocked && allLockedSame);
                })() ? (
                  <Tooltip title="Ctrl+Enter" arrow placement="bottom">
                    <Button size="small" variant="outlined"
                      startIcon={actionLoading ? <CircularProgress size={12} /> : <SaveIcon sx={{ fontSize: 14 }} />}
                      onClick={() => {
                        const s = dialogItem?.status || 'collected';
                        const target = ['collected', 'pending'].includes(s) ? 'completed' : s;
                        handleSaveResult(target);
                      }} disabled={actionLoading}
                      sx={{
                        textTransform: 'none', fontWeight: 600, borderRadius: 1.5, px: 1.5, fontSize: '0.75rem',
                        borderColor: theme.palette.divider, color: theme.palette.text.secondary,
                        '&:hover': { borderColor: theme.palette.text.primary, bgcolor: 'rgba(0,0,0,0.03)' },
                      }}>
                      Save
                    </Button>
                  </Tooltip>
                ) : (
                  <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontSize: '0.625rem', mr: 0.5 }}>
                    Locked after verification — use Reopen to edit
                  </Typography>
                )}
                {(() => {
                  const cs = dialogItem?.status || 'collected';
                  const stageActive = (k: string) => activeStages.includes(k);
                  const actions = [
                    // 'Enter' only when status is 'collected' (not yet entered)
                    { label: 'Enter', status: 'completed', variant: 'contained' as const, color: theme.palette.primary.main, show: cs === 'collected' && user?.permissions?.includes('results:entry') && stageActive('entry') },
                    // 'Verify' only after results have been entered (and Verification is enabled in the workflow)
                    // 'Verify' only when verification is the next step (skipped stages shorten the chain)
                    { label: 'Verify', status: 'verified', variant: 'outlined' as const, color: '#0F766E', show: canAdvanceTo(cs, 'verified') && user?.permissions?.includes('results:verify') && stageActive('verification') },
                    // 'Authorize' only when authorization is the next step (works even without verification)
                    { label: 'Authorize', status: 'authorized', variant: 'outlined' as const, color: '#7C3AED', show: canAdvanceTo(cs, 'authorized') && user?.permissions?.includes('results:authorize') && stageActive('authorization') },
                    // 'Dispatch' — finalize the report (next step, or re-dispatch of an already-dispatched report)
                    { label: 'Dispatch', status: 'dispatched', variant: 'outlined' as const, color: '#DC2626', show: (canAdvanceTo(cs, 'dispatched') || cs === 'dispatched') && user?.permissions?.includes('results:dispatch') && stageActive('dispatch') },
                    // 'Reopen' — supervisor override for verified/authorized reports; entry, reopen or edit_locked role can reopen dispatched
                    { label: 'Reopen', status: 'reopen', variant: 'outlined' as const, color: '#D97706', show: (['verified', 'authorized'].includes(cs) && (user?.permissions?.includes('results:reopen') || user?.permissions?.includes('results:edit_locked'))) || (cs === 'dispatched' && (user?.permissions?.includes('results:entry') || user?.permissions?.includes('results:reopen') || user?.permissions?.includes('results:edit_locked'))) },
                  ];
                  return actions.filter(a => a.show).map(action => action.status === 'reopen' ? (
                    <Button key="reopen" variant="outlined" size="small"
                      onClick={handleReopenItem} disabled={actionLoading}
                      sx={{
                        textTransform: 'none', fontWeight: 600, borderRadius: 1.5, px: 2, fontSize: '0.75rem',
                        borderColor: '#D97706' + '60', color: '#D97706', '&:hover': { borderColor: '#D97706', bgcolor: '#D97706' + '08' },
                      }}>
                      {actionLoading ? <CircularProgress size={12} sx={{ mr: 0.5 }} /> : null}Reopen
                    </Button>
                  ) : (
                    <Button key={action.status} variant={action.variant} size="small"
                      onClick={() => handleSaveResult(action.status)} disabled={actionLoading}
                      sx={{
                        textTransform: 'none', fontWeight: 600, borderRadius: 1.5, px: 2, fontSize: '0.75rem',
                        ...(action.variant === 'contained'
                          ? { bgcolor: action.color, '&:hover': { bgcolor: action.color + 'CC', boxShadow: `0 2px 8px ${action.color}40` } }
                          : { borderColor: action.color + '60', color: action.color, '&:hover': { borderColor: action.color, bgcolor: action.color + '08' } }),
                      }}>
                      {actionLoading ? <CircularProgress size={12} sx={{ mr: 0.5 }} /> : null}{action.label}
                    </Button>
                  ));
                })()}
              </Box>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* ── Verify Confirmation Dialog ────────────────────── */}
      <Dialog open={dialogType === 'confirm_verify'} onClose={() => setDialogType(null)} maxWidth="xs"
        slotProps={{ paper: { sx: { borderRadius: 3 } } }}>
        <DialogTitle sx={{ fontWeight: 700, color: theme.palette.text.primary }}>Confirm Verify</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
            Are you sure you want to verify <strong>{selectedTests.size}</strong> selected test(s)?
            This will mark them as verified in the system.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDialogType(null)} sx={{ color: theme.palette.text.secondary, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>Cancel</Button>
          <Button onClick={async () => { setDialogType(null); await handleVerify(); }} variant="contained"
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', bgcolor: '#16A34A', '&:hover': { bgcolor: '#15803D' } }}>
            {actionLoading ? <CircularProgress size={14} sx={{ mr: 0.5, color: 'white' }} /> : null}Verify
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Dispatch Confirmation Dialog ──────────────────── */}
      <Dialog open={dialogType === 'confirm_dispatch'} onClose={() => setDialogType(null)} maxWidth="xs"
        slotProps={{ paper: { sx: { borderRadius: 3 } } }}>
        <DialogTitle sx={{ fontWeight: 700, color: theme.palette.text.primary }}>Confirm Dispatch</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
            Are you sure you want to dispatch <strong>{selectedTests.size}</strong> selected test(s)?
            The report will be finalized and handed over to the patient.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDialogType(null)} sx={{ color: theme.palette.text.secondary, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>Cancel</Button>
          <Button onClick={async () => { setDialogType(null); await handleDispatch(); }} variant="contained"
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', bgcolor: '#DC2626', '&:hover': { bgcolor: '#B91C1C' } }}>
            {actionLoading ? <CircularProgress size={14} sx={{ mr: 0.5, color: 'white' }} /> : null}Dispatch
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Cancel / Special Cancel Dialog ────────────────── */}
      <Dialog open={dialogType === 'cancel' || dialogType === 'special_cancel'} onClose={() => { if (!actionLoading) closeDialog(); }} maxWidth="sm" fullWidth
        slotProps={{ paper: { sx: { borderRadius: 3 } } }}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, fontWeight: 700, color: theme.palette.text.primary }}>
          {dialogType === 'special_cancel' ? <BlockIcon sx={{ color: '#991B1B' }} /> : <CancelIcon sx={{ color: '#DC2626' }} />}
          {dialogType === 'special_cancel' ? 'Special Cancel Test' : 'Cancel Test'}
        </DialogTitle>
        <DialogContent>
          {dialogItem && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, borderRadius: 1.5, bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#FEF2F2', border: '1px solid', borderColor: isDark ? 'rgba(239,68,68,0.2)' : '#FECACA' }}>
                <WarningAmberIcon sx={{ color: '#DC2626', fontSize: 28 }} />
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 600, color: theme.palette.text.primary }}>{dialogItem.test?.name}</Typography>
                  <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Bill: {dialogBill?.billNo} | Lab: {dialogBill?.labNo || '-'}</Typography>
                </Box>
              </Box>

              <TextField label="Cancellation Reason *" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)}
                size="small" fullWidth multiline minRows={2} placeholder="Why is this test being cancelled?"
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5 } }} />

              <TextField label="Refund Amount (NPR)" type="number" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }}
                size="small" fullWidth placeholder="0 (no refund)"
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5 }, '& input[type="number"]::-webkit-outer-spin-button, & input[type="number"]::-webkit-inner-spin-button': { WebkitAppearance: 'none', margin: 0 }, '& input[type="number"]': { MozAppearance: 'textfield' } }} />
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={closeDialog} disabled={actionLoading} sx={{ color: theme.palette.text.secondary, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>Keep Test</Button>
          <Button onClick={() => handleCancelTest()} variant="contained" color="error" disabled={!cancelReason.trim() || actionLoading}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>
            {actionLoading ? <CircularProgress size={14} sx={{ mr: 0.5, color: 'white' }} /> : null}Cancel Test
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Service Detail Dialog ─────────────────────────── */}
      <Dialog open={dialogType === 'service_detail'} onClose={closeDialog} maxWidth="sm" fullWidth
        slotProps={{ paper: { sx: { borderRadius: 3 } } }}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontWeight: 700 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AccountBalanceIcon sx={{ color: theme.palette.primary.main }} />
            Service Details
          </Box>
          <IconButton size="small" onClick={closeDialog} sx={{ color: theme.palette.text.secondary }}><CloseIcon fontSize="small" /></IconButton>
        </DialogTitle>
        <DialogContent>
          {dialogBill && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {/* Patient Info */}
              <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC', border: '1px solid', borderColor: theme.palette.divider }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: theme.palette.text.primary }}>Patient Information</Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                  <Box><Typography variant="caption" sx={{ color: theme.palette.text.disabled, display: 'block' }}>Name</Typography><Typography variant="body2" sx={{ fontWeight: 500 }}>{getPatientName(dialogBill.patient as any)}</Typography></Box>
                  <Box><Typography variant="caption" sx={{ color: theme.palette.text.disabled, display: 'block' }}>Patient ID</Typography><Typography variant="body2" sx={{ fontWeight: 500, fontFamily: 'monospace' }}>{(dialogBill.patient as any).patientId}</Typography></Box>
                  <Box><Typography variant="caption" sx={{ color: theme.palette.text.disabled, display: 'block' }}>Mobile</Typography><Typography variant="body2" sx={{ fontWeight: 500 }}>{(dialogBill.patient as any).mobile}</Typography></Box>
                  <Box><Typography variant="caption" sx={{ color: theme.palette.text.disabled, display: 'block' }}>Bill No</Typography><Typography variant="body2" sx={{ fontWeight: 500, fontFamily: 'monospace', color: isDark ? '#A78BFA' : '#7C3AED' }}>{dialogBill.billNo}</Typography></Box>
                  <Box><Typography variant="caption" sx={{ color: theme.palette.text.disabled, display: 'block' }}>Lab No</Typography><Typography variant="body2" sx={{ fontWeight: 500, fontFamily: 'monospace', color: isDark ? '#34D399' : '#0F766E' }}>{dialogBill.labNo || '-'}</Typography></Box>
                  <Box><Typography variant="caption" sx={{ color: theme.palette.text.disabled, display: 'block' }}>Bill Date</Typography><Typography variant="body2" sx={{ fontWeight: 500 }}>{formatShortDate(dialogBill.billedAt)}</Typography></Box>
                </Box>
              </Box>

              {/* Bill Summary */}
              <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC', border: '1px solid', borderColor: theme.palette.divider }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: theme.palette.text.primary }}>Bill Summary</Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  {(dialogBill.items || []).map((item: any) => (
                    <Box key={item.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>{item.test?.name || 'Unknown Test'}</Typography>
                        <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
                          <StatusBadge status={item.status} size="small" />
                          {item.test?.department && <Typography variant="caption" sx={{ color: theme.palette.text.disabled }}>{item.test.department}</Typography>}
                        </Box>
                      </Box>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>NPR {item.netAmount?.toFixed(2) || '0.00'}</Typography>
                    </Box>
                  ))}
                  <Divider sx={{ my: 0.5 }} />
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>Subtotal</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>NPR {dialogBill.subTotal?.toFixed(2) || '0.00'}</Typography>
                  </Box>
                  {dialogBill.discount > 0 && (
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" sx={{ color: theme.palette.error.main }}>Discount</Typography>
                      <Typography variant="body2" sx={{ color: theme.palette.error.main }}>-NPR {dialogBill.discount?.toFixed(2) || '0.00'}</Typography>
                    </Box>
                  )}
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid', borderColor: theme.palette.divider, mt: 0.5, pt: 0.5 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Total</Typography>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>NPR {dialogBill.totalAmount?.toFixed(2) || '0.00'}</Typography>
                  </Box>
                </Box>
              </Box>

              {/* Payments */}
              {(dialogBill.payments || []).length > 0 && (
                <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC', border: '1px solid', borderColor: theme.palette.divider }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: theme.palette.text.primary }}>Payments</Typography>
                  {dialogBill.payments.map((p: any) => (
                    <Box key={p.id} sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>{p.paymentMode} {p.transactionId ? `(${p.transactionId})` : ''}</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 500, color: p.amount < 0 ? theme.palette.error.main : theme.palette.success.main }}>
                        {p.amount < 0 ? '-' : ''}NPR {Math.abs(p.amount).toFixed(2)}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={closeDialog} sx={{ color: theme.palette.text.secondary, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>Close</Button>
          <Button variant="contained" onClick={() => { closeDialog(); /* print placeholder */ }} startIcon={<PrintIcon />}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>Print Bill</Button>
        </DialogActions>
      </Dialog>

      {/* ── Email Report Dialog ───────────────────────────────── */}
      <Dialog open={dialogType === 'email_report'} onClose={() => { if (!actionLoading) closeDialog(); }} maxWidth="sm" fullWidth
        slotProps={{ paper: { sx: { borderRadius: 3 } } }}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, fontWeight: 700, color: theme.palette.text.primary }}>
          <EmailIcon sx={{ color: '#2563EB' }} />
          Send Report via Email
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            {/* Patient & Test Info */}
            {dialogBill && dialogItem && (
              <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC', border: '1px solid', borderColor: theme.palette.divider }}>
                <Typography variant="caption" sx={{ color: theme.palette.text.disabled, display: 'block', mb: 0.5 }}>Sending report for:</Typography>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>{getPatientName(dialogBill.patient as any)}</Typography>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                  {dialogItem.test?.name} | {dialogBill.billNo} | Lab: {dialogBill.labNo || '-'}
                </Typography>
              </Box>
            )}

            {/* Email To */}
            <TextField
              size="small"
              label="Recipient Email"
              type="email"
              fullWidth
              value={emailTo}
              onChange={(e) => setEmailTo(e.target.value)}
              placeholder="patient@example.com"
              slotProps={{
                input: {
                  startAdornment: <InputAdornment position="start"><EmailIcon sx={{ fontSize: 16, color: theme.palette.text.disabled }} /></InputAdornment>,
                },
              }}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5 } }}
            />

            {/* Include Header Toggle */}
            <FormControlLabel
              control={
                <Checkbox
                  checked={emailWithHeader}
                  onChange={(e) => setEmailWithHeader(e.target.checked)}
                  size="small"
                  sx={{ '&.Mui-checked': { color: '#2563EB' } }}
                />
              }
              label={<Typography variant="body2" sx={{ fontWeight: 500, color: theme.palette.text.secondary }}>Include letterhead/header in the report</Typography>}
            />

            {/* Info */}
            <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: isDark ? 'rgba(37,99,235,0.08)' : '#EFF6FF', border: '1px solid', borderColor: isDark ? 'rgba(37,99,235,0.2)' : '#BFDBFE' }}>
              <Typography variant="caption" sx={{ color: '#1E40AF', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <InfoIcon sx={{ fontSize: 14 }} />
                The report will be sent as an HTML email with test results, culture/AST data, and signatures. Make sure SMTP is configured in Settings &gt; Email.
              </Typography>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
          <Button onClick={closeDialog} sx={{ color: theme.palette.text.secondary, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={!emailTo || !emailTo.includes('@') || actionLoading}
            startIcon={actionLoading ? <CircularProgress size={14} /> : <EmailIcon />}
            onClick={async () => {
              if (!dialogItem || !emailTo) return;
              setActionLoading(true);
              try {
                // Send ALL selected tests at once in a single combined report
                const sendIds = selectedTests.size > 0 ? Array.from(selectedTests) : [dialogItem.id];
                const response = await emailApi.sendReport(sendIds, emailTo, emailWithHeader);
                const data = response?.data || response;
                if (data?.success) {
                  setSuccessMsg(`Report sent successfully to ${emailTo}`);
                  closeDialog();
                } else {
                  setError(data?.message || 'Failed to send report');
                }
              } catch (err: any) {
                setError(err.response?.data?.message || err.message || 'Failed to send email');
              } finally {
                setActionLoading(false);
              }
            }}
            sx={{
              borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem',
              bgcolor: '#2563EB', '&:hover': { bgcolor: '#1D4ED8' },
            }}
          >
            {actionLoading ? 'Sending...' : 'Send Report'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ═══════════════════ NOTIFICATIONS ════════════════════ */}
      <Snackbar open={!!error} autoHideDuration={5000} onClose={() => setError('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Box sx={{ bgcolor: isDark ? '#991B1B' : '#DC2626', color: 'white', px: 2.5, py: 1.5, borderRadius: 2, fontWeight: 500, fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 1, boxShadow: '0 4px 16px rgba(0,0,0,0.15)' }}>
          <span>⚠</span> {error}
        </Box>
      </Snackbar>
      <Snackbar open={!!successMsg} autoHideDuration={3000} onClose={() => setSuccessMsg('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Box sx={{ bgcolor: isDark ? '#065F46' : '#059669', color: 'white', px: 2.5, py: 1.5, borderRadius: 2, fontWeight: 500, fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 1, boxShadow: '0 4px 16px rgba(0,0,0,0.15)' }}>
          <span>✓</span> {successMsg}
        </Box>
      </Snackbar>
    </Box>
  );
}
