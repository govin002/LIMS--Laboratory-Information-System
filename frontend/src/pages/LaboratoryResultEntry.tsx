import { useState, useEffect, useMemo, useCallback, useRef, createRef } from 'react';
import { useResizableColumns } from '../hooks/useResizableColumns';
import { ResizableColumnHeaders } from '../components/ResizableColumnHeaders';
import { getFlagLevel, getFlagStyle, parseOptions, getInputType } from '../lib/lab';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Autocomplete from '@mui/material/Autocomplete';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import InputAdornment from '@mui/material/InputAdornment';
import Divider from '@mui/material/Divider';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import Avatar from '@mui/material/Avatar';
import { useTheme } from '@mui/material/styles';
import { useNavigate } from 'react-router-dom';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';
import SaveIcon from '@mui/icons-material/Save';
import VerifiedIcon from '@mui/icons-material/Verified';
import PrintIcon from '@mui/icons-material/Print';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import ClearIcon from '@mui/icons-material/Clear';
import ScienceIcon from '@mui/icons-material/Science';
import HistoryIcon from '@mui/icons-material/History';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Popover from '@mui/material/Popover';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Select from '@mui/material/Select';



import {
  getBills, getBill, upsertResult, getResultHistory, downloadPdfReport,
} from '../lib/api';
import { methodApi, siteApi, antibioticApi, organismApi } from '../lib/api-settings';
import { useAuthStore } from '../stores/auth-store';
import { formatDate, formatShortDate, getPatientName } from '../lib/utils';
import { loadPrintSettings, buildReportData } from '../lib/reportDataMapper';
import { buildResultsTableTSV, buildCultureAstData, buildReportObject } from '../lib/reportHelpers';
import { canTransitionTo } from '../../../shared/workflow';
import LetterheadReportPreview from '../components/LetterheadReportPreview';
import { buildLetterheadPreviewData, formatReportStamp, resolveSignatories, type LetterheadReportData } from '../lib/letterheadPreview';
import type { Bill, BillItem, TestParameter } from '../types';
import NepaliDate from 'nepali-date-converter';

// ─── Types ───────────────────────────────────────────────────────

interface PatientListItem {
  id: string;
  serial: number;
  patientId: string;
  name: string;
  ageSex: string;
  labNo: string;
  billNo: string;
  billedAt: string;
  billId: string;
  items: BillItem[];
}

// ─── Main Component ──────────────────────────────────────────────

export default function LaboratoryResultEntry() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { user } = useAuthStore();
  const navigate = useNavigate();

  // ── Data ───────────────────────────────────────────────────────
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // ── Filters ────────────────────────────────────────────────────
  const [patientSearch, setPatientSearch] = useState('');
  const [billNoSearch, setBillNoSearch] = useState('');

  // BS date
  const todayBS = useMemo(() => NepaliDate.now().format('YYYY-MM-DD'), []);

  // ── Patient Selection ─────────────────────────────────────────
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);

  // ── Result Entry State ────────────────────────────────────────
  const [billDetail, setBillDetail] = useState<Bill | null>(null);
  const [resultValues, setResultValues] = useState<Record<string, Record<string, string>>>({});
  const [remarks, setRemarks] = useState<Record<string, Record<string, string>>>({});
  const [statusHistory, setStatusHistory] = useState<Record<string, any[]>>({});
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  /** IDs of items that have been fully loaded */
  const [loadedItemIds, setLoadedItemIds] = useState<Set<string>>(new Set());

  // ── Culture / AST State (keyed by itemId) ────────────────
  const [cultureFindings, setCultureFindings] = useState<Record<string, any[]>>({});
  const [antibiotics, setAntibiotics] = useState<Record<string, any>>({});
  const [organisms, setOrganisms] = useState<any[]>([]);

  // ── Report Preview State ───────────────────────────────────
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [printDialogOpen, setPrintDialogOpen] = useState(false);
  const [printPreviewData, setPrintPreviewData] = useState<LetterheadReportData | null>(null);

  /** Lab-wide print settings — drives which columns appear on the report sheet. */
  const printSettings = loadPrintSettings();
  const reportColumnProps = {
    showFlags: printSettings.showFlags !== false,
    showUnit: printSettings.showUnit !== false,
    showRefRange: printSettings.showRefRange !== false,
    showMethod: printSettings.showMethod !== false,
    showSerialNum: printSettings.showSerialNum === true,
  };

  // ── Template Column Config (defaults — visual templates removed) ─
  const columnConfig: Record<string, boolean> = {
    test: true, result: true, unit: true, refRange: true, method: true, flag: true, remarks: false,
  };

  // ── Column Resize State ─────────────────────────────────────
  const { colPxWidths, startResize, getColWidths } = useResizableColumns({
    test: 220, result: 240, unit: 90, refRange: 180, method: 110, flag: 90, remarks: 160,
  }, 'result-entry');
  const colKeys = ['test', 'result', 'unit', 'refRange', 'method', 'flag', 'remarks'] as const;

  // ── Methods (for resolving method names) ─────────────────────
  const [methods, setMethods] = useState<Record<string, string>>({});

  useEffect(() => {
    methodApi.list().then(({ data }) => {
      const map: Record<string, string> = {};
      (data || []).forEach((m: any) => { if (m.id) map[m.id] = m.name; });
      setMethods(map);
    }).catch(() => {});
  }, []);

  // ── Load antibiotics & organisms for culture/AST ─────────────
  useEffect(() => {
    Promise.all([
      antibioticApi.list(),
      organismApi.list(),
    ]).then(([abRes, orgRes]) => {
      const map: Record<string, any> = {};
      (abRes.data || []).forEach((m: any) => { if (m.id) map[m.id] = m; });
      setAntibiotics(map);
      setOrganisms(orgRes.data || []);
    }).catch(() => {});
  }, []);

  // ── Enrichment state (fetched asynchronously for the preview) ─
  const [siteSettings, setSiteSettings] = useState<Record<string, string>>({});
  const [deptSignatures, setDeptSignatures] = useState<any[]>([]);

  // Reset enrichment when selecting a new patient
  useEffect(() => {
    setDeptSignatures([]);
    setSiteSettings({});
    setPrintPreviewData(null);
  }, [selectedPatientId]);

  // ── Build resultsTable TSV directly from currentParams (fallback) ─
  // Uses the shared utility from reportHelpers.
  // This is used as a fallback when currentItem.test?.parameters is somehow
  // empty but currentParams (which the grid uses) has data.
  const buildResultsTable = useCallback((
    params: TestParameter[],
    values: Record<string, string>,
    rems: Record<string, string>,
    patientSex: string,
    methodMap: Record<string, string>,
    defaultMethodId: string,
  ): string => {
    return buildResultsTableTSV(params, values, rems, patientSex, methodMap, defaultMethodId);
  }, []);

  // ── Live preview data — computed synchronously from form state ─
  // Build preview data combining ALL loaded items
  const previewData = useMemo((): Record<string, any> => {
    if (!billDetail || loadedItemIds.size === 0) return {};

    const loadedItems = billDetail.items.filter((i: any) => loadedItemIds.has(i.id));
    if (loadedItems.length === 0) return {};

    const patient = billDetail.patient || {};
    const patientName = getPatientName(patient);
    const patientSex = (patient.sex || '').toLowerCase();

    // Combine resultsTable from ALL items (with test name headers)
    const combinedTables: string[] = [];
    const combinedCFs: any[] = [];

    for (const item of loadedItems) {
      const values = resultValues[item.id] || {};
      const rems = remarks[item.id] || {};
      const params = item.test?.parameters || [];
      const methodId = item.test?.methodId || '';

      // Build TSV for this item's parameters
      const tsv = buildResultsTable(params, values, rems, patientSex, methods, methodId);
      if (tsv) {
        combinedTables.push(`${item.test?.name || 'Test'}\n${tsv}`);
      }

      // Collect culture findings
      const cfs = item.specimen?.testResults?.[0]?.cultureFindings;
      if (cfs && cfs.length > 0) {
        combinedCFs.push(...cfs);
      }
    }

    const combinedResultsTable = combinedTables.join('\n\n');

    // Build culture AST string from combined findings
    let cultureAst = '';
    if (combinedCFs.length > 0) {
      const cfLines: string[] = [];
      for (const cf of combinedCFs) {
        const organismName = cf.organism?.name || cf.organismId || '';
        const growth = cf.growth || '';
        const colony = cf.colonyCount || '';
        const cfRemarks = cf.remarks || '';
        cfLines.push(`Organism: ${organismName}${growth ? ` | Growth: ${growth}` : ''}${colony ? ` | Colony: ${colony}` : ''}${cfRemarks ? ` | Remarks: ${cfRemarks}` : ''}`);
        if (cf.astResults && cf.astResults.length > 0) {
          for (const ast of cf.astResults) {
            const abName = ast.antibiotic?.name || '';
            const abDisplay = abName || ast.antibioticId;
            const susc = ast.susceptibility || '';
            const mic = ast.micValue || '';
            cfLines.push(`  ${abDisplay}: ${susc}${mic ? ` (MIC: ${mic})` : ''}`);
          }
        }
        cfLines.push('');
      }
      cultureAst = cfLines.join('\n');
    }

    // Build signature fields from deptSignatures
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
    deptSignatures.forEach((sig: any, idx: number) => {
      // Use position if available, otherwise fall back to array index order
      const slot = POSITION_TO_SLOT[sig.position || ''] || (idx + 1);
      if (slot < 1 || slot > 5) return;
      const parts = [sig.name, sig.designation, sig.nmcNo].filter(Boolean);
      sigFields[`signature${slot}`] = parts.join('\n') || sig.label || '';
      sigFields[`sigImg${slot}`] = sig.signatureImage || '';
      sigFields[`sigLabel${slot}`] = sig.label || '';
    });

    const apiBase = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
    const logoFilename = siteSettings['lab_logo'];
    const letterheadFilename = siteSettings['lab_letterhead'];
    const firstItem = loadedItems[0];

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
      refDoctor: (patient as any).refDoctor || (billDetail as any).refDoctor || '',
      labNo: billDetail.labNo || '',
      reportNo: billDetail.billNo || '',
      billNo: billDetail.billNo || '',
      reportDate: formatShortDate(billDetail.billedAt),
      collectedDate: firstItem?.collectedAt ? formatShortDate(firstItem.collectedAt) : formatShortDate(billDetail.billedAt),
      resultsTable: combinedResultsTable,
      cultureAst,
      cultureAstTable: JSON.stringify(buildCultureAstData(combinedCFs, antibiotics, organisms)),
      footer: 'This is a computer-generated report and does not require a physical signature. Results should be interpreted by a qualified medical professional.',
      ...sigFields,
    };
  }, [billDetail, loadedItemIds, resultValues, remarks, deptSignatures, siteSettings, buildResultsTable, methods, antibiotics, organisms]);

  // ── Load enrichment data for the report preview (template, settings, signatures) ─
  const loadPreviewData = useCallback(async (): Promise<Record<string, string>> => {
    if (!billDetail || loadedItemIds.size === 0) return {};
    const firstItemId = Array.from(loadedItemIds)[0];
    const firstItem = billDetail.items.find((i: any) => i.id === firstItemId);
    if (!firstItem) return {};

    try {
      const ssResult = await siteApi.get().then(({ data }) => data || {}).catch(() => ({}));
      setSiteSettings(ssResult);
      // Department signatories removed — report PDFs render without signature blocks
      setDeptSignatures([]);
      return ssResult;
    } catch {
      setError('Failed to load report preview');
      return {};
    }
  }, [billDetail, loadedItemIds]);

  // ── Download report as PDF (standard pdf-export backend) ──
  const handleDownloadPdf = useCallback(async () => {
    if (!billDetail || loadedItemIds.size === 0) return;
    try {
      const loadedItems = billDetail.items.filter((i: any) => loadedItemIds.has(i.id));
      if (loadedItems.length === 0) return;
      const valsMap: Record<string, Record<string, string>> = {};
      const remsMap: Record<string, Record<string, string>> = {};
      for (const it of loadedItems) {
        valsMap[it.id] = resultValues[it.id] || {};
        remsMap[it.id] = remarks[it.id] || {};
      }
      const reportObj = buildReportObject(billDetail, loadedItems, valsMap, remsMap, methods);
      // Verified date: the latest verifiedAt across the covered items
      let verifiedDate = '';
      for (const it of loadedItems) {
        const va = it.specimen?.testResults?.[0]?.verifiedAt;
        if (va && (!verifiedDate || new Date(va).getTime() > new Date(verifiedDate).getTime())) {
          verifiedDate = formatShortDate(va);
        }
      }
      const data = await buildReportData(reportObj, previewData, loadPrintSettings(), true, {
        contactNo: billDetail.patient?.mobile || '',
        collectedDate: previewData.collectedDate || '',
        verifiedDate,
        reportingDate: previewData.reportDate || '',
        printedBy: user?.name || 'System',
        printedAt: formatReportStamp(new Date()),
        signatures: printPreviewData?.signatures || (await resolveSignatories(3)),
      });
      const billItemIds = loadedItems.map((i: any) => i.id);
      const blob = await downloadPdfReport({ ...data, billItemIds });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lab_report_${billDetail.labNo || 'export'}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to generate PDF');
    }
  }, [billDetail, loadedItemIds, resultValues, remarks, methods, previewData, printPreviewData, user]);

  // ── History Popover State ───────────────────────────────────
  const [historyAnchorEl, setHistoryAnchorEl] = useState<HTMLElement | null>(null);

  // ── Notifications ─────────────────────────────────────────────
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // ── Ref map for keyboard navigation ──────────────────────────
  const inputRefs = useRef<Record<string, React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>>>({});

  // ── Load Data ─────────────────────────────────────────────────
  useEffect(() => { loadBills(); }, []);

  const loadBills = async () => {
    try {
      setLoading(true);
      const data = await getBills(1, 300, true);
      setBills(data);
    } catch { /* silent */ }
    finally { setLoading(false); }
  };

  // ── Derived: Patient List ─────────────────────────────────────

  const patientList = useMemo(() => {
    const map = new Map<string, PatientListItem>();
    let serial = 0;
    for (const bill of bills) {
      for (const item of bill.items) {
        if (item.status === 'pending' || item.status === 'cancelled') continue;
        const p = bill.patient;
        const key = p.id;
        if (!map.has(key)) {
          serial++;
          map.set(key, {
            id: key, serial,
            patientId: p.patientId,
            name: `${p.title || ''} ${p.firstName} ${p.lastName}`.trim(),
            ageSex: `${p.age}${p.ageUnit}/${p.sex?.charAt(0) || ''}`,
            labNo: bill.labNo || '-',
            billNo: bill.billNo,
            billedAt: bill.billedAt,
            billId: bill.id,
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
    let result = patientList;
    if (patientSearch) {
      const q = patientSearch.toLowerCase();
      result = result.filter(p => p.name.toLowerCase().includes(q) || p.patientId.toLowerCase().includes(q));
    }
    if (billNoSearch) {
      const q = billNoSearch.toLowerCase();
      result = result.filter(p => p.billNo.toLowerCase().includes(q));
    }
    return result;
  }, [patientList, patientSearch, billNoSearch]);

  // ── Select Patient & Load Bill ───────────────────────────────
  const loadAbortRef = useRef<{ abort: () => void } | null>(null);

  const handleSelectPatient = useCallback(async (patientId: string) => {
    // Cancel any previous load in progress
    if (loadAbortRef.current) {
      loadAbortRef.current.abort();
    }

    setSelectedPatientId(patientId);
    setBillDetail(null);
    setResultValues({});
    setRemarks({});
    setCultureFindings({});
    setLoadedItemIds(new Set());

    const patient = filteredPatients.find(p => p.id === patientId);
    if (!patient || patient.items.length === 0) return;

    await loadBillDetail(patient.billId, patientId);
  }, [filteredPatients]);

  // ── Load Bill Detail (all items at once) ──────────────────────

  const loadBillDetail = async (billId: string, requestedPatientId?: string) => {
    setIsLoadingDetail(true);
    try {
      const detail = await getBill(billId);

      // Guard: if patient changed while loading, discard stale data
      if (requestedPatientId && requestedPatientId !== selectedPatientId) {
        setIsLoadingDetail(false);
        return;
      }
      setBillDetail(detail);

      // Initialize values for ALL items in this bill
      const newValues: Record<string, Record<string, string>> = {};
      const newRemarks: Record<string, Record<string, string>> = {};
      const newHistory: Record<string, any[]> = {};
      const newCultureFindings: Record<string, any[]> = {};
      const loadedIds = new Set<string>();

      for (const fullItem of detail.items) {
        if (fullItem.status === 'pending' || fullItem.status === 'cancelled') continue;
        loadedIds.add(fullItem.id);

        const values: Record<string, string> = {};
        const rems: Record<string, string> = {};
        if (fullItem.specimen?.testResults?.[0]?.parameterResults) {
          for (const pr of fullItem.specimen.testResults[0].parameterResults) {
            values[pr.parameterId] = pr.value || '';
            rems[pr.parameterId] = pr.remarks || '';
          }
        }
        newValues[fullItem.id] = values;
        newRemarks[fullItem.id] = rems;

        // Load existing culture findings for microbiology items
        const existingCFs = fullItem.specimen?.testResults?.[0]?.cultureFindings;
        if (existingCFs && existingCFs.length > 0) {
          newCultureFindings[fullItem.id] = existingCFs.map((cf: any) => ({
            _key: Math.random().toString(36).slice(2, 9),
            organismId: cf.organismId || cf.organism?.id || '',
            growth: cf.growth || '',
            colonyCount: cf.colonyCount || '',
            remarks: cf.remarks || '',
            astResults: (cf.astResults || []).map((ast: any) => ({
              _key: Math.random().toString(36).slice(2, 9),
              antibioticId: ast.antibioticId || ast.antibiotic?.id || '',
              susceptibility: ast.susceptibility || 'SENSITIVE',
              micValue: ast.micValue || '',
            })),
          }));
        }

        // Load history for each item
        try {
          const history = await getResultHistory(fullItem.id);
          newHistory[fullItem.id] = history || [];
        } catch {
          newHistory[fullItem.id] = [];
        }
      }

      setResultValues(newValues);
      setRemarks(newRemarks);
      setCultureFindings(newCultureFindings);
      setStatusHistory(newHistory);
      setLoadedItemIds(loadedIds);
    } catch {
      setError('Failed to load item details');
    } finally {
      setIsLoadingDetail(false);
    }
  };

  // ── Value Handlers ────────────────────────────────────────────

  const handleValueChange = useCallback((itemId: string, paramId: string, value: string) => {
    setResultValues(prev => ({
      ...prev,
      [itemId]: { ...(prev[itemId] || {}), [paramId]: value },
    }));
  }, []);

  const handleRemarksChange = useCallback((itemId: string, paramId: string, value: string) => {
    setRemarks(prev => ({
      ...prev,
      [itemId]: { ...(prev[itemId] || {}), [paramId]: value },
    }));
  }, []);

  // ── Keyboard Navigation: Tab to next field (within same item) ─
  const handleKeyDown = useCallback((
    e: React.KeyboardEvent,
    itemId: string,
    paramId: string,
    params: TestParameter[],
  ) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const nonHeadings = params.filter(p => !p.isHeading);
      const idx = nonHeadings.findIndex(p => p.id === paramId);
      if (idx < nonHeadings.length - 1) {
        const nextId = nonHeadings[idx + 1].id;
        const key = `${itemId}-${nextId}`;
        const ref = inputRefs.current[key];
        if (ref?.current) ref.current.focus();
      }
    }
  }, []);

  // ── Culture Finding Handlers (per-item) ───────────────────────

  const handleAddOrganism = useCallback((itemId: string) => {
    setCultureFindings(prev => ({
      ...prev,
      [itemId]: [...(prev[itemId] || []), {
        _key: Math.random().toString(36).slice(2, 9),
        organismId: '',
        growth: '',
        colonyCount: '',
        remarks: '',
        astResults: [],
      }],
    }));
  }, []);

  const handleRemoveOrganism = useCallback((itemId: string, cfKey: string) => {
    setCultureFindings(prev => ({
      ...prev,
      [itemId]: (prev[itemId] || []).filter(cf => cf._key !== cfKey),
    }));
  }, []);

  const handleUpdateOrgField = useCallback((itemId: string, cfKey: string, field: string, value: string) => {
    setCultureFindings(prev => ({
      ...prev,
      [itemId]: (prev[itemId] || []).map(cf =>
        cf._key === cfKey ? { ...cf, [field]: value } : cf
      ),
    }));
  }, []);

  const handleInitAstResults = useCallback((itemId: string, cfKey: string) => {
    setCultureFindings(prev => ({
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

  const handleUpdateAst = useCallback((itemId: string, cfKey: string, astKey: string, field: string, value: string) => {
    setCultureFindings(prev => ({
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

  // ── Compute item IDs that are Microbiology + have organism param ─
  const microbiologyItemIds = useMemo(() => {
    if (!billDetail) return new Set<string>();
    const ids = new Set<string>();
    for (const item of billDetail.items) {
      if (!loadedItemIds.has(item.id)) continue;
      const dept = (item.test?.department || '').toLowerCase();
      if (dept === 'microbiology' &&
        (item.test?.parameters || []).some((p: TestParameter) => p.inputType === 'organism')
      ) {
        ids.add(item.id);
      }
    }
    return ids;
  }, [billDetail, loadedItemIds]);

  // ── Save ALL Items ───────────────────────────────────────────

  const handleSave = useCallback(async (targetStatus: string) => {
    if (!billDetail || loadedItemIds.size === 0) return;
    setSaving(true);
    let savedCount = 0;
    try {
      const itemsToSave = billDetail.items.filter((i: any) => loadedItemIds.has(i.id));
      // Skip items that cannot move to the target status (e.g. an already-
      // AUTHORIZED report cannot be re-verified) — save the rest instead of
      // failing the whole batch. The backend enforces this too.
      const eligible = itemsToSave.filter((i: any) => canTransitionTo(i.status, targetStatus));
      const skippedCount = itemsToSave.length - eligible.length;

      await Promise.all(eligible.map(async (fullItem: any) => {
        const params = fullItem.test?.parameters || [];
        const itemCultureFindings = cultureFindings[fullItem.id] || [];
        const payload: any = {
          status: targetStatus,
          results: params
            .filter((p: TestParameter) => !p.isHeading)
            .map((p: TestParameter) => ({
              parameterId: p.id,
              value: resultValues[fullItem.id]?.[p.id] || '',
              isAbnormal: ['high', 'low', 'critical_high', 'critical_low'].includes(
                getFlagLevel(resultValues[fullItem.id]?.[p.id] || '', p.referenceRange)
              ),
              remarks: remarks[fullItem.id]?.[p.id] || null,
            })),
          ...(itemCultureFindings.length > 0 ? {
            cultureFindings: itemCultureFindings.map((cf: any) => ({
              organismId: cf.organismId || null,
              growth: cf.growth?.trim() || null,
              colonyCount: cf.colonyCount?.trim() || null,
              remarks: cf.remarks?.trim() || null,
              astResults: (cf.astResults || []).map((ast: any) => ({
                antibioticId: ast.antibioticId || null,
                susceptibility: ast.susceptibility || 'SENSITIVE',
                micValue: ast.micValue?.trim() || null,
              })),
            })),
          } : {}),
          performedBy: user?.name || 'System',
        };
        await upsertResult(fullItem.id, payload);
        savedCount++;
      }));

      await loadBills();
      setSuccessMsg(`${savedCount} test${savedCount > 1 ? 's' : ''} saved as "${targetStatus === 'completed' ? 'Entered' : 'Verified'}"${skippedCount > 0 ? ` (${skippedCount} skipped — cannot move to this status)` : ''}`);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save results');
    } finally {
      setSaving(false);
    }
  }, [billDetail, loadedItemIds, resultValues, remarks, cultureFindings, user, loadBills]);

  // ── Compute input refs for all loaded items' params ──────────

  useEffect(() => {
    if (!billDetail || loadedItemIds.size === 0) return;
    for (const fullItem of billDetail.items) {
      if (!loadedItemIds.has(fullItem.id)) continue;
      const params = fullItem.test?.parameters || [];
      for (const p of params) {
        if (!p.isHeading) {
          const key = `${fullItem.id}-${p.id}`;
          if (!inputRefs.current[key]) {
            inputRefs.current[key] = createRef<HTMLInputElement | HTMLTextAreaElement | null>();
          }
        }
      }
    }
  }, [billDetail, loadedItemIds]);

  // ── Get status color ─────────────────────────────────────────

  const getStatusColor = (status: string) => {
    const colors: Record<string, { light: { color: string; bg: string; dot: string }; dark: { color: string; bg: string; dot: string } }> = {
      collected:      { light: { color: '#1E40AF', bg: '#EFF6FF', dot: '#3B82F6' }, dark: { color: '#93C5FD', bg: 'rgba(30,64,175,0.25)', dot: '#3B82F6' } },
      result_entered: { light: { color: '#166534', bg: '#F0FDF4', dot: '#22C55E' }, dark: { color: '#86EFAC', bg: '#052E16', dot: '#22C55E' } },
      completed:      { light: { color: '#166534', bg: '#F0FDF4', dot: '#22C55E' }, dark: { color: '#86EFAC', bg: '#052E16', dot: '#22C55E' } },
      verified:       { light: { color: '#0F766E', bg: '#F0FDFA', dot: '#14B8A6' }, dark: { color: '#5EEAD4', bg: '#042F2E', dot: '#14B8A6' } },
    };
    const cfg = colors[status] || { light: { color: '#6B7280', bg: '#F3F4F6', dot: '#9CA3AF' }, dark: { color: '#9CA3AF', bg: 'rgba(255,255,255,0.06)', dot: '#9CA3AF' } };
    return isDark ? cfg.dark : cfg.light;
  };

  // ── Styles ────────────────────────────────────────────────────

  const resultInputSx = {
    '& .MuiOutlinedInput-root': {
      borderRadius: 1.5, fontSize: '0.9375rem',
      bgcolor: isDark ? theme.palette.background.default : '#FFFFFF',
      '& fieldset': { borderColor: theme.palette.divider, borderWidth: 1 },
      '&:hover fieldset': { borderColor: theme.palette.primary.light },
      '&.Mui-focused fieldset': { borderColor: theme.palette.primary.main, borderWidth: 2 },
    },
    '& .MuiOutlinedInput-input': {
      py: 1.25,
    },
  };
  const remarkInputSx = {
    '& .MuiOutlinedInput-root': {
      borderRadius: 1, fontSize: '0.75rem',
      bgcolor: 'transparent',
      '& fieldset': { borderColor: 'transparent', borderWidth: 1 },
      '&:hover fieldset': { borderColor: theme.palette.divider },
      '&.Mui-focused fieldset': { borderColor: theme.palette.primary.main, borderWidth: 1.5 },
    },
    '& .MuiOutlinedInput-input': {
      py: 0.75,
    },
  };

  // ── Render ─────────────────────────────────────────────────────

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 0, overflow: 'hidden' }}>
      {/* ═══════════════════ TOP CONTROL BAR ═══════════════════ */}
      <Box sx={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        flexWrap: 'wrap', gap: 1.5, px: 2, py: 1.25,
        bgcolor: theme.palette.background.paper,
        borderBottom: '1px solid', borderColor: theme.palette.divider,
        flexShrink: 0,
      }}>          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ScienceIcon sx={{ color: theme.palette.primary.main, fontSize: 26 }} />
            <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.125rem' }}>
              Laboratory Result Entry
            </Typography>
          </Box>
          <Divider orientation="vertical" flexItem />
          <TextField size="small" placeholder="Patient Search..." value={patientSearch}
            onChange={(e) => setPatientSearch(e.target.value)}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 16, color: theme.palette.text.disabled }} /></InputAdornment> } }}
            sx={{ minWidth: 220, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.8125rem', bgcolor: isDark ? theme.palette.background.default : '#F8FAFC' } }} />
          <TextField size="small" placeholder="Bill No..." value={billNoSearch}
            onChange={(e) => setBillNoSearch(e.target.value)}
            sx={{ width: 150, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.8125rem', bgcolor: isDark ? theme.palette.background.default : '#F8FAFC' } }} />
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box sx={{
            display: 'flex', alignItems: 'center', gap: 0.75,
            px: 1.25, py: 0.5, borderRadius: 1.5,
            bgcolor: isDark ? 'rgba(30,58,95,0.3)' : '#EFF4F8',
          }}>
            <Typography variant="caption" sx={{ fontSize: '0.625rem', color: theme.palette.text.disabled }}>Today</Typography>
            <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: theme.palette.text.primary }}>{todayBS}</Typography>
          </Box>
          <Tooltip title="Close">
            <IconButton size="small" onClick={() => navigate(-1)} sx={{ color: theme.palette.text.secondary, '&:hover': { bgcolor: theme.palette.action.hover } }}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {/* ═══════════════════ MAIN LAYOUT ═══════════════════════ */}
      <Box sx={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>

        {/* ── LEFT: Patient List (table-style) ───────────── */}
        <Box sx={{
          width: 260, flexShrink: 0, overflow: 'hidden',
          display: 'flex', flexDirection: 'column',
          borderRight: '1px solid', borderColor: theme.palette.divider,
          bgcolor: theme.palette.background.paper,
        }}>
          {/* Column header */}
          <Box sx={{
            flexShrink: 0,
            display: 'grid',
            gridTemplateColumns: '28px 1fr 60px',
            px: 1, py: 0.6,
            bgcolor: isDark ? 'rgba(30,58,95,0.2)' : '#F0F4F8',
            borderBottom: '2px solid', borderColor: theme.palette.primary.main,
          }}>
            <Typography variant="caption" sx={{ fontSize: '0.5rem', fontWeight: 700, color: theme.palette.text.secondary, textTransform: 'uppercase', letterSpacing: '0.06em' }}>#</Typography>
            <Typography variant="caption" sx={{ fontSize: '0.5rem', fontWeight: 700, color: theme.palette.text.secondary, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Patient / Lab ID</Typography>
            <Typography variant="caption" sx={{ fontSize: '0.5rem', fontWeight: 700, color: theme.palette.text.secondary, textTransform: 'uppercase', letterSpacing: '0.06em', textAlign: 'right' }}>Tests</Typography>
          </Box>

          {/* Patient list scroll area */}
          <Box sx={{ flex: 1, overflow: 'auto' }}>
          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress size={20} />
            </Box>
          ) : (
            <Box>
              {filteredPatients.length === 0 ? (
                <Typography variant="caption" sx={{ display: 'block', textAlign: 'center', py: 3, color: theme.palette.text.disabled }}>
                  No patients found
                </Typography>
              ) : filteredPatients.map((patient) => {
                const isSel = selectedPatientId === patient.id;
                const unenteredCount = patient.items.filter(i => i.status === 'collected' || i.status === 'result_entered').length;
                return (
                  <Box key={patient.id} onClick={() => handleSelectPatient(patient.id)}
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: '28px 1fr 60px',
                      alignItems: 'center',
                      px: 1, py: 0.7, cursor: 'pointer',
                      borderBottom: '1px solid', borderColor: theme.palette.divider,
                      bgcolor: isSel ? (isDark ? 'rgba(30,58,95,0.35)' : theme.palette.primary.main + '10') : 'transparent',
                      '&:hover': { bgcolor: isSel ? (isDark ? 'rgba(30,58,95,0.4)' : theme.palette.primary.main + '15') : (isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC') },
                      transition: 'background-color 0.1s ease',
                      borderLeft: isSel ? '2px solid' : '2px solid transparent',
                      borderLeftColor: isSel ? theme.palette.primary.main : 'transparent',
                    }}>
                    <Typography sx={{ fontSize: '0.5625rem', fontWeight: 500, color: isSel ? theme.palette.primary.main : theme.palette.text.disabled }}>
                      {patient.serial}
                    </Typography>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: '0.6875rem', fontWeight: 600, color: theme.palette.text.primary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', lineHeight: 1.3 }}>
                        {patient.name}
                      </Typography>
                      <Typography sx={{ fontSize: '0.5625rem', fontFamily: 'monospace', color: isDark ? '#34D399' : '#0F766E', fontWeight: 500, lineHeight: 1.3 }}>
                        {patient.labNo} · {patient.ageSex}
                      </Typography>
                    </Box>
                    <Box sx={{ justifySelf: 'end' }}>
                      {unenteredCount > 0 ? (
                        <Box sx={{
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                          minWidth: 18, height: 16, px: 0.5, borderRadius: 8,
                          fontSize: '0.5rem', fontWeight: 700,
                          bgcolor: theme.palette.warning.main + '20', color: theme.palette.warning.dark,
                        }}>
                          {unenteredCount}
                        </Box>
                      ) : (
                        <Typography sx={{ fontSize: '0.5rem', color: theme.palette.text.disabled }}>{patient.items.length}</Typography>
                      )}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          )}
          </Box>
        </Box>

        {/* ── RIGHT: Result Entry Workspace ─────────────────── */}
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>

          {!selectedPatientId ? (
            <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Box sx={{ textAlign: 'center' }}>
                <ScienceIcon sx={{ fontSize: 48, color: theme.palette.text.disabled, mb: 1, opacity: 0.3 }} />
                <Typography variant="body2" sx={{ color: theme.palette.text.disabled }}>
                  Select a patient from the list to begin result entry
                </Typography>
              </Box>
            </Box>
          ) : isLoadingDetail ? (
            <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CircularProgress size={24} />
            </Box>
          ) : (
            <>
              {/* ── Patient & Test Info Bar (all items shown) ──── */}
              {billDetail && (
                <Box sx={{
                  display: 'flex', alignItems: 'center', gap: 1.5,
                  px: 2, py: 1, flexShrink: 0,
                  borderBottom: '1px solid', borderColor: theme.palette.divider,
                  bgcolor: isDark ? 'rgba(30,58,95,0.1)' : '#F8FAFC',
                }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0, flexShrink: 0 }}>
                    <Avatar sx={{
                      bgcolor: theme.palette.primary.main, width: 36, height: 36, borderRadius: 1.5,
                      fontSize: '0.75rem', fontWeight: 700, flexShrink: 0,
                    }}>
                      {getPatientName(billDetail.patient as any).split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: '0.9375rem', fontWeight: 700, lineHeight: 1.3 }}>
                        {getPatientName(billDetail.patient as any)}
                      </Typography>
                      <Typography variant="caption" sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary, fontFamily: 'monospace', lineHeight: 1.3 }}>
                        {(billDetail.patient as any).patientId} · {(billDetail.patient as any).age}{(billDetail.patient as any).ageUnit}/{(billDetail.patient as any).sex?.charAt(0) || ''}
                      </Typography>
                    </Box>
                  </Box>

                  <Divider orientation="vertical" flexItem />

                  <Typography variant="caption" sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary, fontFamily: 'monospace', whiteSpace: 'nowrap', flexShrink: 0 }}>
                    Bill <Box component="span" sx={{ color: isDark ? '#A78BFA' : '#7C3AED', fontWeight: 700 }}>{billDetail.billNo}</Box>
                  </Typography>
                  <Typography variant="caption" sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary, fontFamily: 'monospace', whiteSpace: 'nowrap', flexShrink: 0 }}>
                    Lab <Box component="span" sx={{ color: isDark ? '#34D399' : '#0F766E', fontWeight: 700 }}>{billDetail.labNo || '-'}</Box>
                  </Typography>
                  <Typography variant="caption" sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary, whiteSpace: 'nowrap', flexShrink: 0 }}>
                    {formatShortDate(billDetail.billedAt)}
                  </Typography>

                  {/* Status badges for all items */}
                  <Box sx={{ display: 'flex', gap: 0.5 }}>
                    {Array.from(loadedItemIds).map(id => {
                      const item = billDetail.items.find((i: any) => i.id === id);
                      if (!item) return null;
                      const st = getStatusColor(item.status);
                      return (
                        <Chip key={id}
                          label={item.test?.name || 'Test'}
                          size="small"
                          sx={{
                            height: 20, fontSize: '0.625rem', fontWeight: 600,
                            bgcolor: st.bg, color: st.color,
                          }}
                        />
                      );
                    })}
                  </Box>

                  <Box sx={{ flex: 1 }} />

                  <Typography variant="caption" sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary, fontWeight: 700 }}>
                    {loadedItemIds.size} test{loadedItemIds.size !== 1 ? 's' : ''}
                  </Typography>
                </Box>
              )}

              {/* ── Result Entry Grid — ALL items shown ───── */}
              <Box sx={{ flex: 1, overflow: 'auto', px: 2, py: 1.25 }}>
                {/* Column Headers — resizable with drag handles */}
                <ResizableColumnHeaders
                  headers={[
                    columnConfig.test && { key: 'test', label: 'Parameter' },
                    columnConfig.result && { key: 'result', label: 'Result' },
                    columnConfig.unit && { key: 'unit', label: 'Unit' },
                    columnConfig.refRange && { key: 'refRange', label: 'Ref. Range' },
                    columnConfig.method && { key: 'method', label: 'Method' },
                    columnConfig.flag && { key: 'flag', label: 'Flag' },
                    columnConfig.remarks && { key: 'remarks', label: 'Notes' },
                  ].filter(Boolean) as { key: string; label: string }[]}
                  colWidthsCss={getColWidths(colKeys, columnConfig)}
                  onStartResize={startResize}
                  gap={0.25}
                />
                <Divider sx={{ mb: 0.25 }} />

                {!billDetail || loadedItemIds.size === 0 ? (
                  <Typography variant="body2" sx={{ textAlign: 'center', py: 4, color: theme.palette.text.disabled }}>
                    No parameters defined
                  </Typography>
                ) : (
                  <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                    {billDetail.items.filter((item: any) => loadedItemIds.has(item.id)).map((item: any, itemIdx: number) => {
                      const params = item.test?.parameters || [];
                      const methodId = item.test?.methodId || '';

                      // Test group header
                      return (
                        <Box key={item.id} sx={{ mb: itemIdx < Array.from(loadedItemIds).length - 1 ? 3 : 0 }}>
                          {/* Test name header with status */}
                          <Box sx={{
                            display: 'flex', alignItems: 'center', gap: 1.5,
                            py: 0.75, mb: 0.75,
                            borderBottom: '2px solid', borderColor: theme.palette.primary.main,
                          }}>
                            <ScienceIcon sx={{ fontSize: 18, color: theme.palette.primary.main }} />
                            <Typography sx={{ fontSize: '0.875rem', fontWeight: 700 }}>
                              {item.test?.name || 'Unknown Test'}
                            </Typography>
                            <Chip
                              label={item.status.replace(/_/g, ' ')}
                              size="small"
                              sx={{
                                height: 20, fontSize: '0.625rem', fontWeight: 700, textTransform: 'capitalize',
                                bgcolor: getStatusColor(item.status).bg,
                                color: getStatusColor(item.status).color,
                              }}
                            />
                            {item.status === 'pending' && (
                              <Typography variant="caption" sx={{ fontSize: '0.625rem', color: 'text.disabled', fontStyle: 'italic' }}>
                                (not yet collected)
                              </Typography>
                            )}
                          </Box>

                          {/* Parameters for this item */}
                          {params.length === 0 ? (
                            <Typography variant="caption" sx={{ display: 'block', textAlign: 'center', py: 2, color: theme.palette.text.disabled, fontStyle: 'italic' }}>
                              No parameters
                            </Typography>
                          ) : (
                            params.map((param: TestParameter, paramIdx: number) => {
                              if (param.isHeading) {
                                return (
                                  <Box key={param.id} sx={{ mt: paramIdx > 0 ? 1.25 : 0, mb: 0.25 }}>
                                    <Typography variant="caption" sx={{
                                      fontWeight: 800, color: theme.palette.primary.main,
                                      textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.6875rem',
                                    }}>
                                      {param.name}
                                    </Typography>
                                    <Divider sx={{ mt: 0.3 }} />
                                  </Box>
                                );
                              }

                              const inputType = getInputType(param);
                              const value = resultValues[item.id]?.[param.id] || '';
                              const remark = remarks[item.id]?.[param.id] || '';
                              const flagLevel = value ? getFlagLevel(value, param.referenceRange) : 'unknown';
                              const flagStyle = flagLevel !== 'unknown' ? getFlagStyle(flagLevel, isDark) : null;
                              const options = inputType === 'select' ? parseOptions(param.options) : [];
                              const inputKey = `${item.id}-${param.id}`;

                              return (
                                <Box key={param.id} sx={{
                                  display: 'grid',
                                  gridTemplateColumns: ['test', 'result', 'unit', 'refRange', 'method', 'flag', 'remarks']
                                    .filter(k => columnConfig[k])
                                    .map(k => `${colPxWidths[k] || 140}px`).join(' '),
                                  gap: 0.5, alignItems: 'center', p: 0.5, borderRadius: 0.75,
                                  bgcolor: flagLevel === 'critical_high' || flagLevel === 'critical_low'
                                    ? (isDark ? 'rgba(239,68,68,0.08)' : '#FEF2F2')
                                    : flagLevel === 'high' || flagLevel === 'low'
                                      ? (isDark ? 'rgba(245,158,11,0.08)' : '#FFFBEB')
                                      : 'transparent',
                                  '&:hover': { bgcolor: (isDark ? 'rgba(255,255,255,0.03)' : '#F1F5F9') },
                                }}>
                                  {/* Parameter Name */}
                                  {columnConfig.test !== false && (
                                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.8125rem', px: 1 }}>
                                      {param.name}
                                    </Typography>
                                  )}

                                  {/* Result Value Input */}
                                  {columnConfig.result !== false && (
                                    inputType === 'select' ? (
                                      <Autocomplete freeSolo size="small" options={options}
                                        value={value || undefined}
                                        onInputChange={(_, newValue) => {
                                          const v = newValue ?? '';
                                          handleValueChange(item.id, param.id, v);
                                        }}
                                        disableClearable fullWidth
                                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.875rem' } }}
                                        renderInput={(params) =>
                                          <TextField {...params} placeholder="Select or type..." />
                                        } />
                                    ) : inputType === 'textarea' ? (
                                      <TextField size="small" value={value} multiline minRows={2} maxRows={4}
                                        onChange={(e) => handleValueChange(item.id, param.id, e.target.value)}
                                        placeholder="Enter finding details..."
                                        sx={resultInputSx}
                                        slotProps={{ htmlInput: { ref: inputRefs.current[inputKey] || undefined } as any }} />
                                    ) : (
                                      <TextField
                                        size="small"
                                        type={inputType === 'number' ? 'number' : 'text'}
                                        value={value}
                                        onChange={(e) => handleValueChange(item.id, param.id, e.target.value)}
                                        onKeyDown={(e) => handleKeyDown(e, item.id, param.id, params)}
                                        placeholder={inputType === 'number' ? '0.0' : 'Enter...'}
                                        sx={{
                                          ...resultInputSx,
                                          '& .MuiOutlinedInput-root': {
                                            ...resultInputSx['& .MuiOutlinedInput-root'],
                                            fontWeight: flagLevel === 'critical_high' || flagLevel === 'critical_low' ? 800 : flagLevel === 'high' || flagLevel === 'low' ? 700 : 500,
                                            color: flagLevel === 'critical_high' || flagLevel === 'critical_low' ? '#991B1B' : flagLevel === 'high' || flagLevel === 'low' ? '#92400E' : 'inherit',
                                            '& fieldset': {
                                              borderColor: flagLevel === 'critical_high' || flagLevel === 'critical_low'
                                                ? '#FCA5A5'
                                                : flagLevel === 'high' || flagLevel === 'low'
                                                  ? '#FCD34D'
                                                  : theme.palette.divider,
                                            },
                                          },
                                        }}
                                        slotProps={{ htmlInput: { ref: inputRefs.current[inputKey] || undefined, step: 'any' } as any }}
                                      />
                                    )
                                  )}

                                  {/* Unit */}
                                  {columnConfig.unit !== false && (
                                    <Typography variant="body2" sx={{ color: theme.palette.text.secondary, fontSize: '0.8125rem', px: 1, fontWeight: 500 }}>
                                      {param.unit || '-'}
                                    </Typography>
                                  )}

                                  {/* Reference Range — read-only */}
                                  {columnConfig.refRange !== false && (
                                    <Box sx={{ px: 1 }}>
                                      <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.5625rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block' }}>
                                        Ref
                                      </Typography>
                                      <Typography variant="body2" sx={{ color: theme.palette.text.secondary, fontSize: '0.6875rem', fontStyle: 'italic' }}>
                                        {param.referenceRange || '-'}
                                      </Typography>
                                    </Box>
                                  )}

                                  {/* Method */}
                                  {columnConfig.method !== false && (
                                    <Typography variant="body2" sx={{ color: theme.palette.text.secondary, fontSize: '0.6875rem', px: 1, fontWeight: 500 }}>
                                      {(methodId && methods[methodId]) || methodId || '-'}
                                    </Typography>
                                  )}

                                  {/* Flag */}
                                  {columnConfig.flag !== false && (
                                    <Box sx={{ px: 0.25 }}>
                                      {flagStyle ? (
                                        <Box sx={{
                                          display: 'inline-flex', alignItems: 'center', gap: 0.25,
                                          px: 0.75, py: 0.25, borderRadius: 0.75,
                                          bgcolor: flagStyle.bg, color: flagStyle.color,
                                          fontSize: '0.625rem', fontWeight: 800, whiteSpace: 'nowrap',
                                        }}>
                                          {flagStyle.label}
                                        </Box>
                                      ) : null}
                                    </Box>
                                  )}

                                  {/* Remarks */}
                                  {columnConfig.remarks !== false && (
                                    <TextField size="small" value={remark}
                                      onChange={(e) => handleRemarksChange(item.id, param.id, e.target.value)}
                                      placeholder="Notes..."
                                      sx={remarkInputSx}
                                      slotProps={{ htmlInput: { sx: { py: 1 } } as any }} />
                                  )}
                                </Box>
                              );
                            })
                          )}
                        </Box>
                      );
                    })}
                  </Box>
                )}
              </Box>

              {/* ── Culture / AST Findings per Microbiology item ── */}
              {microbiologyItemIds.size > 0 && (
                <Box sx={{ px: 2, py: 1.25, borderTop: '1px solid', borderColor: theme.palette.divider, bgcolor: isDark ? 'rgba(30,58,95,0.05)' : '#FAFBFC' }}>
                  {Array.from(microbiologyItemIds).map(microItemId => {
                    const findings = cultureFindings[microItemId] || [];
                    return (                        <Box key={microItemId} sx={{ mb: 1.5 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                          <Typography sx={{ fontWeight: 700, fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 0.75, color: theme.palette.text.primary }}>
                            <ScienceIcon sx={{ fontSize: 18, color: theme.palette.primary.main }} />
                            Culture / AST — {billDetail?.items.find((i: any) => i.id === microItemId)?.test?.name || 'Microbiology'}
                          </Typography>
                          <Button size="small" variant="outlined" startIcon={<AddIcon />}
                            onClick={() => handleAddOrganism(microItemId)}
                            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 700, fontSize: '0.75rem', py: 0.35, px: 1.5 }}>
                            Add Organism
                          </Button>
                        </Box>

                        {findings.length === 0 ? (
                          <Typography variant="body2" sx={{ color: theme.palette.text.disabled, textAlign: 'center', py: 1, fontStyle: 'italic', fontSize: '0.6875rem' }}>
                            No culture findings added. Click "Add Organism" to begin.
                          </Typography>
                        ) : (
                          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                            {findings.map((cf: any) => {
                              const hasGrowth = cf.growth && cf.growth.trim() !== '';
                              return (
                                <Box key={cf._key} sx={{
                                  p: 1.5, borderRadius: 2,
                                  bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#FFFFFF',
                                  border: '1px solid', borderColor: 'divider',
                                  boxShadow: isDark ? 'none' : '0 1px 3px rgba(0,0,0,0.04)',
                                }}>
                                  {/* Organism header row */}
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                                    <FormControl size="small" sx={{ minWidth: 240, flex: 1 }}>
                                      <InputLabel sx={{ fontSize: '0.8125rem' }}>Organism</InputLabel>
                                      <Select
                                        value={cf.organismId}
                                        onChange={(e) => handleUpdateOrgField(microItemId, cf._key, 'organismId', e.target.value)}
                                        label="Organism"
                                        sx={{ fontSize: '0.8125rem', borderRadius: 1.5 }}
                                      >
                                        <MenuItem value=""><em>Select organism</em></MenuItem>
                                        {organisms.map((org: any) => (
                                          <MenuItem key={org.id} value={org.id}>{org.name}{org.prefix ? ` (${org.prefix})` : ''}</MenuItem>
                                        ))}
                                      </Select>
                                    </FormControl>
                                    <TextField size="small" label="Growth" value={cf.growth}
                                      onChange={(e) => handleUpdateOrgField(microItemId, cf._key, 'growth', e.target.value)}
                                      placeholder="e.g. Heavy"
                                      sx={{ width: 160, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.8125rem' } }} />
                                    <TextField size="small" label="Colony Count" value={cf.colonyCount}
                                      onChange={(e) => handleUpdateOrgField(microItemId, cf._key, 'colonyCount', e.target.value)}
                                      placeholder="e.g. >10^5"
                                      sx={{ width: 160, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.8125rem' } }} />
                                    <Tooltip title="Remove this organism">
                                      <IconButton size="small" onClick={() => handleRemoveOrganism(microItemId, cf._key)}
                                        sx={{ color: theme.palette.error.main, '&:hover': { bgcolor: theme.palette.error.main + '18' } }}>
                                        <DeleteIcon fontSize="small" />
                                      </IconButton>
                                    </Tooltip>
                                  </Box>

                                  {/* Remarks */}
                                  <TextField size="small" label="Remarks" value={cf.remarks}
                                    onChange={(e) => handleUpdateOrgField(microItemId, cf._key, 'remarks', e.target.value)}
                                    fullWidth
                                    sx={{ mb: 1, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.8125rem' } }} />

                                  {/* AST Results — only shown when growth is entered */}
                                  {hasGrowth && (
                                    <>
                                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
                                        <Button size="small" variant="text"
                                          onClick={() => handleInitAstResults(microItemId, cf._key)}
                                          disabled={cf.astResults && cf.astResults.length > 0}
                                          sx={{ textTransform: 'none', fontWeight: 700, fontSize: '0.6875rem', minWidth: 0, p: 0.35 }}>
                                          {cf.astResults && cf.astResults.length > 0
                                            ? `AST (${cf.astResults.length} antibiotics)`
                                            : 'Init AST'
                                          }
                                        </Button>
                                      </Box>
                                      {cf.astResults && cf.astResults.length > 0 && (
                                        <Box sx={{
                                          mt: 0.75,
                                          display: 'grid',
                                          gridTemplateColumns: '1fr 100px 100px',
                                          gap: 0.75, alignItems: 'center',
                                          p: 1,
                                          bgcolor: isDark ? 'rgba(0,0,0,0.15)' : '#F8FAFC',
                                          borderRadius: 1.5,
                                        }}>
                                          <Typography variant="caption" sx={{ fontSize: '0.625rem', fontWeight: 700, color: theme.palette.text.secondary }}>Antibiotic</Typography>
                                          <Typography variant="caption" sx={{ fontSize: '0.625rem', fontWeight: 700, color: theme.palette.text.secondary }}>Sensitivity</Typography>
                                          <Typography variant="caption" sx={{ fontSize: '0.625rem', fontWeight: 700, color: theme.palette.text.secondary }}>MIC</Typography>
                                          {cf.astResults.map((ast: any) => (
                                            <Box key={ast._key} sx={{ display: 'contents' }}>
                                              <Typography variant="body2" sx={{ fontSize: '0.75rem', fontWeight: 600 }}>
                                                {antibiotics[ast.antibioticId]?.name || ast.antibioticId || '-'}
                                              </Typography>
                                              <Select
                                                size="small"
                                                value={ast.susceptibility}
                                                onChange={(e) => handleUpdateAst(microItemId, cf._key, ast._key, 'susceptibility', e.target.value)}
                                                sx={{ fontSize: '0.75rem', borderRadius: 1 }}
                                              >
                                                <MenuItem value="SENSITIVE">Sensitive</MenuItem>
                                                <MenuItem value="INTERMEDIATE">Intermediate</MenuItem>
                                                <MenuItem value="RESISTANT">Resistant</MenuItem>
                                              </Select>
                                              <TextField
                                                size="small"
                                                value={ast.micValue}
                                                onChange={(e) => handleUpdateAst(microItemId, cf._key, ast._key, 'micValue', e.target.value)}
                                                placeholder="0.0"
                                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.75rem' } }}
                                              />
                                            </Box>
                                          ))}
                                        </Box>
                                      )}
                                    </>
                                  )}
                                </Box>
                              );
                            })}
                          </Box>
                        )}
                      </Box>
                    );
                  })}
                </Box>
              )}

              {/* ── Action Footer ─────────────────────────────── */}
              <Box sx={{
                flexShrink: 0,
                borderTop: '1px solid', borderColor: theme.palette.divider,
                bgcolor: theme.palette.background.paper,
                px: 2, py: 1.5,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontWeight: 600 }}>
                    {loadedItemIds.size} test{loadedItemIds.size !== 1 ? 's' : ''} loaded
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1.5 }}>
                  {/* History Button — shows combined status history */}
                  {loadedItemIds.size > 0 && (() => {
                    const firstItemId = Array.from(loadedItemIds)[0];
                    const history = statusHistory[firstItemId];
                    if (!history || history.length === 0) return null;
                    return (
                      <>
                        <Tooltip title="View status change history">
                          <Button size="small" variant="outlined"
                            onClick={(e) => setHistoryAnchorEl(e.currentTarget)}
                            startIcon={<HistoryIcon />}
                            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>
                            History ({history.length})
                          </Button>
                        </Tooltip>
                        <Popover
                          open={!!historyAnchorEl}
                          anchorEl={historyAnchorEl}
                          onClose={() => setHistoryAnchorEl(null)}
                          anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
                          transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                          slotProps={{
                            paper: {
                              sx: {
                                mt: 0.5, p: 1.5, borderRadius: 2,
                                minWidth: 280, maxWidth: 380, maxHeight: 320,
                                overflow: 'auto',
                              },
                            },
                          }}>
                          <Typography variant="caption" sx={{
                            fontWeight: 700, color: theme.palette.text.secondary,
                            mb: 1, display: 'block', fontSize: '0.625rem',
                            textTransform: 'uppercase', letterSpacing: '0.06em',
                          }}>
                            Status History
                          </Typography>
                          <Box sx={{ position: 'relative', pl: 2 }}>
                            <Box sx={{ position: 'absolute', left: 4, top: 6, bottom: 6, width: 1.5, bgcolor: theme.palette.divider }} />
                            {history.map((h: any, i: number) => (
                              <Box key={i} sx={{ position: 'relative', pb: 1.25, '&:last-child': { pb: 0 } }}>
                                <Box sx={{
                                  position: 'absolute', left: -16, top: 4,
                                  width: 8, height: 8, borderRadius: '50%',
                                  bgcolor: i === 0 ? theme.palette.primary.main : theme.palette.grey[400],
                                  border: '2px solid', borderColor: theme.palette.background.paper,
                                  zIndex: 1,
                                }} />
                                <Typography sx={{ fontSize: '0.625rem', color: theme.palette.text.secondary, lineHeight: 1.4 }}>
                                  <Box component="span" sx={{ fontWeight: 600, color: theme.palette.text.primary }}>{h.changedBy || 'System'}</Box>
                                  {' — '}<Box component="span" sx={{ fontWeight: 500 }}>{h.fromStatus || 'Start'}</Box> → <Box component="span" sx={{ fontWeight: 600, color: theme.palette.primary.main }}>{h.toStatus}</Box>
                                  {h.reason ? <><br />Reason: {h.reason}</> : ''}
                                  <Box component="span" sx={{ display: 'block', fontSize: '0.5625rem', color: theme.palette.text.disabled, mt: 0.25 }}>
                                    {h.createdAt ? formatDate(h.createdAt) : ''}
                                  </Box>
                                </Typography>
                              </Box>
                            ))}
                          </Box>
                        </Popover>
                      </>
                    );
                  })()}
                  <Button size="small" variant="outlined" color="error"
                    onClick={() => {
                      setResultValues({});
                      setRemarks({});
                    }}
                    startIcon={<ClearIcon />}
                    sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>
                    Clear All
                  </Button>
                  <Button size="small" variant="outlined"
                    onClick={async () => {
                      const ss = await loadPreviewData();

                      // Check print workflow rules
                      const printSettings = loadPrintSettings();
                      const minStatus = printSettings.minPrintStatus || 'verified';

                      const priorityMap: Record<string, number> = {
                        'result_entered': 1, 'completed': 1,
                        'verified': 2, 'authorized': 3, 'dispatched': 4,
                        'pending': 0, 'collected': 0, 'cancelled': -1,
                      };
                      const minPriority = priorityMap[minStatus] || 2;
                      const statusLabels: Record<string, string> = {
                        'result_entered': 'Findings Entered', 'completed': 'Findings Entered',
                        'verified': 'Verified', 'authorized': 'Authorized',
                        'dispatched': 'Dispatched', 'pending': 'Pending',
                        'collected': 'Collected', 'cancelled': 'Cancelled',
                      };

                      if (billDetail && loadedItemIds.size > 0) {
                        let canPrint = true;
                        let lowestStatus = '';
                        for (const item of billDetail.items) {
                          if (loadedItemIds.has(item.id)) {
                            const itemPriority = priorityMap[item.status] ?? 0;
                            if (itemPriority < minPriority) {
                              canPrint = false;
                              if (!lowestStatus || itemPriority < (priorityMap[lowestStatus] ?? 0)) {
                                lowestStatus = item.status;
                              }
                            }
                          }
                        }

                        if (!canPrint) {
                          setError(`Cannot print: report status "${statusLabels[lowestStatus] || lowestStatus}" is below the required minimum "${statusLabels[minStatus] || minStatus}". Please verify the test first.`);
                          return;
                        }

                        // Printing dispatches the report (print and dispatch are the same action)
                        setSaving(true);
                        try {
                          for (const item of billDetail.items) {
                              if (!loadedItemIds.has(item.id)) continue;
                              const params = item.test?.parameters || [];
                              const prs = item.specimen?.testResults?.[0]?.parameterResults || [];
                              const results = params
                                .filter((p: any) => !p.isHeading)
                                .map((p: any) => ({
                                  parameterId: p.id,
                                  value: (resultValues[item.id]?.[p.id]) || prs.find((pr: any) => pr.parameterId === p.id)?.value || '',
                                  isAbnormal: false,
                                  remarks: (remarks[item.id]?.[p.id]) || prs.find((pr: any) => pr.parameterId === p.id)?.remarks || null,
                                }));

                              await upsertResult(item.id, {
                                status: 'dispatched',
                                results,
                                performedBy: user?.name || 'System',
                              });
                            }
                        } catch {
                          setError('Failed to dispatch the report. Please try again.');
                          setSaving(false);
                          return;
                        }
                        setSaving(false);
                      }

                      // Build the live letterhead report preview from current data
                      if (billDetail && loadedItemIds.size > 0) {
                        const loadedItems = billDetail.items.filter((i: any) => loadedItemIds.has(i.id));
                        const valsMap: Record<string, Record<string, string>> = {};
                        const remsMap: Record<string, Record<string, string>> = {};
                        for (const it of loadedItems) {
                          valsMap[it.id] = resultValues[it.id] || {};
                          remsMap[it.id] = remarks[it.id] || {};
                        }
                        const reportObj = buildReportObject(billDetail, loadedItems, valsMap, remsMap, methods);
                        setPrintPreviewData(await buildLetterheadPreviewData(billDetail, loadedItems, reportObj.tests, ss, user));
                      }
                      setPrintDialogOpen(true);
                    }}
                    disabled={saving || loadedItemIds.size === 0}
                    startIcon={<PrintIcon />}
                    sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>
                    Print
                  </Button>
                  <Button size="small" variant="outlined"
                    onClick={() => handleSave('verified')}
                    disabled={saving || loadedItemIds.size === 0}
                    startIcon={saving ? <CircularProgress size={14} /> : <VerifiedIcon />}
                    sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', borderColor: '#0F766E', color: '#0F766E' }}>
                    Verify All ({loadedItemIds.size})
                  </Button>
                  <Button size="small" variant="contained"
                    onClick={() => handleSave('completed')}
                    disabled={saving || loadedItemIds.size === 0}
                    startIcon={saving ? <CircularProgress size={14} sx={{ color: 'white' }} /> : <SaveIcon />}
                    sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>
                    Save All ({loadedItemIds.size})
                  </Button>
                </Box>
              </Box>
            </>              )}
        </Box>
      </Box>

      {/* ═══════════════════ PREVIEW DIALOG ════════════════════ */}
      <Dialog open={previewDialogOpen} onClose={() => setPreviewDialogOpen(false)} maxWidth="xl" fullWidth
        slotProps={{
          paper: {
            sx: {
              borderRadius: 2.5,
              width: '95vw',
              maxWidth: 1200,
              height: '94vh',
              maxHeight: 1000,
            },
          },
        }}>
        <DialogTitle sx={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          px: 3, py: 1.5, flexShrink: 0,
          borderBottom: '1px solid', borderColor: 'divider',
        }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PictureAsPdfIcon sx={{ fontSize: 20, color: theme.palette.primary.main }} />
            <Typography sx={{ fontWeight: 700, fontSize: '0.9375rem' }}>Report Preview</Typography>
            {billDetail && (
              <Typography variant="caption" sx={{ color: theme.palette.text.disabled, ml: 0.5, fontSize: '0.6875rem' }}>
                {getPatientName(billDetail.patient as any)} · {billDetail.billNo}
              </Typography>
            )}
          </Box>
          <IconButton size="small" onClick={() => setPreviewDialogOpen(false)} sx={{ color: theme.palette.text.secondary }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ px: 3, py: 2, overflow: 'auto', display: 'flex', justifyContent: 'center', alignItems: 'flex-start' }}>
          {printPreviewData ? (
            <LetterheadReportPreview data={printPreviewData} {...reportColumnProps} />
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, py: 10 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                No preview data yet — open Print to build the report.
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.25, borderTop: '1px solid', borderColor: 'divider', flexShrink: 0 }}>
          <Button size="small" variant="outlined" onClick={() => {
            // Check print workflow rules before opening print dialog
            const printSettings = loadPrintSettings();
            const minStatus = printSettings.minPrintStatus || 'verified';
            const priorityMap: Record<string, number> = {
              'result_entered': 1, 'completed': 1,
              'verified': 2, 'authorized': 3, 'dispatched': 4,
              'pending': 0, 'collected': 0, 'cancelled': -1,
            };
            const minPriority = priorityMap[minStatus] || 2;
            const statusLabels: Record<string, string> = {
              'result_entered': 'Findings Entered', 'completed': 'Findings Entered',
              'verified': 'Verified', 'authorized': 'Authorized',
              'dispatched': 'Dispatched', 'pending': 'Pending',
              'collected': 'Collected', 'cancelled': 'Cancelled',
            };

            if (billDetail && loadedItemIds.size > 0) {
              let canPrint = true;
              let lowestStatus = '';
              for (const item of billDetail.items) {
                if (loadedItemIds.has(item.id)) {
                  const itemPriority = priorityMap[item.status] ?? 0;
                  if (itemPriority < minPriority) {
                    canPrint = false;
                    if (!lowestStatus || itemPriority < (priorityMap[lowestStatus] ?? 0)) {
                      lowestStatus = item.status;
                    }
                  }
                }
              }
              if (!canPrint) {
                setError(`Cannot print: report status "${statusLabels[lowestStatus] || lowestStatus}" is below the required minimum "${statusLabels[minStatus] || minStatus}". Please verify the test first.`);
                return;
              }
            }
            setPrintDialogOpen(true);
          }}
            startIcon={<PrintIcon />}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>
            Open Print Dialog
          </Button>
        </DialogActions>
      </Dialog>

      {/* ═══════════════════ PRINT DIALOG ════════════════════ */}
      <Dialog open={printDialogOpen} onClose={() => setPrintDialogOpen(false)} maxWidth="xl" fullWidth
        slotProps={{
          paper: {
            sx: {
              borderRadius: 2.5,
              width: '95vw',
              maxWidth: 1200,
              height: '94vh',
              maxHeight: 1000,
            },
          },
        }}>
        <DialogTitle sx={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          px: 3, py: 1.5, flexShrink: 0,
          borderBottom: '1px solid', borderColor: 'divider',
        }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PrintIcon sx={{ fontSize: 20, color: theme.palette.primary.main }} />
            <Typography sx={{ fontWeight: 700, fontSize: '0.9375rem' }}>Print Preview</Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <IconButton size="small" onClick={() => setPrintDialogOpen(false)} sx={{ color: theme.palette.text.secondary }}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ px: 3, py: 2, overflow: 'auto', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', bgcolor: isDark ? '#0F172A' : '#F1F5F9' }}>
          {printPreviewData ? (
            <LetterheadReportPreview data={printPreviewData} {...reportColumnProps} />
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, py: 10 }}>
              <CircularProgress size={22} />
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Building report preview…
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.25, borderTop: '1px solid', borderColor: 'divider', flexShrink: 0 }}>
          <Button size="small" variant="outlined" startIcon={<PictureAsPdfIcon />} onClick={handleDownloadPdf}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>
            Download PDF
          </Button>
          <Button size="small" variant="contained" onClick={() => setPrintDialogOpen(false)}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* ═══════════════════ NOTIFICATIONS ════════════════════ */}
      <Snackbar open={!!error} autoHideDuration={4000} onClose={() => setError('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Box sx={{ bgcolor: isDark ? '#991B1B' : '#DC2626', color: 'white', px: 2.5, py: 1.25, borderRadius: 2, fontWeight: 500, fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: 1, boxShadow: '0 4px 16px rgba(0,0,0,0.15)' }}>
          <span>⚠</span> {error}
        </Box>
      </Snackbar>
      <Snackbar open={!!successMsg} autoHideDuration={3000} onClose={() => setSuccessMsg('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Box sx={{ bgcolor: isDark ? '#065F46' : '#059669', color: 'white', px: 2.5, py: 1.25, borderRadius: 2, fontWeight: 500, fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: 1, boxShadow: '0 4px 16px rgba(0,0,0,0.15)' }}>
          <span>✓</span> {successMsg}
        </Box>
      </Snackbar>
    </Box>
  );
}
