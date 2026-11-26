import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import Avatar from '@mui/material/Avatar';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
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
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { useTheme } from '@mui/material/styles';
import { keyframes } from '@emotion/react';

// Icons
import CloseIcon from '@mui/icons-material/Close';
import PrintIcon from '@mui/icons-material/Print';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import CancelIcon from '@mui/icons-material/Cancel';
import SearchIcon from '@mui/icons-material/Search';

// API & Types
import { getActiveTests, searchPatients, createBill, registerBillPrint } from '../lib/api';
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
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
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

function TrashIcon({ sx }: { sx?: any }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', ...sx }}>
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        <line x1="10" y1="11" x2="10" y2="17" /><line x1="14" y1="11" x2="14" y2="17" />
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
  const [invoiceConfig] = useState<Record<string, string> | null>(null);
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
            color="primary"
            sx={{ textTransform: 'none', fontWeight: 700, fontSize: '0.75rem', borderRadius: 1.25 }}>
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

// ─── Small Presentational Helpers ────────────────────────────

function SectionHeader({ icon, title, action }: { icon: React.ReactNode; title: string; action?: React.ReactNode }) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  return (
    <Box sx={{
      display: 'flex', alignItems: 'center', gap: 1.25,
      px: 2, py: 1.4,
      borderBottom: '1px solid', borderColor: 'divider',
      bgcolor: isDark ? '#0F172A' : '#F8FAFC',
      borderTopLeftRadius: 12, borderTopRightRadius: 12,
    }}>
      <Box sx={{ display: 'flex', alignItems: 'center', color: '#3B82F6' }}>
        {icon}
      </Box>
      <Typography sx={{ fontWeight: 700, fontSize: '0.8125rem', color: theme.palette.text.primary }}>{title}</Typography>
      {action && <Box sx={{ ml: 'auto' }}>{action}</Box>}
    </Box>
  );
}

function StatTile({ label, value, accent, highlight }: { label: string; value: string; accent: string; highlight?: boolean }) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  return (
    <Box sx={{
      p: 1.5,
      borderRadius: 2,
      bgcolor: isDark ? '#1E293B' : '#FFFFFF',
      border: '1px solid', borderColor: 'divider',
      borderLeft: `3px solid ${accent}`,
      transition: 'transform 0.15s ease, box-shadow 0.15s ease',
      '&:hover': { transform: 'translateY(-1px)', boxShadow: '0 6px 16px rgba(15,23,42,0.08)' },
    }}>
      <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.6875rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
        {label}
      </Typography>
      <Typography sx={{
        mt: 0.25,
        fontWeight: 800, fontSize: highlight ? '1rem' : '0.9375rem',
        color: highlight ? accent : theme.palette.text.primary,
        fontVariantNumeric: 'tabular-nums',
      }}>
        {value}
      </Typography>
    </Box>
  );
}

// ─── Main Component ────────────────────────────────────────────

/** Clamp a number into [min, max]. */
function clampNumber(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function PatientBillingPage() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const location = useLocation();
  const navigate = useNavigate();

  // ── Data ─────────────────────────────────────────────────────
  const [initialLoading, setInitialLoading] = useState(true);
  const [tests, setTests] = useState<LaboratoryTest[]>([]);
  const [submitting, setSubmitting] = useState(false);
  // Synchronous re-entrancy guard: Ctrl+S / double click can call
  // handleSubmit again before React re-renders with submitting=true.
  const submittingRef = useRef(false);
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
  const [, setForm] = useState({ uhid: '', memberNo: '' });

  // ── Quick Item Entry ─────────────────────────────────────────
  const [billItems, setBillItems] = useState<BillItemType[]>([]);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadData = async () => {
    setInitialLoading(true);
    try {
      const testsData = await getActiveTests();
      setTests(testsData);
    } catch (err) {
      // silently fail — error will show in existing errorMsg state
    } finally {
      setInitialLoading(false);
    }
  };

  // ── Computed Values ──────────────────────────────────────────

  const subtotal = billItems.reduce((sum, item) => sum + item.netTotal, 0);
  // Extra discount can never be negative nor exceed the subtotal.
  const globalDiscValue = clampNumber(parseFloat(discount) || 0, 0, Math.max(0, subtotal));
  const itemDiscounts = billItems.reduce((sum, item) => sum + item.discountAmount, 0);
  const totalDiscount = itemDiscounts + globalDiscValue;
  const computedTotal = subtotal - globalDiscValue;
  const netPayable = computedTotal;
  const tenderValue = parseFloat(tenderAmt) || 0;
  const computedReturnAmt = Math.max(0, tenderValue - netPayable);
  const shortfall = Math.max(0, netPayable - tenderValue);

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
  }, [selectedPatient, billItems, discount, tenderAmt, paymentType, billingDate]);

  // ── Auto-scroll dropdown to keep highlighted item visible ───

  useEffect(() => {
    if (highlightedIndex < 0 || !testDropdownRef.current) return;
    const items = testDropdownRef.current.children;
    const target = items[highlightedIndex] as HTMLElement | undefined;
    if (target) {
      target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [highlightedIndex]);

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
    const discPct = clampNumber(parseFloat(quickDiscount) || 0, 0, 100);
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
          // No negative prices, at least 1 unit, discount 0–100 %
          const p = field === 'price' ? Math.max(0, parseFloat(value) || 0) : item.price;
          const q = field === 'qty' ? Math.max(1, parseInt(value) || 1) : item.qty;
          const dp = field === 'discountPercent' ? clampNumber(parseFloat(value) || 0, 0, 100) : item.discountPercent;
          if (field === 'price') updated.price = p;
          if (field === 'qty') updated.qty = q;
          if (field === 'discountPercent') updated.discountPercent = dp;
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
    if (submittingRef.current) return; // a submit is already in flight
    if (!selectedPatient) {
      setErrorMsg('Please search and select a patient first');
      setPatientError(true);
      return;
    }
    if (billItems.length === 0) {
      setErrorMsg('Please add at least one test item');
      return;
    }
    if (billItems.some((i) => i.price < 0 || i.netTotal < 0) || computedTotal < 0) {
      setErrorMsg('Amounts cannot be negative — check prices and discounts');
      return;
    }
    if ((parseFloat(discount) || 0) > subtotal) {
      setErrorMsg('Extra discount cannot be larger than the subtotal');
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const patientId = selectedPatient.id;
      const payments = tenderValue > 0
        ? [{ amount: tenderValue, paymentMode: paymentType }]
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
        subTotal: subtotal,
        discount: totalDiscount,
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
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSelectedPatient(null);
    setPatientSearch('');
    setPatientResults([]);
    setBillItems([]);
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

  const inputSx = {
    '& .MuiOutlinedInput-root': {
      borderRadius: 1.5,
      fontSize: '0.8125rem',
      bgcolor: isDark ? '#0F172A' : '#FFFFFF',
    },
    '& .MuiInputLabel-root': { fontSize: '0.8125rem' },
    '& .MuiFormHelperText-root': { fontSize: '0.6875rem', ml: 0 },
    ...hideSpinners,
  };

  const readOnlySx = {
    '& .MuiOutlinedInput-root': {
      borderRadius: 1.5,
      fontSize: '0.8125rem',
      bgcolor: isDark ? '#0F172A' : '#F8FAFC',
      '& fieldset': { borderColor: 'transparent' },
    },
    ...hideSpinners,
  };

  // ── Filtered tests for dropdown ──────────────────────────────

  const showSearchDropdown = showTestResults && quickTestName.trim().length > 0 && filteredTests.length > 0;

  // ── Render ──────────────────────────────────────────────────

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {/* ═══════════════ PAGE HEADER ═══════════════════════════ */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Avatar variant="rounded" sx={{ width: 42, height: 42, bgcolor: 'transparent', color: '#3B82F6' }}>
            <ReceiptLongIcon sx={{ fontSize: 22 }} />
          </Avatar>
          <Box>
            <Typography sx={{ fontWeight: 800, fontSize: '1.125rem', lineHeight: 1.25, color: theme.palette.text.primary }}>
              Billing Order
            </Typography>
            <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontSize: '0.75rem' }}>
              Search a patient, add tests and collect payment
            </Typography>
          </Box>
        </Box>

        <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<RotateLeftIcon />}
            onClick={resetForm}
            sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.8125rem', borderRadius: 1.5, color: theme.palette.text.secondary, borderColor: theme.palette.divider }}
          >
            Clear
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<CancelIcon />}
            onClick={() => navigate('/billing/cancelled')}
            sx={{
              textTransform: 'none', fontWeight: 600, fontSize: '0.8125rem', borderRadius: 1.5,
              color: theme.palette.error.main, borderColor: `${theme.palette.error.main}55`,
              bgcolor: isDark ? 'rgba(239,68,68,0.08)' : '#FEF2F2',
              '&:hover': { bgcolor: theme.palette.error.main, borderColor: theme.palette.error.main, color: '#FFFFFF' },
            }}
          >
            Cancelled Items
          </Button>
        </Box>
      </Box>

      {/* ═══════════════ SUMMARY STATS ═════════════════════════ */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' }, gap: 1.5 }}>
        <StatTile label="Items" value={String(billItems.length)} accent={theme.palette.primary.main} />
        <StatTile label="Subtotal" value={formatNPR(subtotal)} accent={theme.palette.text.secondary} />
        <StatTile label="Discount" value={totalDiscount > 0 ? `- ${formatNPR(totalDiscount)}` : formatNPR(0)} accent="#F59E0B" />
        <StatTile label="Net Payable" value={formatNPR(netPayable)} accent="#3B82F6" highlight />
      </Box>

      {/* ═══════════════ MAIN TWO-COLUMN LAYOUT ════════════════ */}
      <Box sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 360px' },
        gap: 1.5,
        alignItems: 'start',
      }}>
        {/* ─── LEFT COLUMN ───────────────────────────────────── */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0 }}>
          {/* ── Patient Card ─────────────────────────────────── */}
          <Card variant="outlined" sx={{ borderRadius: 2, overflow: 'visible' }}>
            <SectionHeader
              icon={<UserIcon sx={{ fontSize: 14 }} />}
              title="Patient"
              action={selectedPatient ? (
                <Chip size="small" label="Selected" color="primary" sx={{ height: 22, fontSize: '0.6875rem', fontWeight: 700 }} />
              ) : undefined}
            />
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 }, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {/* Search field */}
              <Box sx={{ position: 'relative' }}>
                <TextField
                  fullWidth
                  size="small"
                  label="Search patient"
                  placeholder="Name, ID or mobile number..."
                  value={patientSearch}
                  onChange={(e) => handlePatientSearch(e.target.value)}
                  onFocus={() => { setPatientError(false); if (patientSearch.trim()) { if (patientResults.length > 0) setShowPatientSearch(true); else handlePatientSearch(patientSearch); } }}
                  onBlur={() => setTimeout(() => setShowPatientSearch(false), 180)}
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <SearchIcon sx={{ fontSize: 18, color: theme.palette.text.disabled }} />
                        </InputAdornment>
                      ),
                      endAdornment: selectedPatient ? (
                        <InputAdornment position="end">
                          <IconButton size="small" onClick={clearPatientSelection} sx={{ width: 22, height: 22 }}>
                            <CloseIcon sx={{ fontSize: 15 }} />
                          </IconButton>
                        </InputAdornment>
                      ) : patientSearchLoading ? (
                        <InputAdornment position="end">
                          <CircularProgress size={15} />
                        </InputAdornment>
                      ) : null,
                    },
                  }}
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 1.5, fontSize: '0.8125rem',
                      ...(patientError ? { borderColor: '#EF4444', '& fieldset': { borderColor: '#EF4444', borderWidth: 2 } } : {}),
                    },
                    '& .MuiInputLabel-root': { fontSize: '0.8125rem', ...(patientError ? { color: '#EF4444' } : {}) },
                    ...(patientError ? { '& .MuiFormLabel-root': { color: '#EF4444' } } : {}),
                    ...(patientError ? { animation: `${shakeAnimation} 0.5s ease-in-out` } : {}),
                  }}
                />

                {/* Patient search results dropdown */}
                {showPatientSearch && patientResults.length > 0 && (
                  <Paper sx={{
                    position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 40,
                    mt: 0.5, maxHeight: 260, overflow: 'auto', borderRadius: 2,
                    border: '1px solid', borderColor: theme.palette.divider,
                    boxShadow: '0 12px 32px rgba(15,23,42,0.14)',
                  }}>
                    {patientResults.slice(0, 10).map((p) => (
                      <Box
                        key={p.id}
                        onMouseDown={() => selectPatient(p)}
                        sx={{
                          px: 1.5, py: 1, cursor: 'pointer',
                          display: 'flex', alignItems: 'center', gap: 1.5,
                          '&:hover': { bgcolor: isDark ? 'rgba(30,58,95,0.35)' : '#EFF6FF' },
                          borderBottom: '1px solid', borderColor: theme.palette.divider,
                          transition: 'background-color 0.1s ease',
                        }}
                      >
                        <Avatar sx={{ width: 32, height: 32, fontSize: '0.75rem', fontWeight: 700 }}>
                          {getPatientName(p).charAt(0)}
                        </Avatar>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography sx={{ fontWeight: 600, fontSize: '0.8125rem', color: theme.palette.text.primary }}>
                            {getPatientName(p)}
                          </Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontSize: '0.6875rem' }}>
                            {p.patientId} &middot; {p.age}{p.ageUnit} &middot; {p.mobile}
                          </Typography>
                        </Box>
                      </Box>
                    ))}
                  </Paper>
                )}
                {showPatientSearch && patientSearch.trim() && !patientSearchLoading && patientResults.length === 0 && (
                  <Paper sx={{
                    position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 40,
                    mt: 0.5, borderRadius: 2,
                    border: '1px solid', borderColor: theme.palette.divider,
                    boxShadow: '0 12px 32px rgba(15,23,42,0.14)', px: 1.5, py: 1.25,
                  }}>
                    <Typography variant="body2" sx={{ color: theme.palette.text.disabled, fontSize: '0.75rem' }}>
                      No patients found
                    </Typography>
                  </Paper>
                )}
              </Box>

              {/* Selected patient profile strip */}
              {selectedPatient ? (
                <Box sx={{
                  display: 'flex', alignItems: 'center', gap: 1.5,
                  p: 1.5, borderRadius: 2,
                  bgcolor: isDark ? 'rgba(59,130,246,0.08)' : '#EFF6FF',
                  border: '1px solid', borderColor: isDark ? 'rgba(147,197,253,0.25)' : '#93C5FD',
                }}>
                  <Avatar sx={{ width: 44, height: 44, fontSize: '1rem', fontWeight: 700, bgcolor: '#3B82F6' }}>
                    {getPatientName(selectedPatient).charAt(0)}
                  </Avatar>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography sx={{ fontWeight: 700, fontSize: '0.9375rem', color: theme.palette.text.primary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {getPatientName(selectedPatient)}
                    </Typography>
                    <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontSize: '0.75rem' }}>
                      {selectedPatient.patientId} &middot; {selectedPatient.age} {selectedPatient.ageUnit}
                      {selectedPatient.sex ? ` &middot; ${selectedPatient.sex}` : ''} &middot; {selectedPatient.mobile}
                    </Typography>
                  </Box>
                  <Button size="small" variant="outlined" onClick={clearPatientSelection}
                    sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', borderRadius: 1.5, color: theme.palette.text.secondary, borderColor: theme.palette.divider, flexShrink: 0 }}>
                    Change
                  </Button>
                </Box>
              ) : (
                <Alert severity="info" icon={false}
                  sx={{ py: 0.75, px: 1.5, borderRadius: 1.5, bgcolor: isDark ? 'rgba(59,130,246,0.12)' : '#EFF6FF', color: isDark ? '#93C5FD' : '#2563EB' }}>
                  <Typography variant="body2" sx={{ fontSize: '0.75rem', color: theme.palette.text.secondary }}>
                    Search by patient name, ID or mobile number to begin.
                  </Typography>
                </Alert>
              )}
            </CardContent>
          </Card>

          {/* ── Order Items Card ─────────────────────────────── */}
          {/* overflow visible so the test-search dropdown can escape the card */}
          <Card variant="outlined" sx={{ borderRadius: 2, display: 'flex', flexDirection: 'column', overflow: 'visible' }}>
            <SectionHeader
              icon={<ReceiptLongIcon sx={{ fontSize: 15 }} />}
              title="Order Items"
              action={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                  {billItems.length > 0 && (
                    <Chip size="small" label={`${billItems.length} item${billItems.length > 1 ? 's' : ''}`} sx={{ height: 22, fontSize: '0.6875rem', fontWeight: 700, bgcolor: '#EFF6FF', color: '#2563EB' }} />
                  )}
                </Box>
              }
            />
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 }, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {/* Quick add row */}
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 1fr) 120px 84px 96px auto' }, gap: 1, alignItems: 'center' }}>
                <Box sx={{ position: 'relative', gridColumn: { xs: '1 / -1', sm: 'auto' } }}>
                  <TextField
                    size="small"
                    fullWidth
                    label="Test name or code"
                    placeholder="Type to search tests..."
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
                      } else if (e.key === 'Enter') {
                        e.preventDefault();
                        if (filteredTests.length > 0) {
                          handleQuickSelectTest(filteredTests[0]);
                        }
                      }
                    }}
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.8125rem' }, '& .MuiInputLabel-root': { fontSize: '0.8125rem' } }}
                  />
                  {/* Search results dropdown */}
                  {showSearchDropdown && (
                    <Paper ref={testDropdownRef} sx={{
                      position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 30,
                      mt: 0.5, maxHeight: 240, overflow: 'auto', borderRadius: 2,
                      border: '1px solid', borderColor: theme.palette.divider,
                      boxShadow: '0 12px 32px rgba(15,23,42,0.14)',
                    }}>
                      {filteredTests.slice(0, 10).map((test, idx) => (
                        <Box
                          key={test.id}
                          onMouseDown={() => handleQuickSelectTest(test)}
                          onMouseEnter={() => setHighlightedIndex(idx)}
                          sx={{
                            px: 1.5, py: 1, cursor: 'pointer',
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1,
                            bgcolor: highlightedIndex === idx ? (isDark ? 'rgba(30,58,95,0.35)' : '#EFF6FF') : 'transparent',
                            '&:hover': { bgcolor: isDark ? 'rgba(30,58,95,0.35)' : '#EFF6FF' },
                            borderBottom: '1px solid', borderColor: theme.palette.divider,
                          }}
                        >
                          <Box sx={{ minWidth: 0 }}>
                            <Typography sx={{ fontWeight: 600, fontSize: '0.8125rem', color: theme.palette.text.primary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {test.name}
                            </Typography>
                            <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontSize: '0.6875rem' }}>{test.code}</Typography>
                          </Box>
                          <Typography sx={{ fontWeight: 700, fontSize: '0.8125rem', color: '#3B82F6', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
                            {formatNPR(test.price)}
                          </Typography>
                        </Box>
                      ))}
                    </Paper>
                  )}
                </Box>
                <TextField
                  size="small"
                  label="Price"
                  placeholder="0"
                  value={quickUnitPrice}
                  disabled={!selectedPatient}
                  onChange={(e) => setQuickUnitPrice(e.target.value)}
                  sx={inputSx}
                />
                <TextField
                  size="small"
                  label="Qty"
                  value={quickQty}
                  type="number"
                  disabled={!selectedPatient}
                  onChange={(e) => setQuickQty(e.target.value)}
                  onKeyDown={preventNumberScroll}
                  sx={inputSx}
                />
                <TextField
                  size="small"
                  label="Disc %"
                  placeholder="0"
                  value={quickDiscount}
                  disabled={!selectedPatient}
                  onChange={(e) => setQuickDiscount(e.target.value)}
                  sx={inputSx}
                />
                <Tooltip title={!selectedPatient ? 'Select a patient first' : ''}>
                  <Box component="span">
                    <Button
                      variant="contained"
                      color="primary"
                      startIcon={<PlusCircleIcon />}
                      disabled={!selectedPatient || !quickTestName.trim() || filteredTests.length === 0}
                      onClick={() => handleQuickSelectTest(filteredTests[0])}
                      sx={{ height: 40, borderRadius: 1.5, textTransform: 'none', fontWeight: 700, fontSize: '0.8125rem', whiteSpace: 'nowrap' }}
                    >
                      Add
                    </Button>
                  </Box>
                </Tooltip>
              </Box>

              <Divider />

              {/* ── Order Table / Empty state ────────────────── */}
              {billItems.length === 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 6 }}>
                  <Avatar variant="rounded" sx={{ width: 64, height: 64, bgcolor: 'transparent', color: '#3B82F6' }}>
                    <BoxOpenIcon sx={{ fontSize: 28 }} />
                  </Avatar>
                  <Typography sx={{ mt: 2, fontWeight: 700, fontSize: '0.9375rem', color: theme.palette.text.primary }}>
                    No items added yet
                  </Typography>
                  <Typography variant="body2" sx={{ color: theme.palette.text.secondary, fontSize: '0.75rem', mt: 0.5, textAlign: 'center' }}>
                    Search and select a test above to start building this bill.
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ overflow: 'auto', minHeight: 0, mx: -2, px: 2 }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        {['SN', 'Test Code', 'Test Name', 'Unit Price', 'Qty', 'Disc %', 'Disc Amt', 'Net Total', ''].map((h) => (
                          <TableCell key={h} sx={{ py: 1, fontSize: '0.6875rem', whiteSpace: 'nowrap' }}>
                            {h}
                          </TableCell>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {billItems.map((item, idx) => (
                        <TableRow key={item.testId} hover>
                          <TableCell sx={{ py: 0.75, fontSize: '0.75rem', color: theme.palette.text.disabled }}>{idx + 1}</TableCell>
                          <TableCell sx={{ py: 0.75 }}>
                            <Typography sx={{ fontFamily: 'monospace', fontSize: '0.75rem', fontWeight: 600, color: theme.palette.text.secondary }}>
                              {item.code}
                            </Typography>
                          </TableCell>
                          <TableCell sx={{ py: 0.75 }}>
                            <Typography sx={{ fontSize: '0.8125rem', fontWeight: 600, color: theme.palette.text.primary }}>{item.name}</Typography>
                          </TableCell>
                          <TableCell sx={{ py: 0.75 }}>
                            <TextField
                              size="small"
                              type="number"
                              value={item.price}
                              onChange={(e) => updateItemField(item.testId, 'price', e.target.value)}
                              onKeyDown={preventNumberScroll}
                              sx={{ width: 72, '& .MuiOutlinedInput-root': { borderRadius: 1, fontSize: '0.75rem' }, ...hideSpinners }}
                            />
                          </TableCell>
                          <TableCell sx={{ py: 0.75 }}>
                            <TextField
                              size="small"
                              type="number"
                              value={item.qty}
                              onChange={(e) => updateItemField(item.testId, 'qty', e.target.value)}
                              onKeyDown={preventNumberScroll}
                              sx={{ width: 56, '& .MuiOutlinedInput-root': { borderRadius: 1, fontSize: '0.75rem' }, ...hideSpinners }}
                            />
                          </TableCell>
                          <TableCell sx={{ py: 0.75 }}>
                            <TextField
                              size="small"
                              type="number"
                              value={item.discountPercent}
                              onChange={(e) => updateItemField(item.testId, 'discountPercent', e.target.value)}
                              onKeyDown={preventNumberScroll}
                              sx={{ width: 64, '& .MuiOutlinedInput-root': { borderRadius: 1, fontSize: '0.75rem' }, ...hideSpinners }}
                            />
                          </TableCell>
                          <TableCell sx={{ py: 0.75 }}>
                            <Typography sx={{ fontWeight: 600, fontSize: '0.75rem', color: '#DC2626', fontVariantNumeric: 'tabular-nums' }}>
                              {formatNPR(item.discountAmount)}
                            </Typography>
                          </TableCell>
                          <TableCell sx={{ py: 0.75 }}>
                            <Typography sx={{ fontWeight: 700, fontSize: '0.8125rem', color: '#3B82F6', fontVariantNumeric: 'tabular-nums' }}>
                              {formatNPR(item.netTotal)}
                            </Typography>
                          </TableCell>
                          <TableCell sx={{ py: 0.75 }}>
                            <Tooltip title="Remove item">
                              <IconButton size="small" onClick={() => removeOrderItem(item.testId)} sx={{ color: '#EF4444', width: 28, height: 28 }}>
                                <TrashIcon sx={{ fontSize: 15 }} />
                              </IconButton>
                            </Tooltip>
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

        {/* ─── RIGHT COLUMN: PAYMENT SUMMARY ─────────────────── */}
        <Card variant="outlined" sx={{
          borderRadius: 2,
          overflow: 'visible',
          position: { lg: 'sticky' },
          top: { lg: 8 },
          alignSelf: 'start',
        }}>
          <SectionHeader
            icon={<ReceiptLongIcon sx={{ fontSize: 15 }} />}
            title="Payment Summary"
          />
          <CardContent sx={{ p: 2, '&:last-child': { pb: 2 }, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {/* Subtotal */}
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Typography variant="body2" sx={{ fontSize: '0.8125rem', color: theme.palette.text.secondary }}>Subtotal</Typography>
              <Typography sx={{ fontWeight: 700, fontSize: '0.875rem', color: theme.palette.text.primary, fontVariantNumeric: 'tabular-nums' }}>
                {formatNPR(subtotal)}
              </Typography>
            </Box>

            {/* Extra discount */}
            <Box>
              <Typography variant="caption" sx={{ fontWeight: 600, color: theme.palette.text.secondary, fontSize: '0.6875rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Extra Discount
              </Typography>
              <TextField
                fullWidth
                size="small"
                type="number"
                value={discount}
                onChange={(e) => setDiscount(e.target.value.startsWith('-') ? '0' : e.target.value)}
                error={(parseFloat(discount) || 0) > subtotal}
                helperText={(parseFloat(discount) || 0) > subtotal ? 'More than the subtotal' : undefined}
                onKeyDown={preventNumberScroll}
                disabled={!selectedPatient}
                placeholder="0"
                slotProps={{
                  input: {
                    startAdornment: <InputAdornment position="start">Rs</InputAdornment>,
                  },
                }}
                sx={{ mt: 0.5, ...inputSx }}
              />
            </Box>

            {/* Billing date (BS) */}
            <Box>
              <Typography variant="caption" sx={{ fontWeight: 600, color: theme.palette.text.secondary, fontSize: '0.6875rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Billing Date (BS)
              </Typography>
              <Box sx={{ mt: 0.5 }}>
                <NepaliDatePicker
                  fullWidth
                  value={billingDate}
                  onChange={(bsDate) => setBillingDate(bsDate)}
                  label=""
                  placeholder="Select billing date"
                  size="small"
                  disabled={!selectedPatient}
                />
              </Box>
            </Box>

            <Divider />

            {/* Total */}
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Typography variant="body2" sx={{ fontSize: '0.8125rem', color: theme.palette.text.secondary }}>Total Amount</Typography>
              <Typography sx={{ fontWeight: 700, fontSize: '0.875rem', color: theme.palette.text.primary, fontVariantNumeric: 'tabular-nums' }}>
                {formatNPR(computedTotal)}
              </Typography>
            </Box>

            {/* Net payable highlight */}
            <Box sx={{
              p: 1.5, borderRadius: 2,
              bgcolor: isDark ? 'rgba(59,130,246,0.12)' : '#EFF6FF',
              border: '1px solid', borderColor: isDark ? 'rgba(147,197,253,0.25)' : '#93C5FD',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            }}>
              <Box>
                <Typography variant="caption" sx={{ color: '#3B82F6', fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Net Payable
                </Typography>
                <Typography variant="caption" sx={{ display: 'block', color: theme.palette.text.secondary, fontSize: '0.625rem' }}>
                  Total minus discount
                </Typography>
              </Box>
              <Typography sx={{ fontWeight: 800, fontSize: '1.25rem', color: '#3B82F6', fontVariantNumeric: 'tabular-nums' }}>
                {formatNPR(netPayable)}
              </Typography>
            </Box>

            {/* Tender + return */}
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
              <Box>
                <Typography variant="caption" sx={{ fontWeight: 600, color: theme.palette.text.secondary, fontSize: '0.6875rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Tender
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  value={tenderAmt}
                  onChange={(e) => setTenderAmt(e.target.value)}
                  onKeyDown={preventNumberScroll}
                  disabled={!selectedPatient}
                  placeholder="0"
                  slotProps={{
                    input: {
                      startAdornment: <InputAdornment position="start">Rs</InputAdornment>,
                    },
                  }}
                  sx={{ mt: 0.5, ...inputSx }}
                />
              </Box>
              <Box>
                <Typography variant="caption" sx={{ fontWeight: 600, color: theme.palette.text.secondary, fontSize: '0.6875rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Return
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  value={tenderAmt
                    ? (shortfall > 0 ? `Due: ${formatNPR(shortfall)}` : formatNPR(computedReturnAmt))
                    : '—'}
                  slotProps={{
                    input: {
                      readOnly: true,
                      sx: {
                        fontWeight: 700,
                        color: shortfall > 0 ? '#F59E0B' : (tenderAmt ? '#3B82F6' : theme.palette.text.secondary),
                      },
                    },
                    htmlInput: { style: { fontWeight: 700 } },
                  }}
                  helperText={shortfall > 0 ? 'Short of total — bill will be marked PARTIAL' : undefined}
                  FormHelperTextProps={{ sx: { fontSize: '0.625rem', color: '#F59E0B', ml: 0, mt: 0.5 } }}
                  sx={{
                    mt: 0.5,
                    ...readOnlySx,
                    ...(shortfall > 0 ? { '& .MuiOutlinedInput-root fieldset': { borderColor: '#F59E0B66' } } : {}),
                  }}
                />
              </Box>
            </Box>

            {/* Payment type */}
            <Box>
              <Typography variant="caption" sx={{ fontWeight: 600, color: theme.palette.text.secondary, fontSize: '0.6875rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Payment Type
              </Typography>
              <ToggleButtonGroup
                fullWidth
                size="small"
                exclusive
                value={paymentType}
                onChange={(_, v) => { if (v) setPaymentType(v); }}
                sx={{
                  mt: 0.5,
                  '& .MuiToggleButtonGroup-grouped': {
                    borderRadius: '8px !important',
                    border: '1px solid',
                    borderColor: theme.palette.divider,
                    mx: 0.25,
                    textTransform: 'none',
                    fontWeight: 600,
                    fontSize: '0.75rem',
                    py: 0.75,
                    color: theme.palette.text.secondary,
                    '&.Mui-selected': {
                      bgcolor: '#3B82F6',
                      color: '#FFFFFF',
                      '&:hover': { bgcolor: '#2563EB' },
                    },
                  },
                }}
              >
                <ToggleButton value="CASH">CASH</ToggleButton>
                <ToggleButton value="CARD">CARD</ToggleButton>
                <ToggleButton value="QR">QR</ToggleButton>
                <ToggleButton value="ONLINE">ONLINE</ToggleButton>
              </ToggleButtonGroup>
            </Box>

            {/* Remarks */}
            <Box>
              <Typography variant="caption" sx={{ fontWeight: 600, color: theme.palette.text.secondary, fontSize: '0.6875rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Remarks
              </Typography>
              <TextField
                fullWidth
                size="small"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                disabled={!selectedPatient}
                placeholder="Optional notes..."
                sx={{ mt: 0.5, ...inputSx }}
              />
            </Box>

            {/* Submit */}
            <Tooltip title={!selectedPatient ? 'Select a patient first' : billItems.length === 0 ? 'Add at least one test item' : ''}>
              <Box component="span">
                <Button
                  fullWidth
                  size="large"
                  variant="contained"
                  color="primary"
                  disabled={submitting || billItems.length === 0 || !selectedPatient}
                  onClick={handleSubmit}
                  startIcon={submitting ? <CircularProgress size={16} sx={{ color: 'white' }} /> : <KeyboardIcon />}
                  sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 700, fontSize: '0.875rem', py: 1.1 }}
                >
                  {submitting ? 'Submitting...' : 'Submit Bill'}
                </Button>
              </Box>
            </Tooltip>
            <Typography variant="caption" sx={{ textAlign: 'center', color: theme.palette.text.disabled, fontSize: '0.6875rem' }}>
              Shortcut: Ctrl + S
            </Typography>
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
