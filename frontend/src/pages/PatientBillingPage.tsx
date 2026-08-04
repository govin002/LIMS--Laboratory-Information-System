import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import MenuItem from '@mui/material/MenuItem';
import Chip from '@mui/material/Chip';
import Avatar from '@mui/material/Avatar';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import DialogTitle from '@mui/material/DialogTitle';

import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import InputAdornment from '@mui/material/InputAdornment';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Paper from '@mui/material/Paper';
import { useTheme } from '@mui/material/styles';
import { keyframes } from '@emotion/react';

// Icons
import CloseIcon from '@mui/icons-material/Close';
import PrintIcon from '@mui/icons-material/Print';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';

// API & Types
import { getActiveTests, searchPatients, createBill, registerBillPrint } from '../lib/api';
import { siteApi, clientApi } from '../lib/api-settings';
import { formatNPR, getPatientName } from '../lib/utils';
import type { LaboratoryTest, Patient, Bill } from '../types';
import { InvoicePreview, InvoiceWidthPicker, InvoicePrintArea, type InvoiceWidthValue } from '../components/InvoiceSummary';
import NepaliDatePicker from '../components/NepaliDatePicker';
import NepaliDate from 'nepali-date-converter';

// ─── Inline SVG Icon Components ────────────────────────────────

function RotateLeftIcon({ sx }: { sx?: any }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', ...sx }}>
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 4v6h6" /><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
      </svg>
    </Box>
  );
}

function KeyboardIcon({ sx }: { sx?: any }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', ...sx }}>
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="4" width="20" height="16" rx="2" /><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M10 16h4" />
      </svg>
    </Box>
  );
}

function UserIcon({ sx }: { sx?: any }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', ...sx }}>
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
      </svg>
    </Box>
  );
}

function BoxOpenIcon({ sx }: { sx?: any }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', ...sx }}>
      <svg width="3em" height="3em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
        <path d="m3.3 7 8.7 5 8.7-5" /><path d="M12 22V12" />
      </svg>
    </Box>
  );
}

function PlusCircleIcon({ sx }: { sx?: any }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', ...sx }}>
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="16" /><line x1="8" y1="12" x2="16" y2="12" />
      </svg>
    </Box>
  );
}

function CheckSquareIcon({ sx }: { sx?: any }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', ...sx }}>
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <polyline points="9 11 12 14 22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    </Box>
  );
}

function ChevronDownIcon({ sx }: { sx?: any }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', ...sx }}>
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <polyline points="6 9 12 15 18 9" />
      </svg>
    </Box>
  );
}

// ─── Types ─────────────────────────────────────────────────────

interface BillItemType {
  testId: string;
  code: string;
  name: string;
  price: number;
  qty: number;
  discountPercent: number;
  discountAmount: number;
  netTotal: number;
  serial: number;
}

// ─── Invoice Preview Dialog Component ─────────────────────────

function InvoicePreviewDialog({
  bill,
  open,
  onClose,
}: {
  bill: Bill | null;
  open: boolean;
  onClose: () => void;
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [invoiceConfig, setInvoiceConfig] = useState<Record<string, string> | null>(null);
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
  }, [bill?.id]);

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
    if (!bill || printing) return;
    setPrinting(true);
    try {
      const res = await registerBillPrint(bill.id);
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
    if (!content || !wrap || !open) return;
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
  }, [open, bill]);

  if (!bill) return null;

  const patientName = getPatientName(bill.patient || {});

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="xl"
        fullWidth
      slotProps={{
        backdrop: { sx: { bgcolor: isDark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.4)' } },
      }}
      PaperProps={{
        sx: {
          borderRadius: 2,
          bgcolor: '#F1F5F9',
          overflow: 'hidden',
          maxHeight: '95vh',
          display: 'flex',
          flexDirection: 'column',
        },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2.5, py: 1.5, bgcolor: '#FFFFFF', borderBottom: '1px solid', borderColor: 'divider', borderTopLeftRadius: 8, borderTopRightRadius: 8 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography sx={{ fontWeight: 700, fontSize: '0.9375rem' }}>Invoice Preview</Typography>
          <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.6875rem' }}>
            {bill.billNo} · {patientName}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <IconButton size="small" onClick={onClose} sx={{ color: theme.palette.text.secondary }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
      </Box>
      <DialogContent ref={previewContentRef} sx={{ px: 3, py: 2, minHeight: 0, flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <InvoiceWidthPicker value={previewWidth} onChange={setPreviewWidth} />
          {/* Flex centering keeps the sheet horizontally centered; the scroll container keeps justify-content flex-start so a tall sheet stays reachable from its top. */}
          <Box ref={sheetWrapRef} sx={{ display: 'flex', justifyContent: 'center' }}>
            <InvoicePreview bill={bill} config={invoiceConfig} width={previewWidth} fitBox={fitBox} copyLabel={copyLabel} />
          </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, bgcolor: '#FFFFFF', borderTop: '1px solid', borderColor: 'divider', pt: 1.5, gap: 1 }}>
        <Button variant="contained" onClick={handlePrint} disabled={printing}
          startIcon={printing ? <CircularProgress size={14} sx={{ color: 'white' }} /> : <PrintIcon />}
          sx={{
            textTransform: 'none', fontWeight: 700, fontSize: '0.75rem', borderRadius: 1.25,
            bgcolor: '#0D9488', '&:hover': { bgcolor: '#0F766E' },
            '&.Mui-disabled': { bgcolor: isDark ? '#475569' : '#94A3B8' },
          }}>
          Print
        </Button>
        <Button variant="outlined" onClick={onClose}
          startIcon={<CloseIcon />}
          sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', borderRadius: 1.25, ml: 'auto' }}>
          Close
        </Button>
      </DialogActions>
      </Dialog>
      {/* Hidden print area — sibling of the dialog (not inside it) so the print CSS hides the dialog portal. */}
      <InvoicePrintArea bill={bill} config={invoiceConfig} width={previewWidth} copyLabel={copyLabel} />
    </>
  );
}

// ─── Shake Animation ─────────────────────────────────────────

const shakeAnimation = keyframes`
  0%, 100% { transform: translateX(0); }
  10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); }
  20%, 40%, 60%, 80% { transform: translateX(5px); }
`;

// ─── Main Component ────────────────────────────────────────────

export function PatientBillingPage() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const location = useLocation();

  // ── Data ─────────────────────────────────────────────────────
  const [initialLoading, setInitialLoading] = useState(true);
  const [tests, setTests] = useState<LaboratoryTest[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');


  // ── Patient Search & Selection ──────────────────────────────
  const [patientSearch, setPatientSearch] = useState('');
  const [patientResults, setPatientResults] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [patientSearchLoading, setPatientSearchLoading] = useState(false);
  const [showPatientSearch, setShowPatientSearch] = useState(false);
  const [patientError, setPatientError] = useState(false);
  const patientSearchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Patient Profile Fields ───────────────────────────────────
  const [form, setForm] = useState({
    uhid: '',
    memberNo: '',
  });

  // ── Quick Item Entry ─────────────────────────────────────────
  const [billItems, setBillItems] = useState<BillItemType[]>([]);
  const [quickTestCode, setQuickTestCode] = useState('');
  const [quickTestName, setQuickTestName] = useState('');
  const [quickUnitPrice, setQuickUnitPrice] = useState('');
  const [quickQty, setQuickQty] = useState('1');
  const [quickDiscount, setQuickDiscount] = useState('');
  const [showTestResults, setShowTestResults] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const testDropdownRef = useRef<HTMLDivElement | null>(null);

  // ── Billing & Payment ────────────────────────────────────────
  const [discount, setDiscount] = useState('0');
  const [tenderAmt, setTenderAmt] = useState('');
  const [paymentType, setPaymentType] = useState('CASH');
  const [clients, setClients] = useState<any[]>([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [remarks, setRemarks] = useState('');
  const [billingDate, setBillingDate] = useState('');

  // ── Invoice Preview ──────────────────────────────────────────
  const [createdBill, setCreatedBill] = useState<Bill | null>(null);
  const [invoiceDialogOpen, setInvoiceDialogOpen] = useState(false);

  // ── Load Data & Pre-select patient from navigation state ────

  useEffect(() => {
    loadData();
    // Check if a patient was passed from Patient List
    const patientFromState = (location.state as any)?.patient;
    if (patientFromState) {
      selectPatient(patientFromState);
      // Clear the state so it doesn't re-select on re-render
      window.history.replaceState({}, document.title);
    }
  }, []);

  const loadData = async () => {
    setInitialLoading(true);
    try {
      const [testsData, clientsData] = await Promise.all([
        getActiveTests(),
        clientApi.list().catch(() => ({ data: [] })),
      ]);
      setTests(testsData);
      setClients(clientsData.data || []);
    } catch (err) {
      // silently fail — error will show in existing errorMsg state
    } finally {
      setInitialLoading(false);
    }
  };

  // ── Computed Values ──────────────────────────────────────────

  const subtotal = billItems.reduce((sum, item) => sum + item.netTotal, 0);
  const globalDiscValue = parseFloat(discount) || 0;
  const computedTotal = subtotal - globalDiscValue;
  const netPayable = computedTotal;
  const tenderValue = parseFloat(tenderAmt) || 0;
  const computedReturnAmt = Math.max(0, tenderValue - netPayable);

  // ── Keyboard shortcut (Ctrl+S) ──────────────────────────────

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSubmit();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPatient, billItems]);

  // ── Auto-scroll dropdown to keep highlighted item visible ───

  useEffect(() => {
    if (highlightedIndex < 0 || !testDropdownRef.current) return;
    const items = testDropdownRef.current.children;
    const target = items[highlightedIndex] as HTMLElement | undefined;
    if (target) {
      target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [highlightedIndex]);

  // ── Quick Item Search ────────────────────────────────────────

  // ── Patient Search ──────────────────────────────────────────

  const handlePatientSearch = (query: string) => {
    setPatientSearch(query);
    if (patientError) setPatientError(false);
    // Show dropdown eagerly when user starts typing
    if (query.trim()) {
      setShowPatientSearch(true);
    } else {
      setPatientResults([]);
      setShowPatientSearch(false);
      return;
    }
    if (patientSearchTimer.current) clearTimeout(patientSearchTimer.current);
    patientSearchTimer.current = setTimeout(async () => {
      setPatientSearchLoading(true);
      try {
        const results = await searchPatients(query);
        setPatientResults(results || []);
        // Keep dropdown open if there are results or the field still has text
        if (results?.length > 0) {
          setShowPatientSearch(true);
        }
      } catch { /* silent */ }
      finally { setPatientSearchLoading(false); }
    }, 300);
  };

  const selectPatient = (patient: Patient) => {
    setSelectedPatient(patient);
    setPatientError(false);
    setForm((prev) => ({ ...prev, uhid: patient.patientId }));
    setPatientSearch(getPatientName(patient));
    setShowPatientSearch(false);
    setPatientResults([]);
  };

  const clearPatientSelection = () => {
    setSelectedPatient(null);
    setPatientSearch('');
    setForm((prev) => ({ ...prev, uhid: '' }));
  };

  // ── Quick Item Search ────────────────────────────────────────

  const filteredTests = tests.filter((t) => {
    const q = quickTestName.toLowerCase();
    return (
      t.name.toLowerCase().includes(q) ||
      t.code.toLowerCase().includes(q)
    );
  });

  // ── Order Item Handlers ──────────────────────────────────────

  const addOrderItem = (test: LaboratoryTest) => {
    if (billItems.find((t) => t.testId === test.id)) {
      setErrorMsg(`"${test.name}" is already added to the bill`);
      return;
    }
    const newSerial = billItems.length + 1;
    const qty = parseInt(quickQty) || 1;
    const price = test.price;
    const discPct = parseFloat(quickDiscount) || 0;
    const discAmt = (price * qty * discPct) / 100;
    setBillItems((prev) => [
      ...prev,
      {
        testId: test.id,
        code: test.code,
        name: test.name,
        price,
        qty,
        discountPercent: discPct,
        discountAmount: discAmt,
        netTotal: price * qty - discAmt,
        serial: newSerial,
      },
    ]);
    setQuickTestCode('');
    setQuickTestName('');
    setQuickUnitPrice('');
    setQuickQty('1');
    setQuickDiscount('');
    setShowTestResults(false);
  };

  const removeOrderItem = (testId: string) => {
    setBillItems((prev) => prev.filter((t) => t.testId !== testId).map((t, i) => ({ ...t, serial: i + 1 })));
  };

  const updateItemField = (testId: string, field: string, value: any) => {
    setBillItems((prev) =>
      prev.map((item) => {
        if (item.testId !== testId) return item;
        const updated = { ...item, [field]: value };
        if (['price', 'qty', 'discountPercent'].includes(field)) {
          const p = field === 'price' ? parseFloat(value) || 0 : item.price;
          const q = field === 'qty' ? parseInt(value) || 0 : item.qty;
          const dp = field === 'discountPercent' ? parseFloat(value) || 0 : item.discountPercent;
          updated.discountAmount = (p * q * dp) / 100;
          updated.netTotal = p * q - updated.discountAmount;
        }
        return updated;
      })
    );
  };

  // ── Quick Select Test from Dropdown ──────────────────────────

  const handleQuickSelectTest = (test: LaboratoryTest) => {
    setQuickUnitPrice(String(test.price));
    addOrderItem(test);
  };

  // ── Submit ───────────────────────────────────────────────────

  const handleSubmit = async () => {
    if (!selectedPatient) {
      setErrorMsg('Please search and select a patient first');
      setPatientError(true);
      return;
    }
    if (billItems.length === 0) {
      setErrorMsg('Please add at least one test item');
      return;
    }
    setSubmitting(true);
    try {
      const patientId = selectedPatient.id;
      const itemDiscounts = billItems.reduce((sum, item) => sum + item.discountAmount, 0);
      const payments = parseFloat(tenderAmt) > 0
        ? [{ amount: parseFloat(tenderAmt), paymentMode: paymentType }]
        : [];

      // Convert BS billing date to AD/ISO string for the API
      let adBilledAt: string | undefined;
      let billedAtBS: string | undefined;
      if (billingDate) {
        const [y, m, d] = billingDate.split('-').map(Number);
        const nd = new NepaliDate(y, m - 1, d);
        adBilledAt = nd.toJsDate().toISOString();
        billedAtBS = billingDate; // Store the original BS date
      }

      const result = await createBill({
        patientId,
        clientId: selectedClientId || undefined,
        subTotal: subtotal,
        discount: itemDiscounts + globalDiscValue,
        totalAmount: computedTotal,
        status: netPayable <= 0 ? 'PAID' : 'UNPAID',
        billedAt: adBilledAt,
        billedAtBS: billedAtBS,
        items: billItems.map((item) => ({
          testId: item.testId,
          price: item.price,
          discount: item.discountAmount,
          netAmount: item.netTotal,
        })),
        payments,
      });

      setSuccessMsg('Bill created successfully!');
      // Store the created bill and show invoice preview
      setCreatedBill(result);
      resetForm();
      setInvoiceDialogOpen(true);
    } catch (err: any) {
      const msg = err.response?.data?.message;
      if (err.response?.status === 403 && msg === 'Missing CSRF token') {
        setErrorMsg('Session expired. Please log out and log in again.');
      } else {
        setErrorMsg(msg || 'Failed to create bill');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSelectedPatient(null);
    setPatientSearch('');
    setPatientResults([]);
    setSelectedClientId('');
    setBillItems([]);
    setQuickTestCode('');
    setQuickTestName('');
    setQuickQty('1');
    setDiscount('0');
    setTenderAmt('');
    setRemarks('');
    setBillingDate('');
  };

  // ── Styles ──────────────────────────────────────────────────

  const hideSpinners = {
    '& input[type=number]::-webkit-inner-spin-button, & input[type=number]::-webkit-outer-spin-button': {
      WebkitAppearance: 'none', margin: 0,
    },
    '& input[type=number]': { MozAppearance: 'textfield' },
  };

  const preventNumberScroll = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
    }
  };

  const fieldSx = {
    '& .MuiOutlinedInput-root': {
      borderRadius: 0.75,
      fontSize: '0.625rem',
      bgcolor: isDark ? '#1E293B' : '#FFFFFF',
    },
    '& .MuiInputLabel-root': { fontSize: '0.5625rem' },
    '& .MuiFormHelperText-root': { fontSize: '0.5rem', ml: 0 },
    ...hideSpinners,
  };

  // ── Filtered tests for dropdown ──────────────────────────────

  const showSearchDropdown = showTestResults && quickTestName.trim().length > 0 && filteredTests.length > 0;

  // ── Render ──────────────────────────────────────────────────

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, height: '100%' }}>
      {/* ═══════════════ HEADER TOOLBAR ═════════════════════════ */}
      <Box sx={{
        display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.5,
        p: 0.75, borderRadius: 1.25,
        bgcolor: isDark ? '#1E293B' : '#FFFFFF',
        border: '1px solid', borderColor: theme.palette.divider,
      }}>
        {/* Left side */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
            <Typography variant="h6" sx={{ fontWeight: 800, fontSize: '0.85rem', color: theme.palette.text.primary }}>
              Billing
            </Typography>
            <ChevronDownIcon sx={{ fontSize: 13, color: theme.palette.text.disabled }} />
          </Box>
          <Divider orientation="vertical" flexItem sx={{ height: 18, mx: 0.15 }} />
          <Button
            size="small"
            variant="outlined"
            startIcon={<RotateLeftIcon />}
            onClick={resetForm}
            sx={{
              textTransform: 'none', fontWeight: 600, fontSize: '0.625rem',
              borderRadius: 0.75, color: theme.palette.text.secondary,
              borderColor: theme.palette.divider, px: 0.75, py: 0.2,
            }}
          >
            Clear
          </Button>
          {/* Wrap disabled button in a span so Tooltip can detect events */}
          <Box component="span">
            <Button
              size="small"
              variant="contained"
              disabled={submitting || billItems.length === 0 || !selectedPatient}
              startIcon={submitting ? <CircularProgress size={14} sx={{ color: 'white' }} /> : <KeyboardIcon />}
              onClick={handleSubmit}
              sx={{
                textTransform: 'none', fontWeight: 600, fontSize: '0.625rem',
                borderRadius: 0.75, px: 0.75, py: 0.2,
                bgcolor: '#0D9488', '&:hover': { bgcolor: '#0F766E' },
                '&.Mui-disabled': { bgcolor: isDark ? '#475569' : '#94A3B8', opacity: 0.55 },
                color: '#FFFFFF',
              }}
            >
              Submit (Ctrl+S)
            </Button>
          </Box>
        </Box>
      </Box>

      {/* ═══════════════ PATIENT PROFILE & METADATA ROW ═══════════════ */}
      <Box sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: '1fr auto' },
        gap: 0.5, alignItems: 'center',
        p: 0.75, borderRadius: 1.25,
        bgcolor: isDark ? '#1E293B' : '#FFFFFF',
        border: '1px solid', borderColor: theme.palette.divider,
      }}>
        {/* Patient Search Field */}
        <Box sx={{ position: 'relative' }}>
          <TextField
            size="small"
            label="Search Patient"
            placeholder="Name, ID or mobile..."
            value={patientSearch}
            onChange={(e) => handlePatientSearch(e.target.value)}
            onFocus={() => { setPatientError(false); if (patientSearch.trim()) { if (patientResults.length > 0) setShowPatientSearch(true); else handlePatientSearch(patientSearch); } }}
            onBlur={() => setTimeout(() => setShowPatientSearch(false), 180)}
            slotProps={{
              input: {
                endAdornment: selectedPatient ? (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={clearPatientSelection} sx={{ width: 18, height: 18 }}>
                      <CloseIcon sx={{ fontSize: 14 }} />
                    </IconButton>
                  </InputAdornment>
                ) : patientSearchLoading ? (
                  <InputAdornment position="end">
                    <CircularProgress size={14} />
                  </InputAdornment>
                ) : null,
              },
            }}
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: 0.75, fontSize: '0.6875rem',
                ...(patientError ? { borderColor: '#EF4444', '& fieldset': { borderColor: '#EF4444', borderWidth: 2 } } : {}),
              },
              '& .MuiInputLabel-root': { fontSize: '0.625rem', ...(patientError ? { color: '#EF4444' } : {}) },
              ...(patientError ? { '& .MuiFormLabel-root': { color: '#EF4444' } } : {}),
              ...(patientError ? { animation: `${shakeAnimation} 0.5s ease-in-out` } : {}),
            }}
          />
          {/* Patient search results dropdown */}
          {showPatientSearch && patientResults.length > 0 && (
            <Paper sx={{
              position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 20,
              mt: 0.25, maxHeight: 200, overflow: 'auto', borderRadius: 1,
              border: '1px solid', borderColor: theme.palette.divider,
              boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
            }}>
              {patientResults.slice(0, 10).map((p) => (
                <Box
                  key={p.id}
                  onMouseDown={() => selectPatient(p)}
                  sx={{
                    px: 1.25, py: 0.75, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 1,
                    '&:hover': { bgcolor: theme.palette.action.hover },
                    borderBottom: '1px solid', borderColor: theme.palette.divider,
                  }}
                >
                  <Avatar sx={{ width: 24, height: 24, fontSize: '0.625rem', fontWeight: 600, bgcolor: theme.palette.primary.main }}>
                    {getPatientName(p).charAt(0)}
                  </Avatar>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.75rem' }}>{getPatientName(p)}</Typography>
                    <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.625rem' }}>
                      {p.patientId} &middot; {p.age}{p.ageUnit} &middot; {p.mobile}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Paper>
          )}
          {showPatientSearch && patientSearch.trim() && !patientSearchLoading && patientResults.length === 0 && (
            <Paper sx={{
              position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 20,
              mt: 0.25, borderRadius: 1,
              border: '1px solid', borderColor: theme.palette.divider,
              boxShadow: '0 4px 16px rgba(0,0,0,0.12)', px: 1.25, py: 1,
            }}>
              <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.75rem' }}>
                No patients found
              </Typography>
            </Paper>
          )}
        </Box>

        {/* Profile Section */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 0.5 }}>
          <Avatar sx={{
            width: 26, height: 26,
            bgcolor: selectedPatient ? theme.palette.primary.main : (isDark ? '#334155' : '#1E293B'),
            color: '#FFFFFF',
            fontSize: '0.75rem',
          }}>
            {selectedPatient ? getPatientName(selectedPatient).charAt(0) : <UserIcon sx={{ fontSize: 16 }} />}
          </Avatar>
          <Box>
            <Typography sx={{ fontWeight: 700, fontSize: '0.6875rem', color: theme.palette.text.primary, lineHeight: 1.2 }}>
              {selectedPatient ? getPatientName(selectedPatient) : 'No patient selected'}
            </Typography>
            <Typography sx={{ fontSize: '0.5625rem', color: theme.palette.text.secondary, lineHeight: 1.2 }}>
              {selectedPatient
                ? `${selectedPatient.age} ${selectedPatient.ageUnit} &middot; ${selectedPatient.mobile}`
                : 'Search & select a patient above'}
            </Typography>
          </Box>
        </Box>


      </Box>

      {/* ── Client Selector ──────────────────────────────── */}
      <Box sx={{
        display: 'flex', alignItems: 'center', gap: 1,
        px: 0.75, py: 0.5, borderRadius: 1.25,
        bgcolor: isDark ? '#1E293B' : '#FFFFFF',
        border: '1px solid', borderColor: theme.palette.divider,
      }}>
        <Typography variant="caption" sx={{
          fontWeight: 600, fontSize: '0.625rem',
          color: theme.palette.text.secondary, whiteSpace: 'nowrap',
        }}>
          Referring Client:
        </Typography>
        <TextField
          select
          size="small"
          value={selectedClientId}
          onChange={(e) => setSelectedClientId(e.target.value)}
          disabled={!selectedPatient}
          sx={{
            minWidth: 200,
            '& .MuiOutlinedInput-root': { borderRadius: 0.75, fontSize: '0.625rem' },
          }}
        >
          <MenuItem value="">
            <em style={{ color: '#94A3B8' }}>None (Self / Walk-in)</em>
          </MenuItem>
          {clients.filter(c => c.isActive !== false).map((client: any) => (
            <MenuItem key={client.id} value={client.id}>
              {client.name} {client.code ? `(${client.code})` : ''}
            </MenuItem>
          ))}
        </TextField>
        {selectedClientId && (
          <Chip
            label={clients.find(c => c.id === selectedClientId)?.name || 'Selected'}
            size="small"
            onDelete={() => setSelectedClientId('')}
            sx={{
              height: 20, fontSize: '0.55rem', fontWeight: 600,
              bgcolor: '#0D948810', color: '#0D9488',
            }}
          />
        )}
      </Box>

      {/* ═══════════════ INLINE ITEM ENTRY ROW & TABLE ═══════════════ */}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <Card variant="outlined" sx={{ borderRadius: 1.25, height: '100%', display: 'flex', flexDirection: 'column' }}>
          <CardContent sx={{ p: 1, '&:last-child': { pb: 1 }, display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
            {/* Entry Row */}
            <Box sx={{
              display: 'grid',
              gridTemplateColumns: '28px 80px 1fr 80px 50px 70px 80px 36px 36px',
              gap: 0.75, alignItems: 'center',
            }}>
              {/* Column Headers */}
              {['#', 'Test Code', 'Test Name', 'Unit Price', 'Qty', 'Discount', 'Net Total', '', ''].map((h, i) => (
                <Typography key={h || `col-${i}`} variant="caption" sx={{ fontWeight: 700, color: theme.palette.text.secondary, fontSize: '0.625rem', textTransform: 'uppercase' }}>
                  {h}
                </Typography>
              ))}
            </Box>

            {/* Entry Row Fields */}
            <Box sx={{
              display: 'grid',
              gridTemplateColumns: '28px 80px 1fr 80px 50px 70px 80px 36px 36px',
              gap: 0.75, alignItems: 'center', mt: 0.5,
            }}>
              <Typography variant="caption" sx={{ textAlign: 'center', color: theme.palette.text.disabled, fontSize: '0.75rem', fontWeight: 600 }}>
                {billItems.length + 1}
              </Typography>
              <TextField
                size="small"
                placeholder="Code"
                value={quickTestCode}
                disabled={!selectedPatient}
                onChange={(e) => { setQuickTestCode(e.target.value); setQuickTestName(e.target.value); setShowTestResults(true); }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 0.75, fontSize: '0.5625rem' } }}
              />
              <Box sx={{ position: 'relative' }}>
                <TextField
                  size="small"
                  placeholder="Test Name"
                  value={quickTestName}
                  disabled={!selectedPatient}
                  onChange={(e) => { setQuickTestName(e.target.value); setShowTestResults(true); setHighlightedIndex(-1); }}
                  onBlur={() => setTimeout(() => { setShowTestResults(false); setHighlightedIndex(-1); }, 150)}
                  onFocus={() => { if (quickTestName.trim()) setShowTestResults(true); }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setHighlightedIndex((prev) =>
                        prev < filteredTests.length - 1 ? prev + 1 : 0
                      );
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setHighlightedIndex((prev) =>
                        prev > 0 ? prev - 1 : filteredTests.length - 1
                      );
                    } else if (e.key === 'Enter' && highlightedIndex >= 0 && filteredTests.length > 0) {
                      e.preventDefault();
                      handleQuickSelectTest(filteredTests[highlightedIndex]);
                      setHighlightedIndex(-1);
                    }
                  }}
                  sx={{ width: '100%', '& .MuiOutlinedInput-root': { borderRadius: 0.75, fontSize: '0.5625rem' } }}
                />
                {/* Search results dropdown */}
                {showSearchDropdown && (
                  <Paper ref={testDropdownRef} sx={{
                    position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 10,
                    mt: 0.25, maxHeight: 180, overflow: 'auto', borderRadius: 1,
                    border: '1px solid', borderColor: theme.palette.divider,
                    boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
                  }}>
                    {filteredTests.slice(0, 8).map((test, idx) => (
                      <Box
                        key={test.id}
                        onMouseDown={() => handleQuickSelectTest(test)}
                        onMouseEnter={() => setHighlightedIndex(idx)}
                        sx={{
                          px: 1.25, py: 0.75, cursor: 'pointer',
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                          bgcolor: highlightedIndex === idx ? (isDark ? '#1E293B' : '#EEF2FF') : 'transparent',
                          '&:hover': { bgcolor: isDark ? '#1E293B' : '#EEF2FF' },
                          borderBottom: '1px solid', borderColor: theme.palette.divider,
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.75rem' }}>{test.name}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.625rem' }}>{test.code}</Typography>
                        </Box>
                        <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.75rem', color: theme.palette.primary.main, flexShrink: 0 }}>
                          {formatNPR(test.price)}
                        </Typography>
                      </Box>
                    ))}
                  </Paper>
                )}
              </Box>
              <TextField
                size="small"
                placeholder="0"
                value={quickUnitPrice}
                disabled={!selectedPatient}
                onChange={(e) => setQuickUnitPrice(e.target.value)}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 0.75, fontSize: '0.5625rem' } }}
              />
              <TextField
                size="small"
                value={quickQty}
                type="number"
                disabled={!selectedPatient}
                onChange={(e) => setQuickQty(e.target.value)}
                onKeyDown={preventNumberScroll}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 0.75, fontSize: '0.5625rem' }, ...hideSpinners }}
              />
              <TextField
                size="small"
                placeholder="%"
                value={quickDiscount}
                disabled={!selectedPatient}
                onChange={(e) => setQuickDiscount(e.target.value)}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 0.75, fontSize: '0.5625rem' } }}
              />
              <TextField
                size="small"
                value="0"
                InputProps={{ readOnly: true }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 0.75, fontSize: '0.625rem', bgcolor: isDark ? '#0F172A' : '#F8FAFC' } }}
              />
              <Tooltip title="Add item">
                <Box component="span">
                  <IconButton
                    size="small"
                    onClick={() => {
                      if (filteredTests.length > 0) {
                        handleQuickSelectTest(filteredTests[0]);
                      }
                    }}
                    sx={{
                      bgcolor: '#0D9488', color: 'white', borderRadius: 1,
                      width: 26, height: 26,
                      '&:hover': { bgcolor: '#0F766E' },
                      '&.Mui-disabled': { bgcolor: '#94A3B8' },
                    }}
                    disabled={!selectedPatient || !quickTestName.trim() || filteredTests.length === 0}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
                      <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                  </IconButton>
                </Box>
              </Tooltip>
              <Tooltip title="Validate">
                <Box component="span">
                <IconButton
                  size="small"
                  disabled={!selectedPatient}
                  sx={{
                    color: '#0D9488', borderRadius: 1,
                    width: 26, height: 26,
                    border: '1px solid', borderColor: '#0D948840',
                  }}
                >                    <CheckSquareIcon sx={{ fontSize: 14 }} />
                </IconButton>
                </Box>
              </Tooltip>
            </Box>

            <Divider sx={{ my: 1 }} />

            {/* ── Order Table ────────────────────────────────── */}
            {billItems.length === 0 ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, py: 3 }}>
                <BoxOpenIcon sx={{ fontSize: 36, color: theme.palette.text.disabled, opacity: 0.35 }} />
                <Typography variant="body2" sx={{ color: theme.palette.text.disabled, mt: 1, fontSize: '0.75rem' }}>
                  No data! Looks like there is no data.
                </Typography>
              </Box>
            ) : (
              <Box sx={{ flex: 1, overflow: 'auto', minHeight: 0 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      {['SN', 'Test Code', 'Test Name', 'Unit Price', 'Qty', 'Discount %', 'Discount Amount', 'Net Total', 'Action'].map((h) => (
                        <TableCell key={h} sx={{
                          fontWeight: 700, fontSize: '0.5625rem', textTransform: 'uppercase',
                          color: theme.palette.text.secondary, py: 0.4, px: 0.5,
                          bgcolor: isDark ? '#0F172A' : '#F8FAFC',
                          borderBottom: '1px solid', borderColor: theme.palette.divider,
                        }}>
                          {h}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {billItems.map((item, idx) => (
                      <TableRow key={item.testId} hover sx={{ '&:hover': { bgcolor: theme.palette.action.hover } }}>
                        <TableCell sx={{ py: 0.25, px: 0.5, fontSize: '0.625rem' }}>{idx + 1}</TableCell>
                        <TableCell sx={{ py: 0.25, px: 0.5 }}>
                          <Typography variant="caption" sx={{ fontFamily: 'monospace', fontSize: '0.625rem', fontWeight: 600 }}>
                            {item.code}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ py: 0.25, px: 0.5 }}>
                          <Typography variant="body2" sx={{ fontSize: '0.625rem', fontWeight: 500 }}>{item.name}</Typography>
                        </TableCell>
                        <TableCell sx={{ py: 0.25, px: 0.5 }}>
                          <TextField
                            size="small"
                            type="number"
                            value={item.price}
                            onChange={(e) => updateItemField(item.testId, 'price', e.target.value)}
                            onKeyDown={preventNumberScroll}
                            sx={{ width: 50, '& .MuiOutlinedInput-root': { borderRadius: 0.75, fontSize: '0.5rem' }, ...hideSpinners }}
                          />
                        </TableCell>
                        <TableCell sx={{ py: 0.25, px: 0.5 }}>
                          <TextField
                            size="small"
                            type="number"
                            value={item.qty}
                            onChange={(e) => updateItemField(item.testId, 'qty', e.target.value)}
                            onKeyDown={preventNumberScroll}
                            sx={{ width: 35, '& .MuiOutlinedInput-root': { borderRadius: 0.75, fontSize: '0.5rem' }, ...hideSpinners }}
                          />
                        </TableCell>
                        <TableCell sx={{ py: 0.2, px: 0.5 }}>
                          <TextField
                            size="small"
                            type="number"
                            value={item.discountPercent}
                            onChange={(e) => updateItemField(item.testId, 'discountPercent', e.target.value)}
                            onKeyDown={preventNumberScroll}
                            sx={{ width: 45, '& .MuiOutlinedInput-root': { borderRadius: 0.75, fontSize: '0.5rem' }, ...hideSpinners }}
                          />
                        </TableCell>
                        <TableCell sx={{ py: 0.25, px: 0.5 }}>
                          <Typography sx={{ fontWeight: 600, fontSize: '0.625rem', color: '#DC2626' }}>
                            {formatNPR(item.discountAmount)}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ py: 0.25, px: 0.5 }}>
                          <Typography sx={{ fontWeight: 700, fontSize: '0.625rem', color: theme.palette.primary.main }}>
                            {formatNPR(item.netTotal)}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ py: 0.25, px: 0.5 }}>
                          <IconButton
                            size="small"
                            onClick={() => removeOrderItem(item.testId)}
                            sx={{ color: '#EF4444', fontSize: '0.625rem', width: 18, height: 18 }}
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              <line x1="10" y1="11" x2="10" y2="17" /><line x1="14" y1="11" x2="14" y2="17" />
                            </svg>
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>



      {/* ═══════════════ BOTTOM: SUB TOTAL & PAYMENT ═══════════════════ */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr' }, gap: 1 }}>

        {/* ─── Column 3: Sub Total & Payment Panel ────────────── */}
        <Card variant="outlined" sx={{ borderRadius: 1.25, borderLeft: '3px solid', borderLeftColor: theme.palette.primary.main }}>
          <CardContent sx={{ p: 1, '&:last-child': { pb: 1 } }}>
            <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, mb: 1, color: theme.palette.text.primary }}>
              Sub Total: {formatNPR(subtotal)}
            </Typography>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              {/* Discount */}
              <Box sx={{ display: 'grid', gridTemplateColumns: '60px 1fr', gap: 0.5, alignItems: 'center' }}>
                <Typography variant="caption" sx={{ fontSize: '0.5625rem', fontWeight: 600, color: theme.palette.text.secondary, whiteSpace: 'nowrap' }}>
                  Discount :
                </Typography>
                <TextField size="small" type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} onKeyDown={preventNumberScroll} disabled={!selectedPatient} placeholder="Extra discount (NPR)" sx={{ flex: 1, maxWidth: 200, ...fieldSx }} />
              </Box>

              {/* Total Amt */}
              <Box sx={{ display: 'grid', gridTemplateColumns: '60px 1fr', gap: 0.5, alignItems: 'center' }}>
                <Typography variant="caption" sx={{ fontSize: '0.5625rem', fontWeight: 600, color: theme.palette.text.secondary, whiteSpace: 'nowrap' }}>
                  Total Amt :
                </Typography>
                <TextField size="small" value={formatNPR(computedTotal)} InputProps={{ readOnly: true }}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 0.75, fontSize: '0.625rem', bgcolor: isDark ? '#0F172A' : '#F8FAFC' } }} />
              </Box>

              {/* Billing Date (BS) */}
              <Box sx={{ display: 'grid', gridTemplateColumns: '60px 1fr', gap: 0.5, alignItems: 'center' }}>
                <Typography variant="caption" sx={{ fontSize: '0.5625rem', fontWeight: 600, color: theme.palette.text.secondary, whiteSpace: 'nowrap' }}>
                  Bill Date :
                </Typography>
                <NepaliDatePicker
                  value={billingDate}
                  onChange={(bsDate) => setBillingDate(bsDate)}
                  label=""
                  placeholder="Select billing date (BS)"
                  size="small"
                  disabled={!selectedPatient}
                />
              </Box>

              {/* Net Payable */}
              <Box sx={{ display: 'grid', gridTemplateColumns: '60px 1fr', gap: 0.5, alignItems: 'center' }}>
                <Typography variant="caption" sx={{ fontSize: '0.5625rem', fontWeight: 600, color: theme.palette.text.secondary, whiteSpace: 'nowrap' }}>
                  Net Payable :
                </Typography>
                <Typography sx={{ fontWeight: 800, fontSize: '0.625rem', color: '#DC2626', whiteSpace: 'nowrap' }}>
                  RS : {formatNPR(netPayable)}
                </Typography>
              </Box>

              {/* Tender Amt + Return (auto-computed) */}
              <Box sx={{ display: 'grid', gridTemplateColumns: '60px 1fr', gap: 0.5, alignItems: 'center' }}>
                <Typography variant="caption" sx={{ fontSize: '0.5625rem', fontWeight: 600, color: theme.palette.text.secondary, whiteSpace: 'nowrap' }}>
                  Tender Amt :
                </Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0.75, alignItems: 'center' }}>
                  <TextField size="small" type="number" value={tenderAmt} onChange={(e) => setTenderAmt(e.target.value)} onKeyDown={preventNumberScroll} disabled={!selectedPatient} placeholder="0" sx={fieldSx} />
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Typography variant="caption" sx={{ fontSize: '0.5625rem', fontWeight: 500, color: theme.palette.text.secondary, whiteSpace: 'nowrap' }}>Return Amt:</Typography>
                    <TextField
                      size="small"
                      value={tenderAmt ? formatNPR(computedReturnAmt) : '—'}
                      InputProps={{ readOnly: true }}
                      sx={{
                        flex: 1,
                        '& .MuiOutlinedInput-root': {
                          borderRadius: 0.75, fontSize: '0.625rem',
                          bgcolor: isDark ? '#0F172A' : '#F8FAFC',
                        },
                      }}
                    />
                  </Box>
                </Box>
              </Box>

              {/* Payment Type */}
              <Box sx={{ display: 'grid', gridTemplateColumns: '60px 1fr', gap: 0.5, alignItems: 'center' }}>
                <Typography variant="caption" sx={{ fontSize: '0.5625rem', fontWeight: 600, color: theme.palette.text.secondary, whiteSpace: 'nowrap' }}>
                  Payment type :
                </Typography>
                <TextField select size="small" value={paymentType} onChange={(e) => setPaymentType(e.target.value)} disabled={!selectedPatient} sx={fieldSx}>
                  <MenuItem value="CASH">CASH</MenuItem>
                  <MenuItem value="CARD">CARD</MenuItem>
                  <MenuItem value="QR">QR</MenuItem>
                  <MenuItem value="ONLINE">ONLINE</MenuItem>
                </TextField>
              </Box>

              {/* Remarks */}
              <Box sx={{ display: 'grid', gridTemplateColumns: '60px 1fr', gap: 0.5, alignItems: 'center' }}>
                <Typography variant="caption" sx={{ fontSize: '0.5625rem', fontWeight: 600, color: theme.palette.text.secondary, whiteSpace: 'nowrap' }}>
                  Remarks :
                </Typography>
                <TextField size="small" value={remarks} onChange={(e) => setRemarks(e.target.value)} disabled={!selectedPatient} placeholder="Enter remarks" sx={fieldSx} />
              </Box>

              {/* Add Payment Button */}
              <Button
                variant="contained"
                fullWidth
                startIcon={<PlusCircleIcon />}
                disabled={submitting || billItems.length === 0 || !selectedPatient}
                onClick={handleSubmit}
                sx={{
                  textTransform: 'none', fontWeight: 700, fontSize: '0.75rem',
                  borderRadius: 0.75, py: 0.6, mt: 0.25,
                  bgcolor: '#0D9488', '&:hover': { bgcolor: '#0F766E' },
                }}
              >
                {submitting ? <CircularProgress size={16} sx={{ color: 'white', mr: 1 }} /> : null}
                Add Payment
              </Button>
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* ═══════════════ NOTIFICATIONS ════════════════════════════ */}
      <Snackbar
        open={!!successMsg}
        autoHideDuration={4000}
        onClose={() => setSuccessMsg('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="success" sx={{ borderRadius: 2, fontWeight: 500 }}>{successMsg}</Alert>
      </Snackbar>

      <Snackbar
        open={!!errorMsg}
        autoHideDuration={5000}
        onClose={() => setErrorMsg('')}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert severity="error" sx={{ borderRadius: 2, fontWeight: 600, fontSize: '0.875rem', py: 0.75, px: 2 }}>{errorMsg}</Alert>
      </Snackbar>

      {/* ═══════════════ INVOICE PREVIEW DIALOG ══════════════════ */}
      <InvoicePreviewDialog
        bill={createdBill}
        open={invoiceDialogOpen}
        onClose={() => {
          setInvoiceDialogOpen(false);
          setCreatedBill(null);
        }}
      />

      {/* Initial loading */}
      {initialLoading && (
        <Box sx={{
          position: 'fixed', inset: 0,
          bgcolor: isDark ? 'rgba(15,23,42,0.85)' : 'rgba(248,250,252,0.7)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1200,
        }}>
          <Box sx={{ textAlign: 'center' }}>
            <CircularProgress size={40} />
            <Typography variant="body2" sx={{ mt: 2, color: theme.palette.text.secondary }}>Loading data...</Typography>
          </Box>
        </Box>
      )}
    </Box>
  );
}
