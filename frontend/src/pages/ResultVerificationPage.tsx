import { useState, useEffect, useMemo, useCallback, useRef, Fragment } from 'react';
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

import { useTheme } from '@mui/material/styles';

// Icons
import SearchIcon from '@mui/icons-material/Search';
import RefreshIcon from '@mui/icons-material/Refresh';
import VisibilityIcon from '@mui/icons-material/Visibility';
import EditNoteIcon from '@mui/icons-material/EditNote';
import VerifiedIcon from '@mui/icons-material/Verified';
import CancelIcon from '@mui/icons-material/Cancel';
import AssignmentIcon from '@mui/icons-material/Assignment';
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
import AddIcon from '@mui/icons-material/Add';
import ScienceIcon from '@mui/icons-material/Science';
import SaveIcon from '@mui/icons-material/Save';

// API & Utils
import {
  getBills, getDepartments, getBill, upsertResult, getResultHistory, cancelBillItem,
} from '../lib/api';
import { templateApi, signatureApi, methodApi, unitApi, organismApi, antibioticApi, siteApi, doctorApi } from '../lib/api-settings';
import { useAuthStore } from '../stores/auth-store';
import { formatShortDate, bsToAdDate, getPatientName } from '../lib/utils';
import ReportPreview, { DEFAULT_REPORT_TEMPLATE } from '../components/ReportPreview';
import type { Bill, BillItem, Department, TestParameter } from '../types';
import type { TemplateContent } from '../lib/templateTypes';
import { buildResultsTableTSV, buildCultureAstData, buildCultureAstString, buildReportObject } from '../lib/reportHelpers';

// ─── NepaliDatePicker ────────────────────────────────────────────
import NepaliDatePicker from '../components/NepaliDatePicker';
import NepaliDate from 'nepali-date-converter';

// ─── Constants ───────────────────────────────────────────────────

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Sample Collected' },
  { value: 'findings_entered', label: 'Findings Entered' },
  { value: 'verified', label: 'Verified' },
  { value: 'authorized', label: 'Authorized' },
  { value: 'dispatched', label: 'Dispatched' },
];

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; dot: string }> = {
  pending: { label: 'Sample Collected', color: '#92400E', bg: '#FFFBEB', dot: '#F59E0B' },
  collected: { label: 'Dept. Received', color: '#1E40AF', bg: '#EFF6FF', dot: '#3B82F6' },
  result_entered: { label: 'Findings Entered', color: '#166534', bg: '#F0FDF4', dot: '#22C55E' },
  completed: { label: 'Findings Entered', color: '#166534', bg: '#F0FDF4', dot: '#22C55E' },
  verified: { label: 'Verified', color: '#0F766E', bg: '#F0FDFA', dot: '#14B8A6' },
  authorized: { label: 'Authorized', color: '#6D28D9', bg: '#F5F3FF', dot: '#8B5CF6' },
  dispatched: { label: 'Dispatched', color: '#1E3A5F', bg: '#F1F5F9', dot: '#64748B' },
  cancelled: { label: 'Cancelled', color: '#7C3AED', bg: '#F5F3FF', dot: '#8B5CF6' },
};

const PRIMARY_ACTIONS = [
  { key: 'preview', label: 'Preview', icon: <VisibilityIcon sx={{ fontSize: 18 }} />, color: '#0F766E', permission: undefined },
  { key: 'edit', label: 'Edit', icon: <EditNoteIcon sx={{ fontSize: 18 }} />, color: '#2563EB', permission: 'results:entry' },
  { key: 'verify', label: 'Verify', icon: <VerifiedIcon sx={{ fontSize: 18 }} />, color: '#16A34A', permission: 'results:verify' },
  { key: 'authorize', label: 'Authorize', icon: <VerifiedIcon sx={{ fontSize: 18 }} />, color: '#7C3AED', permission: 'results:authorize' },
  { key: 'dispatch', label: 'Dispatch', icon: <AssignmentIcon sx={{ fontSize: 18 }} />, color: '#059669', permission: 'results:dispatch' },
];

const SECONDARY_ACTIONS = [
  { key: 'cancel', label: 'Test Cancel', icon: <CancelIcon sx={{ fontSize: 18 }} />, color: '#DC2626', permission: 'results:cancel' },
  { key: 'special_cancel', label: 'Special Cancel', icon: <BlockIcon sx={{ fontSize: 18 }} />, color: '#991B1B', permission: undefined },
  { key: 'pdf', label: 'Save As PDF', icon: <PictureAsPdfIcon sx={{ fontSize: 18 }} />, color: '#DC2626', permission: 'reports:read' },
  { key: 'email', label: 'Email', icon: <EmailIcon sx={{ fontSize: 18 }} />, color: '#2563EB', permission: 'reports:read' },
  { key: 'sms', label: 'SMS', icon: <SmsIcon sx={{ fontSize: 18 }} />, color: '#7C3AED', permission: 'reports:read' },
  { key: 'detail', label: 'Service Detail', icon: <InfoIcon sx={{ fontSize: 18 }} />, color: '#6B7280', permission: undefined },
];

type DialogType = 'preview' | 'edit' | 'cancel' | 'special_cancel' | 'service_detail' | 'confirm_verify' | null;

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
  serial: number;
  patientId: string;
  name: string;
  mobile: string;
  ageSex: string;
  labNo: string;
  billNo: string;
  billedAt: string;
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

  // Date range
  const todayBS = useMemo(() => {
    const n = NepaliDate.now();
    return n.format('YYYY-MM-DD');
  }, []);
  const [fromDate, setFromDate] = useState(todayBS);
  const [toDate, setToDate] = useState(todayBS);
  const [searchByDate, setSearchByDate] = useState(false);
  const [includeDays, setIncludeDays] = useState('');

  // ── Selection ─────────────────────────────────────────────────
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [selectedTests, setSelectedTests] = useState<Set<string>>(new Set());

  // ── Dialog State ──────────────────────────────────────────────
  const [dialogType, setDialogType] = useState<DialogType>(null);
  const [dialogItem, setDialogItem] = useState<BillItem | null>(null);
  const [dialogBill, setDialogBill] = useState<Bill | null>(null);
  const [resultValues, setResultValues] = useState<Record<string, string>>({});
  const [resultRemarks, setResultRemarks] = useState<Record<string, string>>({});
  const [statusHistory, setStatusHistory] = useState<any[]>([]);
  const [actionLoading, setActionLoading] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // ── Batch Edit State (useRef to avoid stale closures) ─────
  const batchQueueRef = useRef<string[]>([]);
  const batchIndexRef = useRef(0);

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
  }, []);

  // ── Culture Findings State ─────────────────────────────────
  const [cultureFindings, setCultureFindings] = useState<any[]>([]);

  // ── Multi-Item Edit State ─────────────────────────────────
  const [editItems, setEditItems] = useState<BillItem[]>([]);
  const [editValues, setEditValues] = useState<Record<string, Record<string, string>>>({});
  const [editRemarks, setEditRemarks] = useState<Record<string, Record<string, string>>>({});
  const [editCultureFindings, setEditCultureFindings] = useState<Record<string, any[]>>({});

  // ── Edit Dialog Column Config (from report template) ─────────
  const [editColumnConfig, setEditColumnConfig] = useState<Record<string, boolean>>({
    test: true, result: true, unit: true, refRange: true, method: true, flag: true, remarks: true,
  });

  // ── Column Resize State ─────────────────────────────────────
  const { startResize, getColWidths } = useResizableColumns({
    test: 200, refRange: 110, result: 160, unit: 65, method: 75, flag: 70, remarks: 100,
  }, 'result-verification');
  const colKeys = ['test', 'refRange', 'result', 'unit', 'method', 'flag', 'remarks'] as const;

  // ── Report Preview State ───────────────────────────────────────
  const [reportTemplate, setReportTemplate] = useState<TemplateContent>(DEFAULT_REPORT_TEMPLATE);
  const [reportData, setReportData] = useState<Record<string, string>>({});
  const [previewReport, setPreviewReport] = useState<any>(null);
  const [loadingTemplate, setLoadingTemplate] = useState(false);

  // ── Load Data ──────────────────────────────────────────────────
  useEffect(() => {
    Promise.all([loadBills(), loadDepartments()]);
  }, []);

  const loadBills = async () => {
    try {
      setLoading(true);
      const data = await getBills(1, 300, true);
      setBills(data);
    } catch { /* silent */ }
    finally { setLoading(false); }
  };

  const loadDepartments = async () => {
    try {
      const data = await getDepartments();
      setDepartments(data);
    } catch { /* silent */ }
  };

  // ── Derived Data ───────────────────────────────────────────────

  const patientRows = useMemo(() => {
    const map = new Map<string, PatientRow>();
    let serial = 0;
    for (const bill of bills) {
      for (const item of bill.items) {
        if (item.status === 'pending' || item.status === 'cancelled') continue;
        const patient = bill.patient;
        const key = patient.id;
        if (!map.has(key)) {
          serial++;
          map.set(key, {
            id: key, serial,
            patientId: patient.patientId,
            name: `${patient.title || ''} ${patient.firstName} ${patient.lastName}`.trim(),
            mobile: patient.mobile,
            ageSex: `${patient.age}${patient.ageUnit}/${patient.sex?.charAt(0) || ''}`,
            labNo: bill.labNo || '-',
            billNo: bill.billNo,
            billedAt: bill.billedAt,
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
    if (statusFilter !== 'all') {
      result = result.filter(p =>
        p.items.some(item => {
          if (statusFilter === 'pending') return item.status === 'pending';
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
    if (searchByDate && fromDate && toDate) {
      const fromAd = bsToAdDate(fromDate);
      const toAd = bsToAdDate(toDate);
      if (fromAd && toAd) {
        const from = new Date(fromAd);
        const to = new Date(toAd);
        to.setHours(23, 59, 59, 999);
        result = result.filter(p => { const d = new Date(p.billedAt); return d >= from && d <= to; });
      }
    }
    if (includeDays) {
      const days = parseInt(includeDays);
      if (!isNaN(days) && days > 0) {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - days);
        result = result.filter(p => new Date(p.billedAt) >= cutoff);
      }
    }
    return result;
  }, [patientRows, patientSearch, billNoSearch, statusFilter, selectedDepts, textSearch, searchByLabNo, searchByDate, fromDate, toDate, includeDays]);

  const testSpecs = useMemo(() => {
    if (!selectedPatientId) return [];
    const patient = filteredPatients.find(p => p.id === selectedPatientId);
    if (!patient) return [];
    return patient.items.map((item) => ({
      id: `${item.id}-spec`,
      billItemId: item.id,
      patientId: patient.patientId,
      testDate: formatShortDate(item.collectedAt || patient.billedAt),
      billNo: patient.billNo,
      testTime: item.collectedAt
        ? new Date(item.collectedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
        : formatShortDate(patient.billedAt),
      sampleNo: patient.labNo,
      testName: item.test?.name || 'Unknown Test',
      identificationNo: item.test?.department || '-',
      collectedBy: item.collectedBy || '-',
      resultBy: item.specimen?.testResults?.[0]?.performedBy || '-',
      verifiedBy: item.specimen?.testResults?.[0]?.verifiedBy || '-',
      status: item.status,
      selected: selectedTests.has(item.id),
    }));
  }, [selectedPatientId, filteredPatients, selectedTests]);

  // ── Selection Handlers ─────────────────────────────────────────

  const handleSelectPatient = useCallback((patientId: string) => {
    setSelectedPatientId(prev => prev === patientId ? null : patientId);
    setSelectedTests(new Set());
  }, []);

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

  const handleDeptToggle = useCallback((deptName: string) => {
    setSelectedDepts(prev => prev.includes(deptName) ? prev.filter(d => d !== deptName) : [...prev, deptName]);
  }, []);

  const handleClearFilters = useCallback(() => {
    setPatientSearch('');
    setBillNoSearch('');
    setStatusFilter('all');
    setSelectedDepts([]);
    setTextSearch('');
    setSearchByLabNo(false);
    setSearchByDate(false);
    setFromDate(todayBS);
    setToDate(todayBS);
    setIncludeDays('');
  }, [todayBS]);

  const hasActiveFilters = patientSearch || billNoSearch || statusFilter !== 'all' || selectedDepts.length > 0 || textSearch || searchByLabNo || searchByDate || includeDays;

  // ── Dialog Helpers ─────────────────────────────────────────────

  /** Build a data map for the ReportPreview from real patient/bill/result data */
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
    const params = item.test?.parameters || [];

    // Build tab-separated results table using shared utility
    const methodId = item.test?.methodId || '';
    const resultsTable = buildResultsTableTSV(params, values, rems, patientSex, methods, methodId);

    // Build culture/AST data using shared utilities
    const cultureFindings = item.specimen?.testResults?.[0]?.cultureFindings;
    const cultureAst = buildCultureAstString(cultureFindings || [], antibiotics, Object.values(organisms).map(name => ({ id: name, name, code: '' })));

    // Build signature fields from department signatures
    const sigFields: Record<string, string> = {};
    signatures.forEach((sig: any, idx: number) => {
      const num = idx + 1;
      const parts = [sig.name, sig.designation, sig.nmcNo].filter(Boolean);
      sigFields[`signature${num}`] = parts.join('\n') || sig.label || '';
      sigFields[`sigImg${num}`] = sig.signatureImage || '';
      sigFields[`sigLabel${num}`] = sig.label || '';
    });
    for (let i = signatures.length + 1; i <= 5; i++) {
      sigFields[`signature${i}`] = '_________________';
      sigFields[`sigImg${i}`] = '';
    }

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
      refDoctor: (patient as any).refDoctor || (bill as any).refDoctor || '',
      labNo: bill.labNo || '',
      reportNo: bill.billNo || '',
      billNo: bill.billNo || '',
      reportDate: formatShortDate(bill.billedAt),
      collectedDate: item.collectedAt ? formatShortDate(item.collectedAt) : formatShortDate(bill.billedAt),
      resultsTable,
      cultureAst,
      cultureAstTable: JSON.stringify(buildCultureAstData(cultureFindings || [], antibiotics, Object.values(organisms).map(name => ({ id: '', name, code: '' })))),
      footer: 'This is a computer-generated report and does not require a physical signature. Results should be interpreted by a qualified medical professional.',
      ...sigFields,
    };
  }, [methods, antibiotics, organisms]);

  const openDialog = useCallback(async (type: DialogType, itemId?: string) => {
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
      if (type === 'preview' || type === 'edit' || type === 'cancel' || type === 'special_cancel') {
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

      // For preview, fetch the department-specific template and build report data
      if (type === 'preview') {
        setLoadingTemplate(true);
        try {
          // Fetch site settings for org info
          let siteSettings: Record<string, string> = {};
          try {
            const { data: ss } = await siteApi.get();
            siteSettings = ss || {};
          } catch { /* no settings configured */ }

          const deptName = fullItem.test?.department || '';
          const category = deptName.toLowerCase().replace(/\s+/g, '_');
          let tpl: TemplateContent | null = null;

          // ── Helper to parse template content (handles both string and object) ──
          const parseContent = (raw: any): TemplateContent | null => {
            if (!raw) return null;
            const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
            return parsed?.elements ? parsed : null;
          };

          // 1. Try doctor-specific template (if patient has a referring doctor with a template)
          const patient = (billDetail as any).patient;
          const refDoctorId = patient?.refDoctorId;
          if (refDoctorId) {
            try {
              const { data: doctorWithTpl } = await doctorApi.getById(refDoctorId);
              if (doctorWithTpl?.reportTemplateId) {
                const { data: docTpl } = await templateApi.getById(doctorWithTpl.reportTemplateId);
                // Only use doctor's template if it is actually a report template
                if (docTpl?.type === 'report' && docTpl?.content) {
                  tpl = parseContent(docTpl.content);
                }
              }
            } catch { /* fall through */ }
          }

          // 2. Try department-specific template
          if (!tpl && category && category !== 'unknown') {
            try {
              const { data: tplData } = await templateApi.getByTypeCategory('report', category);
              if (tplData?.content) {
                tpl = parseContent(tplData.content);
              }
            } catch { /* fall through */ }
          }

          // 3. Try lab-wide default template
          if (!tpl) {
            try {
              const { data: defaultTpl } = await templateApi.getDefault('report');
              if (defaultTpl?.content) {
                tpl = parseContent(defaultTpl.content);
              }
            } catch { /* fall through */ }
          }

          // 4. Last resort: use the hardcoded fallback
          // Fetch department signatures for the preview
          let deptSignatures: any[] = [];
          try {
            const deptId = fullItem.test?.departmentId || '';
            if (deptId) {
              const { data: sigs } = await signatureApi.listByDept(deptId);
              deptSignatures = sigs;
            }
          } catch { /* no signatures configured */ }

          setReportTemplate(tpl || DEFAULT_REPORT_TEMPLATE);
          // Extract column config from the loaded template
          if (tpl) {
            const tableEl = tpl.elements?.find((el: any) => el.dynamicField === 'resultsTable');
            if (tableEl?.resultsColumns) {
              setEditColumnConfig(tableEl.resultsColumns as Record<string, boolean>);
            }
          }
          setReportData(buildReportData(billDetail, fullItem, values, remarks, deptSignatures, siteSettings));
          setPreviewReport(buildReportObject(billDetail, fullItem, values, remarks, methods));
        } catch { /* fallback template already set */ }
        setLoadingTemplate(false);
      }

      setDialogType(type);
      setCancelReason('');
      setRefundAmount('');
    } catch (err: any) {
      setError(err.message || 'Failed to load item details');
    } finally {
      setActionLoading(false);
    }
  }, [selectedTests, bills, buildReportData]);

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
  }, []);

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

        const params = fullItem.test?.parameters || [];
        const prs = fullItem.specimen?.testResults?.[0]?.parameterResults || [];
        const results = params
          .filter((p: TestParameter) => !p.isHeading)
          .map((p: TestParameter) => {
            const existingPr = prs.find((pr: any) => pr.parameterId === p.id);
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

    await loadBills();
    setActionLoading(false);
    if (successCount > 0) setSuccessMsg(`${successCount} test(s) verified successfully${failCount > 0 ? ` (${failCount} failed)` : ''}`);
    if (failCount > 0 && successCount === 0) setError(`Failed to verify ${failCount} test(s)`);
    setSelectedTests(new Set());
  }, [selectedTests, bills, user]);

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
      await loadBills();
      closeDialog();
      setSuccessMsg(`Test cancelled${parseFloat(refundAmount) ? ' with refund' : ''}`);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to cancel test');
    } finally {
      setActionLoading(false);
    }
  }, [dialogItem, cancelReason, refundAmount, user, loadBills, closeDialog]);

  const handleSaveResult = useCallback(async (targetStatus: string) => {
    setActionLoading(true);
    try {
      // Multi-item edit: save ALL items at once
      if (editItems.length > 0) {
        const savePromises = editItems.map(async (item) => {
          const params = item.test?.parameters || [];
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
        await loadBills();
        setSuccessMsg(`${editItems.length} test${editItems.length > 1 ? 's' : ''} saved as "${STATUS_CONFIG[targetStatus]?.label || targetStatus}"`);
        closeDialog();
        return;
      }

      // Single-item save (preview, cancel, etc.)
      if (!dialogItem) return;
      const params = dialogItem.test?.parameters || [];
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
      await loadBills();
      closeDialog();
      setSuccessMsg(`Test saved as "${STATUS_CONFIG[targetStatus]?.label || targetStatus}"`);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save result');
    } finally {
      setActionLoading(false);
    }
  }, [editItems, editValues, editRemarks, editCultureFindings, dialogItem, resultValues, resultRemarks, cultureFindings, user, loadBills, closeDialog]);

  // ── Action Button Dispatcher ──────────────────────────────────

  const handleActionButton = useCallback(async (key: string) => {
    // Require at least one selected test for most actions
    if (['preview', 'edit', 'verify', 'authorize', 'dispatch', 'cancel', 'detail', 'pdf', 'special_cancel', 'email', 'sms'].includes(key) && selectedTests.size === 0) {
      setError('Please select at least one test from the table');
      return;
    }

    // For multi-select batch actions, all selected tests must have the same status
    if (selectedTests.size > 1 && ['preview', 'edit', 'verify', 'authorize', 'dispatch'].includes(key)) {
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
      case 'verify':
        setDialogType('confirm_verify');
        break;
      case 'cancel':
        await openDialog('cancel');
        break;
      case 'detail':
        await openDialog('service_detail');
        break;
      case 'authorize':
        await openDialog('edit');
        break;
      case 'dispatch':
        await openDialog('edit');
        break;
      case 'pdf':
        setSuccessMsg('📄 PDF generation will be available soon');
        break;
      case 'special_cancel':
        await openDialog('special_cancel');
        break;
      case 'email':
        setSuccessMsg('📧 Email functionality coming soon');
        break;
      case 'sms':
        setSuccessMsg('📱 SMS functionality coming soon');
        break;
      default:
        break;
    }
  }, [selectedTests, openDialog]);

  // ── Status Color Helper ────────────────────────────────────────

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'result_entered': case 'completed': return { text: '#DC2626', dot: '#DC2626', bg: '#FEF2F2', label: 'Findings Completed' };
      case 'dispatched': return { text: '#EA580C', dot: '#EA580C', bg: '#FFF7ED', label: 'Dispatched' };
      case 'verified': return { text: '#16A34A', dot: '#16A34A', bg: '#F0FDF4', label: 'Verified' };
      case 'authorized': return { text: '#6D28D9', dot: '#8B5CF6', bg: '#F5F3FF', label: 'Authorized' };
      case 'cancelled': return { text: '#7C3AED', dot: '#7C3AED', bg: '#F5F3FF', label: 'Cancelled' };
      case 'collected': return { text: '#2563EB', dot: '#2563EB', bg: '#EFF6FF', label: 'Collected' };
      case 'pending': return { text: '#92400E', dot: '#F59E0B', bg: '#FFFBEB', label: 'Sample Collected' };
      default: return { text: '#6B7280', dot: '#6B7280', bg: '#F3F4F6', label: status };
    }
  };

  // ── Styles ─────────────────────────────────────────────────────

  const sectionTitleSx = {
    fontSize: '0.625rem', fontWeight: 700, textTransform: 'uppercase' as const,
    letterSpacing: '0.06em', color: theme.palette.text.secondary, mb: 0.5,
  };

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
    fontWeight: 700, fontSize: '0.625rem', textTransform: 'uppercase' as const,
    letterSpacing: '0.04em', color: theme.palette.text.secondary,
    bgcolor: isDark ? theme.palette.background.default : '#F8FAFC',
    borderBottom: '2px solid', borderBottomColor: theme.palette.primary.main,
    py: 0.5, px: 0.75, whiteSpace: 'nowrap' as const,
  };

  const tdSx = {
    py: 0.5, px: 0.75, fontSize: '0.6875rem',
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, height: '100%' }}>

      {/* ═══════════════════ MAIN LAYOUT ══════════════════════ */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '175px 1fr' }, gap: 1, flex: 1, minHeight: 0 }}>

        {/* ── LEFT PANEL ───────────────────────────────────── */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, overflow: 'auto' }}>
          {/* Search & Status */}
          <Card sx={{ borderRadius: 1.5 }} variant="outlined">
            <CardContent sx={{ p: 0.75, '&:last-child': { pb: 0.75 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                <Typography sx={{ ...sectionTitleSx, mb: 0 }}>Search & Filter</Typography>
                {hasActiveFilters && (
                  <Tooltip title="Clear all filters">
                    <FilterListOffIcon
                      onClick={handleClearFilters}
                      sx={{
                        fontSize: 13, cursor: 'pointer',
                        color: theme.palette.primary.main,
                        '&:hover': { color: theme.palette.primary.dark },
                        transition: 'color 0.15s ease',
                      }}
                    />
                  </Tooltip>
                )}
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                <TextField size="small" placeholder="Patient..." value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 13, color: theme.palette.text.disabled }} /></InputAdornment> } }}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1, fontSize: '0.6875rem', bgcolor: isDark ? theme.palette.background.default : '#FFFFFF' } }} />
                <TextField size="small" placeholder="Bill No..." value={billNoSearch}
                  onChange={(e) => setBillNoSearch(e.target.value)}
                  slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 13, color: theme.palette.text.disabled }} /></InputAdornment> } }}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1, fontSize: '0.6875rem', bgcolor: isDark ? theme.palette.background.default : '#FFFFFF' } }} />
              </Box>
            </CardContent>
          </Card>

          {/* Text Search */}
          <Card sx={{ borderRadius: 1.5 }} variant="outlined">
            <CardContent sx={{ p: 0.75, '&:last-child': { pb: 0.75 } }}>
              <Typography sx={{ ...sectionTitleSx, mb: 0.25 }}>Text Search</Typography>
              <TextField size="small" placeholder="Search..." value={textSearch}
                onChange={(e) => setTextSearch(e.target.value)} fullWidth
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1, fontSize: '0.6875rem', bgcolor: isDark ? theme.palette.background.default : '#FFFFFF' } }} />
              <FormControlLabel label="By Lab No"
                control={<Checkbox size="small" checked={searchByLabNo} onChange={(e) => setSearchByLabNo(e.target.checked)} sx={{ '&.Mui-checked': { color: theme.palette.primary.main }, p: 0.25 }} />}
                sx={{ '& .MuiFormControlLabel-label': { fontSize: '0.625rem' }, mt: 0, ml: 0 }} />
            </CardContent>
          </Card>

          {/* Status Filters */}
          <Card sx={{ borderRadius: 1.5 }} variant="outlined">
            <CardContent sx={{ p: 0.75, '&:last-child': { pb: 0.75 } }}>
              <Typography sx={{ ...sectionTitleSx, mb: 0.25 }}>Status</Typography>
              <FormControl component="fieldset" size="small">
                <RadioGroup value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} sx={{ gap: 0 }}>
                  {STATUS_FILTERS.map((sf) => (
                    <FormControlLabel key={sf.value} value={sf.value} label={sf.label}
                      control={<Radio size="small" sx={{ py: 0, '&.Mui-checked': { color: theme.palette.primary.main } }} />}
                      sx={{ '& .MuiFormControlLabel-label': { fontSize: '0.6875rem', fontWeight: statusFilter === sf.value ? 600 : 400 } }} />
                  ))}
                </RadioGroup>
              </FormControl>
            </CardContent>
          </Card>

          {/* Departments */}
          <Card variant="outlined" sx={{ borderRadius: 1.5, flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <CardContent sx={{ p: 0.75, '&:last-child': { pb: 0.75 }, flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
              <Typography sx={{ ...sectionTitleSx, mb: 0.25 }}>Departments</Typography>
              <Box sx={{ overflow: 'auto', flex: 1, display: 'flex', flexDirection: 'column' }}>
                {departments.length === 0 ? (
                  <Typography variant="caption" sx={{ color: theme.palette.text.disabled, display: 'block', textAlign: 'center', py: 1 }}>No departments</Typography>
                ) : departments.map((dept) => (
                  <FormControlLabel key={dept.id} label={dept.name}
                    control={<Checkbox size="small" checked={selectedDepts.includes(dept.name)} onChange={() => handleDeptToggle(dept.name)} sx={{ py: 0, '&.Mui-checked': { color: theme.palette.primary.main } }} />}
                    sx={{ width: '100%', '& .MuiFormControlLabel-label': { fontSize: '0.6875rem' } }} />
                ))}
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* ── RIGHT PANEL ──────────────────────────────────── */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, minHeight: 0 }}>

          {/* ── Date Range & Actions (merged) ─────────────── */}
          <Box sx={{
            display: 'flex', flexWrap: 'wrap', gap: 0.75, alignItems: 'center',
            p: 1, borderRadius: 2,
            bgcolor: isDark ? 'rgba(30,58,95,0.12)' : '#F0F4F8',
            border: '1px solid', borderColor: isDark ? 'rgba(30,58,95,0.3)' : '#E2E8F0',
          }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, color: theme.palette.text.secondary, fontSize: '0.625rem' }}>From</Typography>
              <Box sx={{ width: 95 }}><NepaliDatePicker value={fromDate} onChange={setFromDate} size="small" /></Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, color: theme.palette.text.secondary, fontSize: '0.625rem' }}>To</Typography>
              <Box sx={{ width: 95 }}><NepaliDatePicker value={toDate} onChange={setToDate} size="small" /></Box>
            </Box>
            <FormControlLabel label={<Typography variant="caption" sx={{ fontSize: '0.625rem', fontWeight: 500 }}>Date</Typography>}
              control={<Checkbox size="small" checked={searchByDate} onChange={(e) => setSearchByDate(e.target.checked)} sx={{ '&.Mui-checked': { color: theme.palette.primary.main }, p: 0.25 }} />} sx={{ mr: 0 }} />
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, color: theme.palette.text.secondary, fontSize: '0.625rem' }}>&gt;</Typography>
              <TextField type="number" size="small" value={includeDays} onChange={(e) => setIncludeDays(e.target.value)} onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }} placeholder="0"
                sx={{ width: 50, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.6875rem', bgcolor: isDark ? theme.palette.background.default : '#FFFFFF' } }} />
              <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontSize: '0.625rem' }}>days</Typography>
            </Box>
            <Button variant="outlined" size="small" onClick={loadBills} sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.6875rem', minWidth: 0, px: 1, py: 0.25 }}><RefreshIcon sx={{ fontSize: 14 }} /></Button>
            <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />
            {/* Primary Actions Row: Preview, Edit, Verify, Authorize, Dispatch */}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, alignItems: 'center' }}>
              {PRIMARY_ACTIONS
                .filter(btn => !btn.permission || user?.permissions?.includes(btn.permission))
                .map((btn) => (
                  <Tooltip key={btn.key} title={btn.label}>
                    <Button size="small" variant="text" startIcon={btn.icon} onClick={() => handleActionButton(btn.key)}
                      sx={actionBtnSx(btn.color)}>{btn.label}</Button>
                  </Tooltip>
                ))}
            </Box>
            <Divider orientation="vertical" flexItem sx={{ mx: 0.25 }} />
            {/* Secondary Actions Row: Cancel, PDF, Email, SMS, Detail, Special Cancel */}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, alignItems: 'center' }}>
              {SECONDARY_ACTIONS
                .filter(btn => !btn.permission || user?.permissions?.includes(btn.permission))
                .map((btn) => (
                  <Tooltip key={btn.key} title={btn.label}>
                    <Button size="small" variant="text" startIcon={btn.icon} onClick={() => handleActionButton(btn.key)}
                      sx={actionBtnSx(btn.color)}>{btn.label}</Button>
                  </Tooltip>
                ))}
            </Box>
            <FormControlLabel label={<Typography variant="caption" sx={{ fontSize: '0.5625rem', fontWeight: 500 }}>Ext.Preview</Typography>}
              control={<Checkbox size="small" sx={{ '&.Mui-checked': { color: theme.palette.primary.main }, p: 0.25 }} />} sx={{ mr: 0 }} />
            <FormControlLabel label={<Typography variant="caption" sx={{ fontSize: '0.5625rem', fontWeight: 500 }}>Emergency</Typography>}
              control={<Checkbox size="small" sx={{ '&.Mui-checked': { color: '#DC2626' }, p: 0.25 }} />} sx={{ mr: 0 }} />
          </Box>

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
                  <Typography sx={{ fontSize: '0.6875rem', fontWeight: 700, color: theme.palette.text.primary }}>Patients</Typography>
                  <Chip label={`${filteredPatients.length}`} size="small"
                    sx={{ height: 18, fontSize: '0.5625rem', fontWeight: 700, bgcolor: theme.palette.primary.main + '15', color: theme.palette.primary.main }} />
                </Box>
                <TableContainer sx={{ flex: 1, overflow: 'auto' }}>
                  <Table stickyHeader size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={thSx}>#</TableCell>
                        <TableCell sx={thSx}>ID</TableCell>
                        <TableCell sx={thSx}>Name</TableCell>
                        <TableCell sx={thSx}>Mobile</TableCell>
                        <TableCell sx={thSx}>Age/Sex</TableCell>
                        <TableCell sx={thSx}>Lab No</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {filteredPatients.length === 0 ? (
                        <TableRow><TableCell colSpan={6} sx={{ textAlign: 'center', py: 4 }}>
                          <Typography variant="body2" sx={{ color: theme.palette.text.disabled }}>No patients match your filters</Typography>
                        </TableCell></TableRow>
                      ) : filteredPatients.map((patient, idx) => {
                        const isSel = selectedPatientId === patient.id;
                        return (
                          <TableRow key={patient.id} hover onClick={() => handleSelectPatient(patient.id)}
                            sx={{
                              cursor: 'pointer',
                              bgcolor: isSel ? (isDark ? 'rgba(30,58,95,0.3)' : theme.palette.primary.main + '12') : idx % 2 === 1 ? (isDark ? 'rgba(255,255,255,0.02)' : '#FAFBFC') : 'transparent',
                              '&:hover': { bgcolor: isSel ? (isDark ? 'rgba(30,58,95,0.35)' : theme.palette.primary.main + '18') : (isDark ? 'rgba(30,58,95,0.12)' : '#F0F9FF') },
                              transition: 'background-color 0.1s ease',
                            }}>
                            <TableCell sx={tdSx}>
                              <Typography sx={{ fontSize: '0.6875rem', fontWeight: isSel ? 700 : 400, color: isSel ? theme.palette.primary.main : theme.palette.text.secondary }}>{patient.serial}</Typography>
                            </TableCell>
                            <TableCell sx={tdSx}>
                              <Typography sx={{ fontSize: '0.6875rem', fontWeight: 600, fontFamily: 'monospace', color: isDark ? '#60A5FA' : '#1E40AF' }}>{patient.patientId}</Typography>
                            </TableCell>
                            <TableCell sx={tdSx}>
                              <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: theme.palette.text.primary }}>{patient.name}</Typography>
                            </TableCell>
                            <TableCell sx={tdSx}>
                              <Typography sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary }}>{patient.mobile}</Typography>
                            </TableCell>
                            <TableCell sx={tdSx}>
                              <Typography sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary }}>{patient.ageSex}</Typography>
                            </TableCell>
                            <TableCell sx={tdSx}>
                              <Typography sx={{ fontSize: '0.6875rem', fontWeight: 600, fontFamily: 'monospace', color: isDark ? '#34D399' : '#0F766E' }}>{patient.labNo}</Typography>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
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
      </Box>

      {/* ═══════════════════ DIALOGS ══════════════════════════ */}

      {/* ── Preview — ReportPreview handles its own full-screen modal overlay ── */}
      {dialogType === 'preview' && dialogItem && dialogBill && (
        <>
          {loadingTemplate ? (
            <Box sx={{ position: 'fixed', inset: 0, zIndex: 1300, display: 'flex', justifyContent: 'center', alignItems: 'center', bgcolor: 'rgba(15,23,42,0.75)', backdropFilter: 'blur(4px)' }}>
              <CircularProgress size={32} />
            </Box>
          ) : (
            <ReportPreview
              isOpen={true}
              onClose={closeDialog}
              report={previewReport}
              template={reportTemplate}
              data={reportData}
            />
          )}

          {/* Status History — floating panel above the preview overlay */}
          {!loadingTemplate && statusHistory.length > 0 && (
            <Box sx={{ position: 'fixed', bottom: 20, right: 20, zIndex: 60, maxWidth: 320, maxHeight: 200, overflow: 'auto', bgcolor: '#FFFFFF', borderRadius: 1.5, boxShadow: '0 8px 24px rgba(0,0,0,0.15)', border: '1px solid #E2E8F0', p: 1.5 }}>
              <Typography sx={{ fontSize: '0.625rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748B', mb: 0.75 }}>Status History</Typography>
              <Box sx={{ position: 'relative', pl: 2 }}>
                <Box sx={{ position: 'absolute', left: 4, top: 6, bottom: 6, width: 2, bgcolor: '#E2E8F0' }} />
                {statusHistory.map((h: any, i: number) => {
                  const toCfg = STATUS_CONFIG[h.toStatus] || { dot: '#64748B', label: h.toStatus };
                  const fromCfg = STATUS_CONFIG[h.fromStatus] || { label: h.fromStatus };
                  return (
                    <Box key={i} sx={{ position: 'relative', pb: 1, '&:last-child': { pb: 0 } }}>
                      <Box sx={{ position: 'absolute', left: -17, top: 3, width: 10, height: 10, borderRadius: '50%', bgcolor: toCfg.dot, border: '2px solid #FFFFFF', zIndex: 1 }} />
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <Typography sx={{ fontSize: '0.625rem', fontWeight: 600, color: '#1E293B' }}>{h.changedBy || 'System'}</Typography>
                        <Typography sx={{ fontSize: '0.625rem', color: '#94A3B8' }}>{h.createdAt ? formatShortDate(h.createdAt) : ''}</Typography>
                      </Box>
                      <Typography sx={{ fontSize: '0.625rem', color: '#64748B' }}>
                        {h.fromStatus ? `${fromCfg.label} → ${toCfg.label}` : toCfg.label}{h.reason ? ` — ${h.reason}` : ''}
                      </Typography>
                    </Box>
                  );
                })}
              </Box>
            </Box>
          )}
        </>
      )}

      {/* ── Edit Dialog (Editable ParameterGrid) — ALL items at once ── */}
      <Dialog open={dialogType === 'edit'} onClose={() => { if (!actionLoading) closeDialog(); }} maxWidth={false} fullWidth
        slotProps={{ paper: { sx: { borderRadius: 2.5, m: 1, width: 'calc(100vw - 16px)', height: 'calc(100vh - 16px)', overflow: 'hidden' } } }}>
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
                      const patientSex = (dialogBill?.patient as any)?.sex?.toLowerCase() || '';
                      const allParams = item.test?.parameters || [];
                      const visibleParams = allParams.filter((p: any) =>
                        p.isHeading || p.gender === 'Both' || !p.gender || p.gender.toLowerCase() === patientSex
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
                                  <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.6875rem' }}>{param.referenceRange || '-'}</Typography>
                                )}
                                {colCfg.result && (
                                  inputType === 'select' ? (
                                    <Autocomplete freeSolo size="small" options={options}
                                      value={value || null}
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
                                          sx={{ '& .MuiOutlinedInput-root': { '& fieldset': { borderColor } } }} />
                                      } />
                                  ) : inputType === 'textarea' ? (
                                    <TextField size="small" value={value} onChange={(e) => (editItems.length > 0 ? handleEditValueChange(item.id, param.id, e.target.value) : handleValueChange(param.id, e.target.value))}
                                      fullWidth multiline minRows={1} maxRows={3} placeholder="Enter..."
                                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5, bgcolor: isDark ? theme.palette.background.default : 'white', fontSize: '0.8125rem', '& fieldset': { borderColor } } }} />
                                  ) : (
                                    <TextField size="small" type={inputType === 'number' ? 'number' : 'text'} value={value}
                                      onChange={(e) => (editItems.length > 0 ? handleEditValueChange(item.id, param.id, e.target.value) : handleValueChange(param.id, e.target.value))}
                                      fullWidth placeholder={inputType === 'number' ? '0.0' : 'Enter...'}
                                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5, bgcolor: isDark ? theme.palette.background.default : 'white', fontSize: '0.8125rem', '& fieldset': { borderColor } } }}
                                      slotProps={{ input: { sx: { fontWeight: isCritical ? 800 : isAbnormal ? 700 : 400, color: isCritical ? '#991B1B' : isAbnormal ? '#92400E' : 'inherit' } } }} />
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

                    {/* Status History */}
                    {statusHistory.length > 0 && (
                      <Box sx={{ mt: 2.5, px: 0.5 }}>
                        <Typography variant="caption" sx={{ fontWeight: 600, color: theme.palette.text.secondary, mb: 1, display: 'block' }}>Status History</Typography>
                        <Box sx={{ position: 'relative', pl: 2.5 }}>
                          <Box sx={{ position: 'absolute', left: 6, top: 8, bottom: 8, width: 2, bgcolor: theme.palette.divider }} />
                          {statusHistory.map((h: any, i: number) => {
                            const toCfg = STATUS_CONFIG[h.toStatus] || { dot: '#64748B', label: h.toStatus };
                            const fromCfg = STATUS_CONFIG[h.fromStatus] || { label: h.fromStatus };
                            return (
                              <Box key={i} sx={{ position: 'relative', pb: 1.5, '&:last-child': { pb: 0 } }}>
                                <Box sx={{ position: 'absolute', left: -22, top: 4, width: 12, height: 12, borderRadius: '50%', bgcolor: toCfg.dot, border: '2px solid', borderColor: theme.palette.background.paper, zIndex: 1 }} />
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                  <Typography sx={{ fontSize: '0.6875rem', fontWeight: 600, color: theme.palette.text.primary }}>{h.changedBy || 'System'}</Typography>
                                  <Typography sx={{ fontSize: '0.6875rem', color: theme.palette.text.disabled }}>{h.createdAt ? formatShortDate(h.createdAt) : ''}</Typography>
                                </Box>
                                <Typography sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary }}>
                                  {h.fromStatus ? `${fromCfg.label} → ${toCfg.label}` : toCfg.label}{h.reason ? ` — ${h.reason}` : ''}
                                </Typography>
                              </Box>
                            );
                          })}
                        </Box>
                      </Box>
                    )}
                  </Fragment>
                );
              })}
            </DialogContent>


            <DialogActions sx={{ px: 3, py: 2, borderTop: '1px solid', borderColor: theme.palette.divider, justifyContent: 'space-between' }}>
              <Button size="small" onClick={closeDialog} disabled={actionLoading} sx={{ color: theme.palette.text.secondary, textTransform: 'none', fontSize: '0.75rem' }}>Cancel</Button>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                {/* Always-visible Save button — advances from 'collected' to 'completed' so Verify appears next */}
                <Button size="small" variant="outlined"
                  startIcon={actionLoading ? <CircularProgress size={12} /> : <SaveIcon sx={{ fontSize: 14 }} />}
                  onClick={() => {
                    const s = dialogItem?.status || 'collected';
                    // If not yet entered, save advances to 'completed' so workflow continues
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
                {(() => {
                  const cs = dialogItem?.status || 'collected';
                  const actions = [
                    // 'Enter' only when status is 'collected' (not yet entered)
                    { label: 'Enter', status: 'completed', variant: 'contained' as const, color: theme.palette.primary.main, show: cs === 'collected' && user?.permissions?.includes('results:entry') },
                    // 'Verify' only after results have been entered
                    { label: 'Verify', status: 'verified', variant: 'outlined' as const, color: '#0F766E', show: ['result_entered', 'completed'].includes(cs) && user?.permissions?.includes('results:verify') },
                    // 'Authorize' only after verified
                    { label: 'Authorize', status: 'authorized', variant: 'outlined' as const, color: '#7C3AED', show: cs === 'verified' && user?.permissions?.includes('results:authorize') },
                    // 'Dispatch' only after authorized
                    { label: 'Dispatch', status: 'dispatched', variant: 'contained' as const, color: '#059669', show: cs === 'authorized' && user?.permissions?.includes('results:dispatch') },
                  ];
                  return actions.filter(a => a.show).map(action => (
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
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5 } }} />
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
