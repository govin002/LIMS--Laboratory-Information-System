import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Avatar from '@mui/material/Avatar';
import Skeleton from '@mui/material/Skeleton';
import CircularProgress from '@mui/material/CircularProgress';
import Snackbar from '@mui/material/Snackbar';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Tooltip from '@mui/material/Tooltip';
import Divider from '@mui/material/Divider';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import PrintIcon from '@mui/icons-material/Print';
import SearchIcon from '@mui/icons-material/Search';
import RefreshIcon from '@mui/icons-material/Refresh';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import AddShoppingCartIcon from '@mui/icons-material/AddShoppingCart';
import PersonIcon from '@mui/icons-material/Person';
import TodayIcon from '@mui/icons-material/Today';
import PhoneIcon from '@mui/icons-material/Phone';
import BloodtypeIcon from '@mui/icons-material/Bloodtype';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ArrowDropUpIcon from '@mui/icons-material/ArrowDropUp';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import NepaliDatePicker from '../components/NepaliDatePicker';
import { getPatients, searchPatients, getBills, getBill, getPatient, registerBillPrint } from '../lib/api';
import { emitApiError } from '../lib/api-error-events';
import { siteApi, clientApi } from '../lib/api-settings';
import { formatShortDate, getPatientName, getInitials, bsToAdDate, adToBsDate } from '../lib/utils';
import type { Patient, Bill } from '../types';
import { InvoicePreview, InvoiceWidthPicker, InvoicePrintArea, type InvoiceWidthValue } from '../components/InvoiceSummary';

// ─── Constants ─────────────────────────────────────────────────────

const PAGE_SIZE = 25;
const SEARCH_DEBOUNCE_MS = 350;
/** Server-side cap of /patients/search (patients.service.ts `take: 20`). */
const SEARCH_RESULT_CAP = 20;

// ─── Types ─────────────────────────────────────────────────────────

interface PaginationState {
  page: number;
  total: number;
  loading: boolean;
}

interface BillWithPatientName extends Bill {
  patientName?: string;
}

// ─── Patient Detail Drawer ─────────────────────────────────────────

function PatientDetailDrawer({
  patient,
  open,
  onClose,
}: {
  patient: Patient | null;
  open: boolean;
  onClose: () => void;
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  if (!patient) return null;

  const fields = [
    { label: 'Patient ID', value: patient.patientId, icon: <PersonIcon sx={{ fontSize: 16 }} /> },
    { label: 'Age / Sex', value: `${patient.age} ${patient.ageUnit} / ${patient.sex}`, icon: <TodayIcon sx={{ fontSize: 16 }} /> },
    { label: 'Mobile', value: patient.mobile, icon: <PhoneIcon sx={{ fontSize: 16 }} /> },
    { label: 'Blood Group', value: patient.bloodGroup || '-', icon: <BloodtypeIcon sx={{ fontSize: 16 }} /> },
    { label: 'Email', value: patient.email || '-', icon: <span style={{ fontSize: 16 }}>&#9993;</span> },
    {
      label: 'Registered',
      value: '',
      icon: <CalendarMonthIcon sx={{ fontSize: 16 }} />,
      render: (
        <Box>
          <Typography variant="body2" sx={{ fontWeight: 700, color: theme.palette.text.primary, fontSize: '0.8125rem', lineHeight: 1.2 }}>
            {adToBsDate(patient.createdAt) || '—'}
          </Typography>
          <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.625rem', lineHeight: 1.2, display: 'block' }}>
            {formatShortDate(patient.createdAt)}
          </Typography>
        </Box>
      ),
    },
  ];

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: { xs: '100%', sm: 380 },
          borderRadius: 0,
          bgcolor: theme.palette.background.paper,
          borderLeft: '1px solid',
          borderColor: theme.palette.divider,
        },
      }}
    >
      {/* Drawer Header */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 2.5,
          py: 2,
          borderBottom: '1px solid',
          borderColor: theme.palette.divider,
        }}
      >
        <Typography sx={{ fontWeight: 700, fontSize: '0.9375rem', color: theme.palette.text.primary }}>
          Patient Details
        </Typography>
        <IconButton size="small" onClick={onClose} sx={{ color: theme.palette.text.secondary }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      {/* Patient Profile Header */}
      <Box sx={{ px: 2.5, py: 2.5, textAlign: 'center', borderBottom: '1px solid', borderColor: theme.palette.divider }}>
        <Avatar
          sx={{
            width: 64,
            height: 64,
            fontSize: '1.5rem',
            fontWeight: 700,
            bgcolor: isDark ? 'rgba(30, 58, 95, 0.6)' : theme.palette.primary.main,
            mx: 'auto',
            mb: 1.5,
          }}
        >
          {getInitials(patient.firstName, patient.lastName)}
        </Avatar>
        <Typography variant="h6" sx={{ fontWeight: 700, color: theme.palette.text.primary }}>
          {getPatientName(patient)}
        </Typography>
        <Typography variant="body2" sx={{ color: theme.palette.text.secondary, mt: 0.25 }}>
          ID: {patient.patientId}
        </Typography>
        {patient.dob && (
          <Typography variant="caption" sx={{ color: theme.palette.text.disabled, display: 'block', mt: 0.25 }}>
            DOB: {formatShortDate(patient.dob)}
          </Typography>
        )}
      </Box>

      {/* Fields */}
      <Box sx={{ px: 2.5, py: 2 }}>
        {fields.map((field, idx) => (
          <Box
            key={field.label}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              py: 1.25,
              borderBottom: idx < fields.length - 1 ? '1px solid' : 'none',
              borderColor: theme.palette.divider,
            }}
          >
            <Box
              sx={{
                width: 32,
                height: 32,
                borderRadius: 1.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: isDark ? 'rgba(15, 23, 42, 0.5)' : '#F1F5F9',
                color: theme.palette.text.secondary,
                flexShrink: 0,
              }}
            >
              {field.icon}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontWeight: 500, fontSize: '0.625rem', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block' }}>
                {field.label}
              </Typography>
              {field.render ? (
                field.render
              ) : (
                <Typography variant="body2" sx={{ fontWeight: 600, color: theme.palette.text.primary, mt: 0.15 }}>
                  {field.value}
                </Typography>
              )}
            </Box>
          </Box>
        ))}
      </Box>

      {/* Address Section */}
      {(patient.address || patient.agent) && (
        <Box>
          <Divider />
          <Box sx={{ px: 2.5, py: 1.5 }}>
            {patient.address && (
              <Box sx={{ mb: 1 }}>
                <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontWeight: 500, fontSize: '0.625rem', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block' }}>
                  Address
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 500, color: theme.palette.text.primary, mt: 0.15 }}>
                  {patient.address}
                </Typography>
              </Box>
            )}
            {patient.agent && (
              <Box sx={{ mb: 0.5 }}>
                <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontWeight: 500, fontSize: '0.625rem', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block' }}>
                  Agent / Source
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 500, color: theme.palette.text.primary, mt: 0.15 }}>
                  {patient.agent} · {patient.source || 'In-house'}
                </Typography>
              </Box>
            )}
          </Box>
        </Box>
      )}
    </Drawer>
  );
}

// ─── Main Component ────────────────────────────────────────────────

export function PatientListPage() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const navigate = useNavigate();
  const { id: routePatientId } = useParams<{ id: string }>();

  // ── State ────────────────────────────────────────────────────────
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search & filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'name' | 'pid' | 'billNo' | 'labNo'>('name');
  // Default view = patients registered today (reception workflow).
  // There is intentionally NO "Clear all" button: the list always opens on
  // today's patients, and users widen the view by changing the date range
  // (the picker has a Today shortcut). This guarantees an unbounded
  // "all patients" query can never be fired by mistake.
  const todayBS = useMemo(() => adToBsDate(new Date()) || '', []);
  const [startDate, setStartDate] = useState(todayBS);
  const [endDate, setEndDate] = useState(todayBS);
  const [clients, setClients] = useState<any[]>([]);
  const [clientFilter, setClientFilter] = useState('');
  // "Days back" quick-range: 0 = today only, 1 = yesterday→today, 2 = 2 days back→today, ...
  const [daysBack, setDaysBack] = useState('0');
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Pagination
  const [pagination, setPagination] = useState<PaginationState>({ page: 1, total: 0, loading: false });

  // Patient detail drawer
  const [detailPatient, setDetailPatient] = useState<Patient | null>(null);
  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);
  const detailCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fetchedPatientIdRef = useRef<string | null>(null);

  // Bills dialog
  const [billsDialogOpen, setBillsDialogOpen] = useState(false);
  const [billsPatient, setBillsPatient] = useState<Patient | null>(null);
  const [patientBills, setPatientBills] = useState<BillWithPatientName[]>([]);
  const [billsLoading, setBillsLoading] = useState(false);

  // Sorting
  const [sortField, setSortField] = useState<'patientId' | 'name' | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  // Copy feedback
  const [copiedPid, setCopiedPid] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleCopyPid = useCallback((pid: string) => {
    navigator.clipboard.writeText(pid).catch(() => {});
    setCopiedPid(pid);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedPid(null), 1500);
  }, []);

  // Cleanup copy timer on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Load referring clients for the client filter
  useEffect(() => {
    clientApi.list().then((res) => setClients(res.data || [])).catch(() => {});
  }, []);

  // Bill preview
  const [previewBill, setPreviewBill] = useState<Bill | null>(null);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [previewConfig, setPreviewConfig] = useState<Record<string, string> | null>(null);
  const [previewWidth, setPreviewWidth] = useState<InvoiceWidthValue>('fit');

  // ── Print / copy tracking ─────────────────────────────────────
  // Preview always shows "Copy of Original (Preview)" with no print action.
  // The separate Print button registers a copy on the server (counts even if
  // the user cancels the print dialog) and prints as "Copy of Original (Copy N)".
  const [printCopy, setPrintCopy] = useState<number | null>(null);
  const [printRequested, setPrintRequested] = useState(false);
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    // Reset print state whenever a different bill is previewed.
    setPrintCopy(null);
    setPrintRequested(false);
  }, [previewBill?.id]);

  useEffect(() => {
    if (!printRequested || printCopy === null) return;
    // Give React a beat to render the print area with the new copy label.
    const t = setTimeout(() => {
      window.print();
      // Back to preview label after the print dialog closes.
      setPrintRequested(false);
      setPrintCopy(null);
    }, 150);
    return () => clearTimeout(t);
  }, [printRequested, printCopy]);

  const handlePrint = async () => {
    if (!previewBill || printing) return;
    setPrinting(true);
    try {
      const res = await registerBillPrint(previewBill.id);
      const copyNo = Number(res?.copyNo ?? 1);
      setPrintCopy(copyNo);
      setPrintRequested(true);
    } catch {
      // Offline/network failure — still print, using a local fallback copy number.
      setPrintCopy((prev) => (prev ?? 0) + 1);
      setPrintRequested(true);
    } finally {
      setPrinting(false);
    }
  };

  const copyLabel = printCopy !== null
    ? `Copy of Original (Copy ${printCopy})`
    : 'Copy of Original (Preview)';

  // Fit-to-screen: measure the available preview area so the A4 sheet can scale down to fit.
  const previewContentRef = useRef<HTMLDivElement | null>(null);
  const sheetWrapRef = useRef<HTMLDivElement | null>(null);
  const [fitBox, setFitBox] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    const content = previewContentRef.current;
    const wrap = sheetWrapRef.current;
    if (!content || !wrap || !previewDialogOpen) return;
    const measure = () => {
      const cRect = content.getBoundingClientRect();
      const wRect = wrap.getBoundingClientRect();
      setFitBox({ width: content.clientWidth, height: Math.max(0, cRect.bottom - wRect.top) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(content);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [previewDialogOpen]);

  // ── Computed ──────────────────────────────────────────────────────

  const totalPages = Math.max(1, Math.ceil(pagination.total / PAGE_SIZE));
  const startRecord = (pagination.page - 1) * PAGE_SIZE + 1;
  const endRecord = Math.min(pagination.page * PAGE_SIZE, pagination.total);
  const hasQuery = !!searchQuery.trim();
  const hasActiveFilters = hasQuery || !!startDate || !!endDate || !!clientFilter;

  // ── Sorted Patients ──────────────────────────────────────────────

  const sortedPatients = useMemo(() => {
    if (!sortField) return patients;
    return [...patients].sort((a, b) => {
      const valA = sortField === 'patientId' ? a.patientId : getPatientName(a);
      const valB = sortField === 'patientId' ? b.patientId : getPatientName(b);
      const cmp = valA.localeCompare(valB, 'en', { numeric: true });
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [patients, sortField, sortDir]);

  // ── Data Loading ──────────────────────────────────────────────────

  const loadPatients = useCallback(async (page = 1, filters?: { start?: string; end?: string; clientId?: string }) => {
    try {
      setLoading(true);
      setPagination((prev) => ({ ...prev, loading: true }));
      const data = await getPatients(page, PAGE_SIZE, filters?.start, filters?.end, filters?.clientId);
      const patientArray = Array.isArray(data) ? data : data?.patients || data?.data || [];
      setPatients(patientArray);
      // Extract total count from pagination metadata if available, else estimate
      const total = data?.total ?? data?.count ?? data?.meta?.total ?? patientArray.length;
      setPagination({ page, total: Math.max(total, patientArray.length), loading: false });
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load patients');
      setPagination((prev) => ({ ...prev, loading: false }));
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSearch = useCallback(async (query: string, from: string, to: string, by?: string, clientId?: string) => {
    const trimmedQuery = query.trim();
    if (!trimmedQuery && !from && !to && !clientId) {
      await loadPatients(1);
      return;
    }
    try {
      setLoading(true);
      const data = await searchPatients(trimmedQuery, by, bsToAdDate(from), bsToAdDate(to), clientId);
      const patientArray = Array.isArray(data) ? data : data?.patients || data?.data || [];
      setPatients(patientArray);
      setPagination({ page: 1, total: patientArray.length, loading: false });
      setError('');
      // /patients/search returns at most SEARCH_RESULT_CAP rows and no total:
      // say so instead of silently hiding further matches.
      if (patientArray.length >= SEARCH_RESULT_CAP) {
        emitApiError({ message: `Showing the first ${SEARCH_RESULT_CAP} matches — refine the search to find others.` });
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Search failed — try again');
    } finally {
      setLoading(false);
    }
  }, [loadPatients]);

  // ── Days Back Quick-Range ─────────────────────────────────
  // "N days back → today": updates the From/To BS pickers (which drive
  // the debounced load). Invalid/negative input is ignored.
  const handleDaysBackChange = useCallback((value: string) => {
    setDaysBack(value);
    const n = parseInt(value, 10);
    if (isNaN(n) || n < 0) return;
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - n);
    setStartDate(adToBsDate(start) || '');
    setEndDate(adToBsDate(end) || '');
  }, []);

  // ── Debounced Load ─────────────────────────────────────────
  // A text query → search endpoint. Otherwise → paginated list endpoint
  // with the registration date range (defaults to today).

  useEffect(() => {
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    searchTimerRef.current = setTimeout(() => {
      const clientId = clientFilter || undefined;
      if (searchQuery.trim()) {
        handleSearch(searchQuery, startDate, endDate, filterMode, clientId);
      } else {
        loadPatients(1, { start: bsToAdDate(startDate), end: bsToAdDate(endDate), clientId });
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, [searchQuery, startDate, endDate, filterMode, clientFilter, handleSearch, loadPatients]);

  // ── Pagination Handlers ───────────────────────────────────────

  const goToPage = useCallback(
    (page: number) => {
      if (page < 1 || page > totalPages || page === pagination.page) return;
      const clientId = clientFilter || undefined;
      if (searchQuery.trim()) {
        handleSearch(searchQuery, startDate, endDate, filterMode, clientId);
      } else {
        loadPatients(page, { start: bsToAdDate(startDate), end: bsToAdDate(endDate), clientId });
      }
    },
    [totalPages, pagination.page, searchQuery, startDate, endDate, filterMode, clientFilter, handleSearch, loadPatients],
  );

  // ── Bill Handlers ─────────────────────────────────────────────

  const handleCreateBill = useCallback(
    (patient: Patient) => {
      navigate('/billing', { state: { patient } });
    },
    [navigate],
  );

  const handleViewBills = useCallback(async (patient: Patient) => {
    setBillsPatient(patient);
    setBillsDialogOpen(true);
    setBillsLoading(true);
    try {
      // Fetch bills filtered by patientId on the server — much more efficient
      const allBills = await getBills(1, 100, true, patient.id);
      const billArray = Array.isArray(allBills) ? allBills : allBills?.data || allBills?.bills || [];
      setPatientBills(billArray);
    } catch {
      setPatientBills([]);
      setError('Failed to load bills');
    } finally {
      setBillsLoading(false);
    }
  }, []);

  const handlePreviewBill = useCallback(async (bill: Bill) => {
    siteApi.get().then(({ data }) => setPreviewConfig(data)).catch(() => {});
    try {
      const fullBill = await getBill(bill.id);
      setPreviewBill(fullBill);
      setPreviewDialogOpen(true);
    } catch {
      setError('Failed to load bill details');
    }
  }, []);

  // ── Sort Handler ─────────────────────────────────────────────

  const handleSort = useCallback((field: 'patientId' | 'name') => {
    if (sortField === field) {
      // Same column: asc → desc → clear
      if (sortDir === 'asc') {
        setSortDir('desc');
      } else {
        setSortField(null);
        setSortDir('asc');
      }
    } else {
      // Different column: start ascending
      setSortField(field);
      setSortDir('asc');
    }
  }, [sortField, sortDir]);

  // Reset sort when data reloads
  useEffect(() => {
    setSortField(null);
    setSortDir('asc');
  }, [patients]);

  // ── Row Click Handler ────────────────────────────────────────

  const handleRowClick = useCallback((patient: Patient) => {
    navigate(`/patients/${patient.id}`);
  }, [navigate]);

  // Open the detail drawer when the URL has /patients/:id, and close it when not.
  useEffect(() => {
    // Cancel any pending drawer fade-out so a quick re-open isn't wiped.
    if (detailCloseTimerRef.current) {
      clearTimeout(detailCloseTimerRef.current);
      detailCloseTimerRef.current = null;
    }

    if (!routePatientId) {
      setDetailDrawerOpen(false);
      detailCloseTimerRef.current = setTimeout(() => {
        setDetailPatient(null);
        fetchedPatientIdRef.current = null;
        detailCloseTimerRef.current = null;
      }, 200);
      return;
    }
    // Reuse the already-loaded patient from the list when possible.
    const existing = patients.find(p => p.id === routePatientId);
    if (existing) {
      setDetailPatient(existing);
      setDetailDrawerOpen(true);
      return;
    }
    // Avoid duplicate requests when the list reloads but the patient isn't in it.
    if (fetchedPatientIdRef.current === routePatientId) return;
    // Deep-link (e.g. refreshed the page on /patients/:id) — fetch it directly.
    fetchedPatientIdRef.current = routePatientId;
    getPatient(routePatientId)
      .then((data) => {
        const p = Array.isArray(data) ? data[0] : data?.data || data;
        if (p && p.id === routePatientId) {
          setDetailPatient(p);
          setDetailDrawerOpen(true);
        }
      })
      .catch(() => {
        fetchedPatientIdRef.current = null; // allow retry on a later re-run
        setError('Failed to load patient');
      });
  }, [routePatientId, patients]);

  // Clear the fade-out timer on unmount.
  useEffect(() => {
    return () => {
      if (detailCloseTimerRef.current) clearTimeout(detailCloseTimerRef.current);
    };
  }, []);

  // ── Column Resize State ──────────────────────────────────────

  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({
    patientId: 120,
    name: 200,
    ageSex: 80,
    mobile: 100,
    blood: 80,
    client: 130,
    registered: 130,
    actions: 120,
  });

  const handleResizeStart = useCallback((column: string, e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = columnWidths[column] || 100;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientX - startX;
      const newWidth = Math.max(60, startWidth + delta);
      setColumnWidths((prev) => ({ ...prev, [column]: newWidth }));
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }, [columnWidths]);

  // ── Shared Styles ────────────────────────────────────────────

  const thSx = {
    fontWeight: 700,
    fontSize: '0.6875rem',
    color: theme.palette.text.secondary,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.04em',
    borderBottom: '2px solid',
    borderColor: theme.palette.divider,
    bgcolor: isDark ? 'rgba(15, 23, 42, 0.6)' : '#F8FAFC',
    py: 1.5,
    userSelect: 'none' as const,
    position: 'relative' as const,
    overflow: 'hidden' as const,
  };

  const tdSx = {
    fontSize: '0.8125rem',
    borderBottom: '1px solid',
    borderColor: theme.palette.divider,
    py: 1.15,
    color: theme.palette.text.primary,
  };

  const resizeHandleSx = {
    position: 'absolute' as const,
    right: -2,
    top: 0,
    bottom: 0,
    width: 8,
    cursor: 'ew-resize' as const,
    zIndex: 1,
    bgcolor: 'rgba(13, 148, 136, 0.3)',
    transition: 'bgcolor 0.15s ease',
    '&:hover': {
      bgcolor: theme.palette.primary.main,
    },
  };

  const tableContainerSx = {
    flex: 1,
    maxHeight: 'calc(100vh - 320px)',
    minHeight: 400,
    overflow: 'auto' as const,
  };

  // ── Generate Page Numbers ────────────────────────────────────

  const pageNumbers = useMemo(() => {
    const pages: (number | 'ellipsis')[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (pagination.page > 3) pages.push('ellipsis');
      const start = Math.max(2, pagination.page - 1);
      const end = Math.min(totalPages - 1, pagination.page + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (pagination.page < totalPages - 2) pages.push('ellipsis');
      pages.push(totalPages);
    }
    return pages;
  }, [totalPages, pagination.page]);

  // ── Table Section ────────────────────────────────────────────

  const renderTableSection = () => {
    if (loading) {
      return (
        <Card sx={{ borderRadius: 2, overflow: 'hidden' }}>
          <Box sx={{ p: 2 }}>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 1.25, borderBottom: i < 8 ? '1px solid' : 'none', borderColor: theme.palette.divider }}>
                <Skeleton variant="circular" width={32} height={32} />
                <Box sx={{ flex: 1 }}>
                  <Skeleton variant="text" width={`${40 + Math.random() * 40}%`} height={16} />
                  <Skeleton variant="text" width={`${20 + Math.random() * 20}%`} height={12} sx={{ mt: 0.5 }} />
                </Box>
                <Skeleton variant="text" width={60} height={16} />
                <Skeleton variant="text" width={80} height={16} />
                <Skeleton variant="rounded" width={50} height={24} />
                <Skeleton variant="text" width={70} height={16} />
              </Box>
            ))}
          </Box>
        </Card>
      );
    }

    if (sortedPatients.length === 0) {
      return (
        <Card sx={{ borderRadius: 2, border: '1px dashed', borderColor: theme.palette.text.disabled, bgcolor: theme.palette.background.default }}>
          <CardContent sx={{ textAlign: 'center', py: 8 }}>
            <Box sx={{ fontSize: '3rem', mb: 1.5, opacity: 0.6 }}>{'👤'}</Box>
            <Typography variant="h6" sx={{ fontWeight: 600, color: theme.palette.text.secondary }}>
              {'No patients found'}
            </Typography>
            <Typography variant="body2" sx={{ color: theme.palette.text.disabled, mt: 0.5, maxWidth: 360, mx: 'auto' }}>
              {hasActiveFilters
                ? 'Try changing the date range or search filters — pick a day to see its patients'
                : 'Register a new patient to get started'}
            </Typography>
          </CardContent>
        </Card>
      );
    }

    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Card
          variant="outlined"
          sx={{
            borderRadius: 2,
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            borderColor: theme.palette.divider,
            bgcolor: theme.palette.background.paper,
          }}
        >
          <TableContainer sx={tableContainerSx}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell
                    onClick={() => handleSort('patientId')}
                    sx={{
                      ...thSx,
                      pl: 2.5,
                      width: columnWidths.patientId,
                      cursor: 'ew-resize',
                      userSelect: 'none',
                      '&:hover': { color: theme.palette.text.primary },
                    }}
                    onMouseDown={(e) => {
                      // Start resize when clicking on the right portion of header
                      if ((e.nativeEvent as any).offsetX > columnWidths.patientId - 15) {
                        handleResizeStart('patientId', e);
                      }
                    }}
                  >
                    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.15, width: '100%' }}>
                      PID
                      {sortField === 'patientId' ? (
                        sortDir === 'asc' ? (
                          <ArrowDropUpIcon sx={{ fontSize: 16, color: theme.palette.primary.main }} />
                        ) : (
                          <ArrowDropDownIcon sx={{ fontSize: 16, color: theme.palette.primary.main }} />
                        )
                      ) : (
                        <Box sx={{ width: 16 }} />
                      )}
                    </Box>
                    <Box sx={resizeHandleSx} onMouseDown={(e) => handleResizeStart('patientId', e)} />
                  </TableCell>
                  <TableCell
                    onClick={() => handleSort('name')}
                    sx={{
                      ...thSx,
                      width: columnWidths.name,
                      cursor: 'ew-resize',
                      userSelect: 'none',
                      '&:hover': { color: theme.palette.text.primary },
                    }}
                    onMouseDown={(e) => {
                      if ((e.nativeEvent as any).offsetX > columnWidths.name - 15) {
                        handleResizeStart('name', e);
                      }
                    }}
                  >
                    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.15, width: '100%' }}>
                      Patient
                      {sortField === 'name' ? (
                        sortDir === 'asc' ? (
                          <ArrowDropUpIcon sx={{ fontSize: 16, color: theme.palette.primary.main }} />
                        ) : (
                          <ArrowDropDownIcon sx={{ fontSize: 16, color: theme.palette.primary.main }} />
                        )
                      ) : (
                        <Box sx={{ width: 16 }} />
                      )}
                    </Box>
                    <Box sx={resizeHandleSx} onMouseDown={(e) => handleResizeStart('name', e)} />
                  </TableCell>
                  <TableCell sx={{ ...thSx, width: columnWidths.ageSex }}>
                    Age/Sex
                    <Box sx={resizeHandleSx} onMouseDown={(e) => handleResizeStart('ageSex', e)} />
                  </TableCell>
                  <TableCell sx={{ ...thSx, width: columnWidths.mobile }}>
                    Mobile
                    <Box sx={resizeHandleSx} onMouseDown={(e) => handleResizeStart('mobile', e)} />
                  </TableCell>
                  <TableCell sx={{ ...thSx, width: columnWidths.blood }}>
                    Blood
                    <Box sx={resizeHandleSx} onMouseDown={(e) => handleResizeStart('blood', e)} />
                  </TableCell>
                  <TableCell sx={{ ...thSx, width: columnWidths.client }}>
                    Client
                    <Box sx={resizeHandleSx} onMouseDown={(e) => handleResizeStart('client', e)} />
                  </TableCell>
                  <TableCell sx={{ ...thSx, width: columnWidths.registered }}>
                    Registered
                    <Box sx={resizeHandleSx} onMouseDown={(e) => handleResizeStart('registered', e)} />
                  </TableCell>
                  <TableCell sx={{ ...thSx, pr: 2.5, textAlign: 'right', width: columnWidths.actions, cursor: 'default' }}>
                    Actions
                    <Box sx={resizeHandleSx} onMouseDown={(e) => handleResizeStart('actions', e)} />
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {sortedPatients.map((p, idx) => (
                  <TableRow
                    key={p.id}
                    hover
                    sx={{
                      cursor: 'pointer',
                      bgcolor: idx % 2 === 1
                        ? isDark ? 'rgba(15, 23, 42, 0.3)' : 'rgba(248, 250, 252, 0.5)'
                        : 'transparent',
                      '&:hover': {
                        bgcolor: isDark ? 'rgba(30, 41, 59, 0.5)' : 'rgba(241, 245, 249, 0.7)',
                      },
                      transition: 'background-color 0.12s ease',
                    }}
                    onClick={() => handleRowClick(p)}
                  >
                    <TableCell sx={{ ...tdSx, pl: 2.5, fontFamily: 'monospace', fontWeight: 600, fontSize: '0.75rem', color: theme.palette.text.primary }}>
                      <Box
                        sx={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 0.25,
                          '& .copy-btn': { opacity: 0 },
                          '&:hover .copy-btn': { opacity: 1 },
                        }}
                      >
                        {p.patientId}
                        <Tooltip title={copiedPid === p.patientId ? 'Copied!' : 'Copy ID'} arrow placement="right">
                          <IconButton
                            className="copy-btn"
                            size="small"
                            aria-label={`Copy patient ID ${p.patientId} to clipboard`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopyPid(p.patientId);
                            }}
                            sx={{
                              width: 20,
                              height: 20,
                              color: copiedPid === p.patientId ? theme.palette.success.main : theme.palette.text.disabled,
                              transition: 'opacity 0.12s ease, color 0.2s ease',
                              '&:hover': { color: theme.palette.primary.main },
                            }}
                          >
                            <ContentCopyIcon sx={{ fontSize: 13 }} />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                    <TableCell sx={tdSx}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Avatar
                          sx={{
                            width: 30,
                            height: 30,
                            fontSize: '0.6875rem',
                            fontWeight: 600,
                            bgcolor: isDark ? 'rgba(30, 58, 95, 0.6)' : theme.palette.primary.main,
                            transition: 'transform 0.15s ease',
                          }}
                        >
                          {getInitials(p.firstName, p.lastName)}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography
                            variant="body2"
                            sx={{
                              fontWeight: 600,
                              color: theme.palette.text.primary,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              maxWidth: 220,
                            }}
                          >
                            {getPatientName(p)}
                          </Typography>
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell sx={tdSx}>
                      <Typography variant="body2" sx={{ color: theme.palette.text.primary, fontWeight: 500 }}>
                        {p.age}{p.ageUnit} / {p.sex}
                      </Typography>
                    </TableCell>
                    <TableCell sx={tdSx}>
                      <Typography variant="body2" sx={{ color: theme.palette.text.primary }}>
                        {p.mobile}
                      </Typography>
                    </TableCell>
                    <TableCell sx={tdSx}>
                      <Chip
                        label={p.bloodGroup || '—'}
                        size="small"
                        variant="outlined"
                        sx={{
                          borderRadius: 1,
                          fontWeight: 600,
                          fontSize: '0.625rem',
                          height: 22,
                          borderColor: p.bloodGroup ? theme.palette.divider : 'transparent',
                          color: p.bloodGroup ? theme.palette.text.primary : theme.palette.text.disabled,
                          bgcolor: p.bloodGroup ? (isDark ? 'rgba(15, 23, 42, 0.4)' : '#F8FAFC') : 'transparent',
                        }}
                      />
                    </TableCell>
                    <TableCell sx={tdSx}>
                      {p.client?.name ? (
                        <Chip
                          label={p.client.name}
                          size="small"
                          variant="outlined"
                          title={p.client.name}
                          sx={{
                            borderRadius: 1,
                            fontWeight: 600,
                            fontSize: '0.625rem',
                            height: 22,
                            maxWidth: 140,
                            borderColor: 'rgba(15,118,110,0.35)',
                            color: isDark ? '#5EEAD4' : '#0F766E',
                            bgcolor: isDark ? 'rgba(15,118,110,0.15)' : '#F0FDFA',
                            '& .MuiChip-label': { overflow: 'hidden', textOverflow: 'ellipsis' },
                          }}
                        />
                      ) : (
                        <Typography variant="body2" sx={{ color: theme.palette.text.disabled }}>—</Typography>
                      )}
                    </TableCell>
                    <TableCell sx={{ ...tdSx }}>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: theme.palette.text.primary, fontSize: '0.8125rem', lineHeight: 1.2 }}>
                          {adToBsDate(p.createdAt) || '—'}
                        </Typography>
                        <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.625rem', lineHeight: 1.2, display: 'block' }}>
                          {formatShortDate(p.createdAt)}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell sx={{ ...tdSx, pr: 2.5, textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }} onClick={(e) => e.stopPropagation()}>
                        <Tooltip title="Create new bill for this patient" arrow placement="top">
                          <Button
                            size="small"
                            variant="contained"
                            onClick={() => handleCreateBill(p)}
                            startIcon={<AddShoppingCartIcon sx={{ fontSize: 12 }} />}
                            sx={{
                              textTransform: 'none',
                              fontWeight: 600,
                              fontSize: '0.625rem',
                              borderRadius: 1,
                              px: 1,
                              py: 0.2,
                              minWidth: 50,
                              height: 26,
                              bgcolor: theme.palette.info.main,
                              '&:hover': { bgcolor: theme.palette.info.dark },
                            }}
                          >
                            Bill
                          </Button>
                        </Tooltip>
                        <Tooltip title="View billing history" arrow placement="top">
                          <IconButton
                            size="small"
                            onClick={() => handleViewBills(p)}
                            sx={{
                              color: theme.palette.text.secondary,
                              '&:hover': { color: theme.palette.primary.main, bgcolor: isDark ? 'rgba(30, 58, 95, 0.3)' : 'rgba(30, 58, 95, 0.08)' },
                              transition: 'all 0.15s ease',
                              width: 30,
                              height: 30,
                            }}
                          >
                            <ReceiptLongIcon sx={{ fontSize: 15 }} />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>

        {/* ── Pagination Controls ───────────────────────────── */}
        {hasQuery ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, px: 0.5 }}>
            <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontWeight: 500, fontSize: '0.6875rem' }}>
              Found {sortedPatients.length} {sortedPatients.length === 1 ? 'record' : 'records'}
            </Typography>
          </Box>
        ) : (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 1,
              px: 0.5,
            }}
          >
            <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontWeight: 500, fontSize: '0.6875rem' }}>
              Showing {startRecord}–{endRecord} of {pagination.total} records
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
              <Tooltip title="Previous page" arrow>
                <span>
                  <IconButton
                    size="small"
                    onClick={() => goToPage(pagination.page - 1)}
                    disabled={pagination.page <= 1 || pagination.loading}
                    sx={{
                      color: theme.palette.text.secondary,
                      '&:hover': { bgcolor: theme.palette.action.hover },
                      '&.Mui-disabled': { opacity: 0.3 },
                      width: 30,
                      height: 30,
                    }}
                  >
                    <ChevronLeftIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                </span>
              </Tooltip>

              {pageNumbers.map((page, idx) =>
                page === 'ellipsis' ? (
                  <Typography
                    key={`ellipsis-${idx}`}
                    variant="caption"
                    sx={{ color: theme.palette.text.disabled, px: 0.5, fontSize: '0.6875rem' }}
                  >
                    …
                  </Typography>
                ) : (
                  <Tooltip key={page} title={`Page ${page}`} arrow>
                    <Box
                      onClick={() => goToPage(page)}
                      sx={{
                        width: 28,
                        height: 28,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: 1,
                        cursor: 'pointer',
                        fontWeight: page === pagination.page ? 700 : 500,
                        fontSize: '0.75rem',
                        color:
                          page === pagination.page
                            ? theme.palette.common.white
                            : theme.palette.text.secondary,
                        bgcolor:
                          page === pagination.page
                            ? theme.palette.primary.main
                            : 'transparent',
                        transition: 'all 0.12s ease',
                        '&:hover': {
                          bgcolor:
                            page === pagination.page
                              ? theme.palette.primary.dark
                              : theme.palette.action.hover,
                        },
                        userSelect: 'none',
                      }}
                    >
                      {page}
                    </Box>
                  </Tooltip>
                ),
              )}

              <Tooltip title="Next page" arrow>
                <span>
                  <IconButton
                    size="small"
                    onClick={() => goToPage(pagination.page + 1)}
                    disabled={pagination.page >= totalPages || pagination.loading}
                    sx={{
                      color: theme.palette.text.secondary,
                      '&:hover': { bgcolor: theme.palette.action.hover },
                      '&.Mui-disabled': { opacity: 0.3 },
                      width: 30,
                      height: 30,
                    }}
                  >
                    <ChevronRightIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                </span>
              </Tooltip>
            </Box>
          </Box>
        )}
      </Box>
    );
  };

  // ── Render ─────────────────────────────────────────────────────

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, height: '100%', p: 2, bgcolor: isDark ? '#0F172A' : '#F8FAFC' }}>
      {/* ── Header ────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ width: 4, height: 24, borderRadius: 2, bgcolor: '#0D9488', flexShrink: 0 }} />
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 800, color: theme.palette.text.primary, fontSize: '1.35rem', lineHeight: 1.2 }}>
              Patient List
            </Typography>
            <Typography variant="body2" sx={{ color: theme.palette.text.secondary, mt: 0.25, fontSize: '0.75rem', fontWeight: 500 }}>
              View, search, and manage registered patients
            </Typography>
          </Box>
        </Box>
        <Button
          variant="outlined"
          size="small"
          onClick={() => {
            const clientId = clientFilter || undefined;
            if (searchQuery.trim()) {
              handleSearch(searchQuery, startDate, endDate, filterMode, clientId);
            } else {
              loadPatients(pagination.page, { start: bsToAdDate(startDate), end: bsToAdDate(endDate), clientId });
            }
          }}
          startIcon={<RefreshIcon sx={{ fontSize: 15 }} />}
          disabled={loading}
          sx={{
            textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', borderRadius: 1.5, px: 2,
            borderColor: theme.palette.divider, color: theme.palette.text.secondary,
            '&:hover': { bgcolor: theme.palette.action.hover, borderColor: theme.palette.text.disabled },
          }}
        >
          Refresh
        </Button>
      </Box>

      {/* ── Filter Bar ─────────────────────────────────────────── */}
      <Box
        sx={{
          display: 'flex',
          gap: 1.25,
          alignItems: 'center',
          flexWrap: 'wrap',
          p: 1.5,
          borderRadius: 2,
          bgcolor: theme.palette.background.paper,
          border: '1px solid',
          borderColor: theme.palette.divider,
        }}
      >
        <FormControl
          size="small"
          sx={{
            minWidth: 110,
            '& .MuiOutlinedInput-root': {
              bgcolor: isDark ? 'rgba(15, 23, 42, 0.6)' : theme.palette.background.default,
              borderRadius: 1.5,
              fontSize: '0.75rem',
              fontWeight: 600,
              '& fieldset': { borderColor: theme.palette.divider },
              '&:hover fieldset': { borderColor: theme.palette.text.disabled },
              '&.Mui-focused fieldset': { borderColor: theme.palette.primary.main },
            },
          }}
        >
          <Select
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value as typeof filterMode)}
            displayEmpty
          >
            <MenuItem value="name">Name</MenuItem>
            <MenuItem value="pid">PID</MenuItem>
            <MenuItem value="billNo">Bill No</MenuItem>
            <MenuItem value="labNo">Lab No</MenuItem>
          </Select>
        </FormControl>
        <TextField
          size="small"
          placeholder={
            filterMode === 'pid'
              ? 'Search by patient ID...'
              : filterMode === 'name'
                ? 'Search by patient name...'
                : filterMode === 'billNo'
                  ? 'Search by bill number...'
                  : 'Search by lab number...'
          }
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          sx={{
            flex: '1 1 240px',
            minWidth: 180,
            '& .MuiOutlinedInput-root': {
              bgcolor: isDark ? 'rgba(15, 23, 42, 0.6)' : theme.palette.background.default,
              borderRadius: 1.5,
              fontSize: '0.8125rem',
              '& fieldset': { borderColor: theme.palette.divider },
              '&:hover fieldset': { borderColor: theme.palette.text.disabled },
              '&.Mui-focused fieldset': { borderColor: theme.palette.primary.main },
            },
          }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: theme.palette.text.disabled, fontSize: 18 }} />
                </InputAdornment>
              ),
            },
          }}
        />
        <FormControl
          size="small"
          sx={{
            minWidth: 160,
            '& .MuiOutlinedInput-root': {
              bgcolor: isDark ? 'rgba(15, 23, 42, 0.6)' : theme.palette.background.default,
              borderRadius: 1.5,
              fontSize: '0.75rem',
              fontWeight: 600,
              '& fieldset': { borderColor: theme.palette.divider },
              '&:hover fieldset': { borderColor: theme.palette.text.disabled },
              '&.Mui-focused fieldset': { borderColor: theme.palette.primary.main },
            },
          }}
        >
          <Select
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value as string)}
            displayEmpty
            renderValue={(v) => v
              ? clients.find((c: any) => c.id === v)?.name || ''
              : <Typography component="span" sx={{ color: theme.palette.text.disabled, fontSize: '0.75rem' }}>All Clients</Typography>}
          >
            <MenuItem value=""><em>All Clients</em></MenuItem>
            {clients.filter((c: any) => c.isActive !== false).map((c: any) => (
              <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
            ))}
          </Select>
        </FormControl>
        <TextField
          size="small"
          type="number"
          label="Days"
          value={daysBack}
          onChange={(e) => handleDaysBackChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }}
          // Select-all on focus so typing a new number replaces the default "0"
          // instead of appending to it.
          onFocus={(e) => e.target.select()}
          slotProps={{ htmlInput: { min: 0, max: 365, style: { textAlign: 'center' } } }}
          sx={{
            width: 92,
            '& .MuiOutlinedInput-root': {
              bgcolor: isDark ? 'rgba(15, 23, 42, 0.6)' : theme.palette.background.default,
              borderRadius: 1.5,
              fontSize: '0.75rem',
              '& fieldset': { borderColor: theme.palette.divider },
              '&:hover fieldset': { borderColor: theme.palette.text.disabled },
              '&.Mui-focused fieldset': { borderColor: theme.palette.primary.main },
            },
            /* Hide the native up/down spinner arrows on the number input */
            '& input[type="number"]::-webkit-outer-spin-button, & input[type="number"]::-webkit-inner-spin-button': {
              WebkitAppearance: 'none',
              margin: 0,
            },
            '& input[type="number"]': {
              MozAppearance: 'textfield',
            },
          }}
        />
        <Box sx={{ minWidth: 140 }}>
          <NepaliDatePicker
            label="From (BS)"
            value={startDate}
            onChange={(d) => { setDaysBack(''); setStartDate(d); }}
            size="small"
          />
        </Box>
        <Box sx={{ minWidth: 140 }}>
          <NepaliDatePicker
            label="To (BS)"
            value={endDate}
            onChange={(d) => { setDaysBack(''); setEndDate(d); }}
            size="small"
          />
        </Box>
        <Typography
          variant="caption"
          sx={{ color: theme.palette.text.disabled, ml: 'auto', fontWeight: 500, whiteSpace: 'nowrap', fontSize: '0.6875rem' }}
        >
          {pagination.total > 0
            ? `${pagination.total} ${pagination.total === 1 ? 'record' : 'records'}`
            : loading ? 'Loading...' : 'No records'}
        </Typography>
      </Box>

      {/* ── Table Section ──────────────────────────────────────── */}
      {renderTableSection()}

      {/* ── Patient Detail Drawer ─────────────────────────────── */}
      <PatientDetailDrawer
        patient={detailPatient}
        open={detailDrawerOpen}
        onClose={() => navigate('/patients', { replace: true })}
      />

      {/* ── Bills History Dialog ──────────────────────────────── */}
      <Dialog
        open={billsDialogOpen}
        onClose={() => setBillsDialogOpen(false)}
        maxWidth="md"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: 2.5 } } }}
      >
        <DialogTitle
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontWeight: 700,
            borderBottom: '1px solid',
            borderColor: theme.palette.divider,
            pb: 1.5,
            px: 2.5,
            py: 2,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: 1.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: isDark ? 'rgba(30, 58, 95, 0.4)' : '#EFF6FF',
                color: theme.palette.primary.main,
              }}
            >
              <ReceiptLongIcon sx={{ fontSize: 18 }} />
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: '0.9375rem', color: theme.palette.text.primary }}>
                Bills History
              </Typography>
              {billsPatient && (
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontSize: '0.6875rem' }}>
                  {getPatientName(billsPatient)} · {billsPatient.patientId}
                </Typography>
              )}
            </Box>
          </Box>
          <IconButton
            size="small"
            onClick={() => setBillsDialogOpen(false)}
            sx={{ color: theme.palette.text.secondary }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ p: 0, minHeight: 200 }}>
          {billsLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 8 }}>
              <CircularProgress size={28} sx={{ color: theme.palette.primary.main }} />
            </Box>
          ) : patientBills.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 8 }}>
              <Box sx={{ fontSize: '2.5rem', mb: 1, opacity: 0.5 }}>{'📄'}</Box>
              <Typography variant="body1" sx={{ fontWeight: 600, color: theme.palette.text.secondary }}>
                No bills found
              </Typography>
              <Typography variant="body2" sx={{ color: theme.palette.text.disabled, mt: 0.5 }}>
                This patient has no billing history yet.
              </Typography>
            </Box>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.625rem', textTransform: 'uppercase', color: theme.palette.text.secondary, bgcolor: isDark ? 'rgba(15, 23, 42, 0.6)' : '#F8FAFC', pl: 2.5 }}>Bill No</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.625rem', textTransform: 'uppercase', color: theme.palette.text.secondary, bgcolor: isDark ? 'rgba(15, 23, 42, 0.6)' : '#F8FAFC' }}>Lab No</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.625rem', textTransform: 'uppercase', color: theme.palette.text.secondary, bgcolor: isDark ? 'rgba(15, 23, 42, 0.6)' : '#F8FAFC' }}>Items</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.625rem', textTransform: 'uppercase', color: theme.palette.text.secondary, bgcolor: isDark ? 'rgba(15, 23, 42, 0.6)' : '#F8FAFC' }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.625rem', textTransform: 'uppercase', color: theme.palette.text.secondary, bgcolor: isDark ? 'rgba(15, 23, 42, 0.6)' : '#F8FAFC' }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.625rem', textTransform: 'uppercase', color: theme.palette.text.secondary, bgcolor: isDark ? 'rgba(15, 23, 42, 0.6)' : '#F8FAFC', textAlign: 'right', pr: 2.5 }}>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {patientBills.map((bill: any) => (
                    <TableRow
                      key={bill.id}
                      hover
                      sx={{
                        '&:hover': { bgcolor: isDark ? 'rgba(30, 41, 59, 0.3)' : 'rgba(241, 245, 249, 0.5)' },
                        transition: 'background-color 0.12s ease',
                      }}
                    >
                      <TableCell sx={{ fontSize: '0.6875rem', fontFamily: 'monospace', fontWeight: 600, color: theme.palette.text.primary, pl: 2.5 }}>
                        {bill.billNo}
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.6875rem', fontFamily: 'monospace', color: theme.palette.text.secondary }}>
                        {bill.labNo || '—'}
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary }}>
                        {(bill.items || []).length}
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={bill.status || 'UNPAID'}
                          size="small"
                          sx={{
                            height: 20,
                            fontSize: '0.5625rem',
                            fontWeight: 600,
                            bgcolor:
                              bill.status === 'PAID'
                                ? (isDark ? '#052E16' : '#F0FDF4')
                                : bill.status === 'PARTIAL'
                                  ? (isDark ? '#422006' : '#FFFBEB')
                                  : bill.status === 'CANCELLED'
                                    ? (isDark ? '#3B0764' : '#F5F3FF')
                                    : (isDark ? '#450A0A' : '#FEF2F2'),
                            color:
                              bill.status === 'PAID'
                                ? (isDark ? '#86EFAC' : '#166534')
                                : bill.status === 'PARTIAL'
                                  ? (isDark ? '#FDE68A' : '#92400E')
                                  : bill.status === 'CANCELLED'
                                    ? (isDark ? '#D8B4FE' : '#6D28D9')
                                    : (isDark ? '#FCA5A5' : '#991B1B'),
                          }}
                        />
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary }}>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 700, color: theme.palette.text.primary, fontSize: '0.6875rem', lineHeight: 1.2 }}>
                            {adToBsDate(bill.billedAt) || '—'}
                          </Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.5625rem', lineHeight: 1.2, display: 'block' }}>
                            {formatShortDate(bill.billedAt)}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.6875rem', textAlign: 'right', pr: 2.5 }}>
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePreviewBill(bill);
                          }}
                          startIcon={<ReceiptLongIcon sx={{ fontSize: 12 }} />}
                          sx={{
                            textTransform: 'none',
                            fontWeight: 600,
                            fontSize: '0.625rem',
                            borderRadius: 1,
                            px: 1,
                            py: 0.2,
                            minWidth: 55,
                            height: 24,
                            borderColor: theme.palette.divider,
                            color: theme.palette.text.secondary,
                            '&:hover': {
                              borderColor: theme.palette.primary.main,
                              color: theme.palette.primary.main,
                              bgcolor: isDark ? 'rgba(30, 58, 95, 0.15)' : 'rgba(30, 58, 95, 0.05)',
                            },
                          }}
                        >
                          Preview
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 2.5, pb: 2, borderTop: '1px solid', borderColor: theme.palette.divider, pt: 1.5, gap: 1 }}>
          {billsPatient && (
            <Button
              variant="contained"
              size="small"
              onClick={() => {
                setBillsDialogOpen(false);
                handleCreateBill(billsPatient);
              }}
              startIcon={<AddShoppingCartIcon sx={{ fontSize: 14 }} />}
              sx={{
                textTransform: 'none',
                fontWeight: 600,
                fontSize: '0.75rem',
                borderRadius: 1.25,
                bgcolor: theme.palette.info.main,
                '&:hover': { bgcolor: theme.palette.info.dark },
              }}
            >
              New Bill
            </Button>
          )}
          <Button
            variant="outlined"
            size="small"
            onClick={() => setBillsDialogOpen(false)}
            startIcon={<CloseIcon />}
            sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', borderRadius: 1.25, ml: 'auto' }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Bill Preview Dialog ──────────────────────────────── */}
      <Dialog
        open={previewDialogOpen}
        onClose={() => { setPreviewDialogOpen(false); setPreviewBill(null); }}
        maxWidth="xl"
        fullWidth
        slotProps={{
          backdrop: { sx: { bgcolor: 'rgba(0,0,0,0.4)' } },
        }}
        PaperProps={{
          sx: { borderRadius: 2, overflow: 'hidden', maxHeight: '95vh', display: 'flex', flexDirection: 'column' },
        }}
      >
        {/* Fragment (no wrapper Box) so DialogContent is a direct flex child of the paper
            and its flex:1/minHeight:0/overflow:auto actually take effect (scrollable preview). */}
        {previewBill && (
          <>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                px: 2.5,
                py: 1.5,
                borderBottom: '1px solid',
                borderColor: theme.palette.divider,
                bgcolor: theme.palette.background.paper,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box
                  sx={{
                    width: 32,
                    height: 32,
                    borderRadius: 1.5,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    bgcolor: isDark ? 'rgba(30, 58, 95, 0.4)' : '#EFF6FF',
                    color: theme.palette.primary.main,
                  }}
                >
                  <ReceiptLongIcon sx={{ fontSize: 16 }} />
                </Box>
                <Box>
                  <Typography sx={{ fontWeight: 700, fontSize: '0.875rem', color: theme.palette.text.primary }}>
                    Bill Preview
                  </Typography>
                  <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.6875rem' }}>
                    {previewBill.billNo} · {getPatientName(previewBill.patient)}
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', gap: 0.5 }}>
                <IconButton
                  size="small"
                  onClick={() => { setPreviewDialogOpen(false); setPreviewBill(null); }}
                  sx={{ color: theme.palette.text.secondary }}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Box>
            </Box>
            <DialogContent
              ref={previewContentRef}
              sx={{
                px: 3,
                py: 2,
                minHeight: 0,
                flex: 1,
                overflow: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 1.5,
                bgcolor: '#F1F5F9',
              }}
            >
              <InvoiceWidthPicker value={previewWidth} onChange={setPreviewWidth} />
              {/* Flex centering keeps the sheet horizontally centered; the scroll container keeps justify-content flex-start so a tall sheet stays reachable from its top. */}
              <Box ref={sheetWrapRef} sx={{ display: 'flex', justifyContent: 'center' }}>
                <InvoicePreview bill={previewBill} config={previewConfig} width={previewWidth} fitBox={fitBox} copyLabel={copyLabel} />
              </Box>
            </DialogContent>
            <DialogActions
              sx={{
                px: 3,
                pb: 2,
                borderTop: '1px solid',
                borderColor: theme.palette.divider,
                pt: 1.5,
                gap: 1,
                bgcolor: theme.palette.background.paper,
              }}
            >
              <Button
                variant="contained"
                size="small"
                onClick={handlePrint}
                disabled={printing}
                startIcon={printing ? <CircularProgress size={14} sx={{ color: 'white' }} /> : <PrintIcon />}
                sx={{
                  textTransform: 'none', fontWeight: 700, fontSize: '0.75rem', borderRadius: 1.25,
                  bgcolor: '#0D9488', '&:hover': { bgcolor: '#0F766E' },
                  '&.Mui-disabled': { bgcolor: isDark ? '#475569' : '#94A3B8' },
                }}
              >
                Print
              </Button>
              <Button
                variant="outlined"
                size="small"
                onClick={() => { setPreviewDialogOpen(false); setPreviewBill(null); }}
                startIcon={<CloseIcon />}
                sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', borderRadius: 1.25, ml: 'auto' }}
              >
                Close
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Hidden print area — sibling of the dialog (not inside it) so the print CSS hides the dialog portal. */}
      {previewBill && (
        <InvoicePrintArea bill={previewBill} config={previewConfig} width={previewWidth} copyLabel={copyLabel} />
      )}

      {/* ── Error Snackbar ───────────────────────────────────── */}
      <Snackbar
        open={!!error}
        autoHideDuration={5000}
        onClose={() => setError('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Box
          sx={{
            bgcolor: theme.palette.error.main,
            color: 'white',
            px: 2.5,
            py: 1.5,
            borderRadius: 2,
            fontWeight: 500,
            fontSize: '0.875rem',
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            boxShadow: isDark ? '0 8px 24px rgba(220,38,38,0.25)' : '0 8px 24px rgba(220,38,38,0.25)',
          }}
        >
          <span>⚠</span> {error}
        </Box>
      </Snackbar>
    </Box>
  );
}
