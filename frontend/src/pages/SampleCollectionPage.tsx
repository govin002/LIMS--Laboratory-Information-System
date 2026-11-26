import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";

import CircularProgress from "@mui/material/CircularProgress";
import Snackbar from "@mui/material/Snackbar";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import FormControl from "@mui/material/FormControl";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import TextField from "@mui/material/TextField";
import Avatar from "@mui/material/Avatar";
import InputAdornment from "@mui/material/InputAdornment";
import Tooltip from "@mui/material/Tooltip";
import IconButton from "@mui/material/IconButton";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Divider from "@mui/material/Divider";
import ScienceIcon from "@mui/icons-material/Science";
import UndoIcon from "@mui/icons-material/Undo";
import CloseIcon from "@mui/icons-material/Close";
import RefreshIcon from "@mui/icons-material/Refresh";
import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import PrintIcon from "@mui/icons-material/Print";
import { useTheme } from "@mui/material/styles";
import { getBills, collectSample, undoCollection } from "../lib/api";
import { clientApi } from "../lib/api-settings";
import { useAuthStore } from "../stores/auth-store";
import { formatShortDate, getPatientName } from "../lib/utils";
import { getStickerSettings } from "../lib/reportDataMapper";
import type { Bill } from "../types";
import BarcodeRenderer from "../components/BarcodeRenderer";

// ─── Status Config ────────────────────────────────────────────

const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; bg: string; dot: string }
> = {
  pending: {
    label: "Pending",
    color: "#92400E",
    bg: "#FFFBEB",
    dot: "#F59E0B",
  },
  collecting: {
    label: "Collected",
    color: "#1E40AF",
    bg: "#EFF6FF",
    dot: "#3B82F6",
  },
  collected: {
    label: "Collected",
    color: "#1E40AF",
    bg: "#EFF6FF",
    dot: "#3B82F6",
  },
  result_entered: {
    label: "Entered",
    color: "#166534",
    bg: "#F0FDF4",
    dot: "#22C55E",
  },
  completed: {
    label: "Entered",
    color: "#166534",
    bg: "#F0FDF4",
    dot: "#22C55E",
  },
  verified: {
    label: "Verified",
    color: "#0F766E",
    bg: "#F0FDFA",
    dot: "#14B8A6",
  },
  authorized: {
    label: "Authorized",
    color: "#6D28D9",
    bg: "#F5F3FF",
    dot: "#8B5CF6",
  },
  dispatched: {
    label: "Dispatched",
    color: "#2563EB",
    bg: "#EFF6FF",
    dot: "#3B82F6",
  },
  cancelled: {
    label: "Cancelled",
    color: "#991B1B",
    bg: "#FEF2F2",
    dot: "#DC2626",
  },
};

// ─── Status Badge ─────────────────────────────────────────────

function StatusBadge({
  status,
  size = "small",
}: {
  status: string;
  size?: "small" | "medium";
}) {
  const cfg = STATUS_CONFIG[status] || {
    label: status,
    color: "#475569",
    bg: "#F1F5F9",
    dot: "#94A3B8",
  };
  return (
    <Box
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 0.5,
        px: size === "small" ? 0.75 : 1,
        py: size === "small" ? 0.15 : 0.3,
        borderRadius: 0.75,
        bgcolor: cfg.bg,
        color: cfg.color,
        fontSize: size === "small" ? "0.625rem" : "0.6875rem",
        fontWeight: 600,
        whiteSpace: "nowrap" as const,
      }}
    >
      <Box
        sx={{
          width: 5,
          height: 5,
          borderRadius: "50%",
          bgcolor: cfg.dot,
          flexShrink: 0,
        }}
      />
      {cfg.label}
    </Box>
  );
}

// ─── Summary Stats ─────────────────────────────────────────────

function SummaryStats({
  pending,
  collected,
}: {
  pending: number;
  collected: number;
}) {
  const items = [
    {
      key: "pending",
      label: "Pending Collection",
      count: pending,
      cfg: STATUS_CONFIG.pending,
    },
    {
      key: "collected",
      label: "Collected",
      count: collected,
      cfg: STATUS_CONFIG.collected,
    },
  ];
  return (
    <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
      {items.map(({ key, label, count, cfg }) => (
        <Box
          key={key}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.75,
            px: 1.5,
            py: 0.75,
            borderRadius: 1.5,
            bgcolor: cfg.bg,
            border: "1px solid",
            borderColor: cfg.dot + "30",
          }}
        >
          <Box
            sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: cfg.dot }}
          />
          <Typography
            sx={{ fontSize: "0.75rem", fontWeight: 600, color: cfg.color }}
          >
            {label}
          </Typography>
          <Typography
            sx={{
              fontSize: "0.8125rem",
              fontWeight: 800,
              color: cfg.color,
              ml: 0.25,
            }}
          >
            {count}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

// ─── Main Component ────────────────────────────────────────────

// ─── Bill Collection Dialog ───────────────────────────────

function CollectionDialog({
  open,
  bill,
  onClose,
  onCollect,
  onUndo,
  actionLoading,
  onRefresh,
}: {
  open: boolean;
  bill: Bill | null;
  onClose: () => void;
  onCollect: (itemId: string) => Promise<void>;
  onUndo: (itemId: string) => Promise<void>;
  actionLoading: string | null;
  onRefresh: () => void;
}) {
  const theme = useTheme();
  const sticker = useMemo(() => getStickerSettings(), []);
  const [stickerItem, setStickerItem] = useState<{
    id: string;
    testName: string;
  } | null>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const printRequested = useRef(false);
  useEffect(() => {
    if (!open) {
      setStickerItem(null);
      printRequested.current = false;
    }
  }, [open]);
  useEffect(() => {
    if (printRequested.current) {
      printRequested.current = false;
      const t = setTimeout(() => {
        // @page margin comes from Settings → Print Settings → sticker
        // "Page Margin": 0 (default) prints edge-to-edge for die-cut labels
        // and removes the space the browser would otherwise fill with its own
        // date/title header-footer; raise it for stock whose driver needs an
        // unprintable-area buffer. Cleaned up when the print dialog closes.
        const marginMm = Math.max(0, sticker.pageMarginMm ?? 0);
        const existing = document.getElementById('sticker-print-page');
        if (existing) existing.remove();
        const style = document.createElement('style');
        style.id = 'sticker-print-page';
        style.textContent = `@page { size: auto; margin: ${marginMm}mm; }`;
        document.head.appendChild(style);
        window.print();
        window.addEventListener('afterprint', () => style.remove(), { once: true });
      }, 200);
      return () => clearTimeout(t);
    }
  });
  const handlePrintSticker = () => {
    printRequested.current = true;
    // Force a re-render so the hidden print area becomes visible before printing
    setStickerItem((prev) => prev ? { ...prev } : null);
  };
  if (!bill) return null;

  const items = bill.items || [];
  const pendingCount = items.filter((i) => i.status === "pending").length;
  const collectedCount = items.filter((i) => i.status === "collected").length;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      slotProps={{ paper: { sx: { borderRadius: 2.5, maxHeight: "85vh" } } }}
    >
      {stickerItem ? (
        <>
          <DialogTitle sx={{ fontWeight: 700, p: 2, pb: 1.5 }}>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                <LocalOfferIcon
                  sx={{ fontSize: 20, color: theme.palette.primary.main }}
                />
                <Box>
                  <Typography sx={{ fontSize: "0.9375rem", fontWeight: 700 }}>
                    Barcode Sticker
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{ color: theme.palette.text.secondary }}
                  >
                    {bill.labNo || "—"} · {getPatientName(bill.patient)}
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                <Button
                  size="small"
                  onClick={() => setStickerItem(null)}
                  sx={{
                    textTransform: "none",
                    fontWeight: 600,
                    fontSize: "0.6875rem",
                  }}
                >
                  ← Back
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<PrintIcon sx={{ fontSize: 14 }} />}
                  onClick={handlePrintSticker}
                  sx={{
                    textTransform: "none",
                    fontWeight: 600,
                    fontSize: "0.6875rem",
                    borderRadius: 1,
                  }}
                >
                  Print
                </Button>
                <IconButton
                  size="small"
                  onClick={onClose}
                  sx={{ color: theme.palette.text.secondary }}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Box>
            </Box>
          </DialogTitle>
          <DialogContent
            sx={{
              p: 2.5,
              display: "flex",
              justifyContent: "center",
              bgcolor: "#F8FAFC",
            }}
          >
            <Box
              sx={{
                width: Math.round(sticker.widthMm * 3.78),
                bgcolor: "#FFFFFF",
                border: "1.5px dashed #94A3B8",
                borderRadius: 1,
                p: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 0.25,
              }}
            >
              <Typography
                sx={{
                  fontWeight: 800,
                  fontSize: "0.625rem",
                  letterSpacing: 0.4,
                  color: "#0F172A",
                  textTransform: "uppercase",
                  textAlign: "center",
                }}
              >
                {getPatientName(bill.patient)}
              </Typography>
              <Typography
                sx={{ fontSize: "0.5625rem", color: "#475569", fontWeight: 600 }}
              >
                Lab: {bill.labNo || ""} · {(bill.patient as any).age || ""}
                {(bill.patient as any).ageUnit || ""}/
                {(bill.patient as any).sex || ""}
              </Typography>
              <Typography sx={{ fontSize: "0.5625rem", color: "#475569" }}>
                {stickerItem.testName} · {formatShortDate(bill.billedAt)}
              </Typography>
              <BarcodeRenderer
                value={bill.labNo || "N/A"}
                format={sticker.barcodeFormat ?? 'CODE128'}
                widthPx={sticker.barcodeWidthPx ?? 160}
                heightPx={sticker.barcodeHeightPx ?? 30}
              />
            </Box>
          </DialogContent>

          {/* Hidden print area — only visible during printing via @media print */}
          <Box
            ref={printRef}
            className="sticker-print-area"
            sx={{
              display: 'none',
              '@media print': {
                display: 'flex !important',
                position: 'fixed',
                // With page margin 0 (die-cut labels) nudge the label 5mm from
                // the corner so most drivers' unprintable strip can't clip it.
                // With a configured page margin, @page already insets the
                // printable area — sit at its origin (no double offset).
                top: (sticker.pageMarginMm ?? 0) > 0 ? '0' : '5mm',
                left: (sticker.pageMarginMm ?? 0) > 0 ? '0' : '5mm',
                width: `${sticker.widthMm}mm`,
                height: `${sticker.heightMm}mm`,
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: '#FFFFFF',
                border: '1px solid #000',
                p: `${sticker.paddingMm}mm`,
                gap: `${sticker.gapMm}mm`,
                pageBreakInside: 'avoid',
                printColorAdjust: 'exact',
                WebkitPrintColorAdjust: 'exact',
                colorAdjust: 'exact',
                '& *': { printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' },
              },
            }}
          >
            <Typography
              sx={{
                fontWeight: 800,
                fontSize: `${sticker.patientNamePt}pt`,
                letterSpacing: 0.3,
                color: '#000',
                textTransform: 'uppercase',
                textAlign: 'center',
                lineHeight: 1.1,
              }}
            >
              {getPatientName(bill.patient)}
            </Typography>
            <Typography
              sx={{ fontSize: `${sticker.labLinePt}pt`, color: '#333', fontWeight: 600, lineHeight: 1.1 }}
            >
              Lab: {bill.labNo || ''} · {(bill.patient as any).age || ''}
              {(bill.patient as any).ageUnit || ''}/
              {(bill.patient as any).sex || ''}
            </Typography>
            <Typography sx={{ fontSize: `${sticker.detailLinePt}pt`, color: '#555', lineHeight: 1.1 }}>
              {stickerItem.testName} · {formatShortDate(bill.billedAt)}
            </Typography>
            <BarcodeRenderer
              value={bill.labNo || "N/A"}
              format={sticker.barcodeFormat ?? 'CODE128'}
              widthPx={sticker.barcodeWidthPx ?? 160}
              heightPx={sticker.barcodeHeightPx ?? 30}
              sx={{ maxWidth: '100%', height: 'auto' }}
            />
          </Box>
        </>
      ) : (
        <>
          <DialogTitle sx={{ fontWeight: 700, p: 2, pb: 1.5 }}>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                <ScienceIcon
                  sx={{ fontSize: 22, color: theme.palette.primary.main }}
                />
                <Box>
                  <Typography sx={{ fontSize: "0.9375rem", fontWeight: 700 }}>
                    Sample Collection — {getPatientName(bill.patient)}
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{ color: theme.palette.text.secondary }}
                  >
                    {bill.billNo} · Lab: {bill.labNo || "—"} · {pendingCount}{" "}
                    pending, {collectedCount} collected
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: "flex", gap: 1 }}>
                <Chip
                  label={
                    pendingCount === 0
                      ? "All Collected"
                      : `${collectedCount}/${items.length} Collected`
                  }
                  size="small"
                  color={pendingCount === 0 ? "success" : "primary"}
                  sx={{
                    fontWeight: 600,
                    fontSize: "0.6875rem",
                    borderRadius: 1,
                  }}
                />
                <IconButton
                  size="small"
                  onClick={onClose}
                  sx={{ color: theme.palette.text.secondary }}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Box>
            </Box>
          </DialogTitle>
          <Divider />
          <DialogContent sx={{ p: 0 }}>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell
                      sx={{
                        fontWeight: 700,
                        fontSize: "0.625rem",
                        textTransform: "uppercase",
                        color: theme.palette.text.secondary,
                        bgcolor: "#F8FAFC",
                        py: 1,
                        px: 2,
                      }}
                    >
                      #
                    </TableCell>
                    <TableCell
                      sx={{
                        fontWeight: 700,
                        fontSize: "0.625rem",
                        textTransform: "uppercase",
                        color: theme.palette.text.secondary,
                        bgcolor: "#F8FAFC",
                        py: 1,
                        px: 2,
                      }}
                    >
                      Test
                    </TableCell>
                    <TableCell
                      sx={{
                        fontWeight: 700,
                        fontSize: "0.625rem",
                        textTransform: "uppercase",
                        color: theme.palette.text.secondary,
                        bgcolor: "#F8FAFC",
                        py: 1,
                        px: 2,
                      }}
                    >
                      Dept
                    </TableCell>
                    <TableCell
                      sx={{
                        fontWeight: 700,
                        fontSize: "0.625rem",
                        textTransform: "uppercase",
                        color: theme.palette.text.secondary,
                        bgcolor: "#F8FAFC",
                        py: 1,
                        px: 2,
                      }}
                    >
                      Status
                    </TableCell>
                    <TableCell
                      sx={{
                        fontWeight: 700,
                        fontSize: "0.625rem",
                        textTransform: "uppercase",
                        color: theme.palette.text.secondary,
                        bgcolor: "#F8FAFC",
                        py: 1,
                        px: 2,
                      }}
                      align="right"
                    >
                      Action
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {items.map((item: any, idx: number) => (
                    <TableRow
                      key={item.id}
                      hover
                      sx={{
                        "&:hover": {
                          bgcolor:
                            theme.palette.mode === "dark"
                              ? "rgba(30,58,95,0.08)"
                              : "#F8FAFC",
                        },
                        ...(item.status === "collected"
                          ? {
                              bgcolor:
                                theme.palette.mode === "dark"
                                  ? "rgba(22,101,52,0.04)"
                                  : "#F0FDF4",
                            }
                          : {}),
                      }}
                    >
                      <TableCell
                        sx={{
                          fontSize: "0.6875rem",
                          color: theme.palette.text.secondary,
                          py: 1,
                          px: 2,
                        }}
                      >
                        {idx + 1}
                      </TableCell>
                      <TableCell sx={{ py: 1, px: 2 }}>
                        <Typography
                          sx={{ fontSize: "0.75rem", fontWeight: 600 }}
                        >
                          {item.test?.name || "—"}
                        </Typography>
                      </TableCell>
                      <TableCell
                        sx={{
                          fontSize: "0.6875rem",
                          color: theme.palette.text.secondary,
                          py: 1,
                          px: 2,
                        }}
                      >
                        {item.test?.department || "—"}
                      </TableCell>
                      <TableCell sx={{ py: 1, px: 2 }}>
                        <StatusBadge status={item.status} size="small" />
                        {item.status === "collected" && item.collectedAt && (
                          <Typography
                            variant="caption"
                            sx={{
                              fontSize: "0.5625rem",
                              color: theme.palette.text.disabled,
                              display: "block",
                              mt: 0.15,
                            }}
                          >
                            {new Date(item.collectedAt).toLocaleTimeString(
                              "en-US",
                              { hour: "2-digit", minute: "2-digit" },
                            )}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell sx={{ py: 1, px: 2 }} align="right">
                        <Box
                          sx={{
                            display: "flex",
                            gap: 0.5,
                            justifyContent: "flex-end",
                          }}
                        >
                          <Tooltip title="Print barcode sticker">
                            <IconButton
                              size="small"
                              onClick={() =>
                                setStickerItem({
                                  id: item.id,
                                  testName: item.test?.name || "Test",
                                })
                              }
                              sx={{
                                color: theme.palette.text.secondary,
                                "&:hover": {
                                  color: theme.palette.primary.main,
                                },
                              }}
                            >
                              <LocalOfferIcon sx={{ fontSize: 14 }} />
                            </IconButton>
                          </Tooltip>
                          {item.status === "pending" ? (
                            <Button
                              size="small"
                              variant="contained"
                              onClick={() => onCollect(item.id)}
                              disabled={actionLoading === item.id}
                              startIcon={
                                actionLoading === item.id ? (
                                  <CircularProgress
                                    size={12}
                                    sx={{ color: "white" }}
                                  />
                                ) : (
                                  <ScienceIcon sx={{ fontSize: 13 }} />
                                )
                              }
                              sx={{
                                textTransform: "none",
                                fontWeight: 600,
                                fontSize: "0.625rem",
                                borderRadius: 1,
                                px: 1.5,
                                py: 0.25,
                                minWidth: 60,
                              }}
                            >
                              Collect
                            </Button>
                          ) : (
                            <Tooltip title="Undo collection">
                              <IconButton
                                size="small"
                                onClick={() => onUndo(item.id)}
                                disabled={actionLoading === item.id}
                                sx={{
                                  color: "#DC2626",
                                  "&:hover": { bgcolor: "#FEF2F2" },
                                }}
                              >
                                <UndoIcon sx={{ fontSize: 15 }} />
                              </IconButton>
                            </Tooltip>
                          )}
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </DialogContent>
          <Divider />
          <DialogActions
            sx={{ px: 2, py: 1.5, justifyContent: "space-between" }}
          >
            <Typography
              variant="caption"
              sx={{ color: theme.palette.text.disabled }}
            >
              {pendingCount === 0
                ? "✓ All samples collected. Close this dialog and proceed to result entry."
                : `Select items above to collect samples. ${pendingCount} remaining.`}
            </Typography>
            <Box sx={{ display: "flex", gap: 1 }}>
              <Button
                onClick={onClose}
                sx={{
                  textTransform: "none",
                  fontWeight: 600,
                  fontSize: "0.75rem",
                }}
              >
                {pendingCount === 0 ? "Done & Close" : "Close"}
              </Button>
              <Button
                onClick={onRefresh}
                variant="outlined"
                size="small"
                sx={{
                  textTransform: "none",
                  fontWeight: 600,
                  fontSize: "0.6875rem",
                  borderRadius: 1.5,
                }}
              >
                Refresh
              </Button>
            </Box>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}

// ─── Main Component ────────────────────────────────────────────

export function SampleCollectionPage() {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  const { user } = useAuthStore();
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  // Default view = last 7 days (covers pending + collected bills).
  // Users narrow/widen via the "days back" quick-range or From/To pickers.
  const todayISO = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, []);
  const defaultFromISO = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, []);
  const [fromDate, setFromDate] = useState(defaultFromISO);
  const [toDate, setToDate] = useState(todayISO);
  // "Days back" quick-range: 0 = today only, 1 = yesterday→today, 7 = last week, ...
  const [daysBack, setDaysBack] = useState("7");
  const [clients, setClients] = useState<any[]>([]);
  const [clientFilter, setClientFilter] = useState("");
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [collectionBill, setCollectionBill] = useState<Bill | null>(null);

  // Load referring clients for the client filter
  useEffect(() => {
    clientApi.list().then((res) => setClients(res.data || [])).catch(() => {});
  }, []);

  // Bills are fetched server-side within the selected billed-date range
  // (defaults to today) and optionally filtered by referring client.
  const loadBills = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getBills(1, 200, true, undefined, fromDate || undefined, toDate || undefined, clientFilter || undefined);
      setBills(Array.isArray(data) ? data : data?.data || []);
      setError("");
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to load bills");
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, clientFilter]);

  // Debounced reload when the date range or client filter changes
  useEffect(() => {
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => { loadBills(); }, 350);
    return () => { if (searchTimerRef.current) clearTimeout(searchTimerRef.current); };
  }, [loadBills]);

  // "N days back → today": updates the From/To pickers (which drive the reload).
  const handleDaysBackChange = useCallback((value: string) => {
    setDaysBack(value);
    const n = parseInt(value, 10);
    if (isNaN(n) || n < 0) return;
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - n);
    const toISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    setFromDate(toISO(start));
    setToDate(toISO(end));
  }, []);

  const handleCollect = async (itemId: string) => {
    setActionLoading(itemId);
    try {
      await collectSample(itemId, undefined, user?.name || "System");
      const data = await getBills(1, 200, true, undefined, fromDate || undefined, toDate || undefined, clientFilter || undefined);
      const billArray = Array.isArray(data) ? data : data?.data || [];
      setBills(billArray);
      // Sync the open dialog with fresh data
      if (collectionBill) {
        const updated = billArray.find((b: Bill) => b.id === collectionBill.id);
        if (updated) setCollectionBill(updated);
      }
      setSuccessMsg("Sample collected successfully");
      setError("");
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to collect sample");
    } finally {
      setActionLoading(null);
    }
  };

  const handleUndo = async (itemId: string) => {
    setActionLoading(itemId);
    try {
      await undoCollection(itemId);
      const data = await getBills(1, 200, true, undefined, fromDate || undefined, toDate || undefined, clientFilter || undefined);
      const billArray = Array.isArray(data) ? data : data?.data || [];
      setBills(billArray);
      // Sync the open dialog with fresh data
      if (collectionBill) {
        const updated = billArray.find((b: Bill) => b.id === collectionBill.id);
        if (updated) setCollectionBill(updated);
      }
      setSuccessMsg("Collection undone");
      setError("");
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to undo collection");
    } finally {
      setActionLoading(null);
    }
  };

  // ── Derived Data: filter bills with pending/collected items ──

  const activeBills = useMemo(
    () =>
      bills.filter((b) =>
        (b.items || []).some(
          (i) => i.status === "pending" || i.status === "collected",
        ),
      ),
    [bills],
  );

  const totalPending = useMemo(
    () =>
      activeBills.reduce(
        (sum, b) => sum + b.items.filter((i) => i.status === "pending").length,
        0,
      ),
    [activeBills],
  );

  const totalCollected = useMemo(
    () =>
      activeBills.reduce(
        (sum, b) =>
          sum + b.items.filter((i) => i.status === "collected").length,
        0,
      ),
    [activeBills],
  );

  const filteredBills = useMemo(() => {
    if (!searchQuery.trim()) return activeBills;
    const q = searchQuery.toLowerCase();
    // Date + client filtering happens server-side (GET /bills?startDate&endDate&clientId);
    // only the text search runs client-side over the fetched bills.
    return activeBills.filter((bill) => {
      const patient = bill.patient as any;
      const matchesPatient = getPatientName(patient)
        .toLowerCase()
        .includes(q);
      const matchesBill = bill.billNo.toLowerCase().includes(q);
      const matchesLab = (bill.labNo || "").toLowerCase().includes(q);
      const matchesTest = (bill.items || []).some((i) =>
        (i.test?.name || "").toLowerCase().includes(q),
      );
      return matchesPatient || matchesBill || matchesLab || matchesTest;
    });
  }, [activeBills, searchQuery]);

  // ── Table Styles ────────────────────────────────────────────

  const cellSx = {
    py: 0.75,
    px: 1.25,
    fontSize: "0.75rem",
    borderBottom: "1px solid",
    borderColor: isDark ? theme.palette.divider : "#F1F5F9",
  };
  const headerSx = {
    fontWeight: 700,
    fontSize: "0.625rem",
    textTransform: "uppercase" as const,
    letterSpacing: "0.04em",
    color: theme.palette.text.secondary,
    bgcolor: isDark ? theme.palette.background.default : "#F8FAFC",
    borderBottom: "2px solid",
    borderBottomColor: theme.palette.primary.main,
    py: 0.75,
    px: 1.25,
    whiteSpace: "nowrap" as const,
  };

  // ── Render ──────────────────────────────────────────────────

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {/* Header */}
      <Box>
        <Typography
          variant="body2"
          sx={{ color: theme.palette.text.secondary, mt: 0.25 }}
        >
          Select a bill to collect samples — {filteredBills.length} bills with{" "}
          {totalPending} pending items
          {fromDate && toDate && (
            <Box
              component="span"
              sx={{ color: theme.palette.text.disabled, ml: 0.75 }}
            >
              · {formatShortDate(fromDate)}
              {fromDate !== toDate ? ` – ${formatShortDate(toDate)}` : ""}
            </Box>
          )}
        </Typography>
      </Box>

      {/* Summary Stats */}
      <SummaryStats pending={totalPending} collected={totalCollected} />

      {/* Top Controls */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          flexWrap: "wrap",
          p: 1.5,
          borderRadius: 2,
          bgcolor: isDark ? "rgba(30,58,95,0.12)" : "#F0F4F8",
          border: "1px solid",
          borderColor: isDark ? "rgba(30,58,95,0.3)" : "#E2E8F0",
        }}
      >
        <TextField
          placeholder="Search patient, bill, lab, or test..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          size="small"
          sx={{
            minWidth: 200,
            "& .MuiOutlinedInput-root": {
              bgcolor: theme.palette.background.paper,
              borderRadius: 1.5,
              fontSize: "0.75rem",
            },
          }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Box
                    component="span"
                    sx={{
                      color: theme.palette.text.disabled,
                      fontSize: "1rem",
                    }}
                  >
                    🔍
                  </Box>
                </InputAdornment>
              ),
            },
          }}
        />
        <FormControl size="small" sx={{ minWidth: 150 }}>
          <Select
            displayEmpty
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value as string)}
            renderValue={(v) =>
              v
                ? clients.find((c) => c.id === v)?.name || ""
                : (
                    <Typography
                      component="span"
                      sx={{
                        color: theme.palette.text.disabled,
                        fontSize: "0.6875rem",
                      }}
                    >
                      All Clients
                    </Typography>
                  )
            }
            sx={{
              bgcolor: theme.palette.background.paper,
              borderRadius: 1.5,
              fontSize: "0.75rem",
            }}
          >
            <MenuItem value="">
              <em>All Clients</em>
            </MenuItem>
            {clients
              .filter((c: any) => c.isActive !== false)
              .map((c) => (
                <MenuItem key={c.id} value={c.id}>
                  {c.name}
                </MenuItem>
              ))}
          </Select>
        </FormControl>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <Typography
            variant="caption"
            sx={{
              fontSize: "0.625rem",
              color: theme.palette.text.secondary,
              fontWeight: 600,
              whiteSpace: "nowrap",
            }}
          >
            Days back
          </Typography>
          <TextField
            type="number"
            size="small"
            value={daysBack}
            onChange={(e) => handleDaysBackChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowUp" || e.key === "ArrowDown")
                e.preventDefault();
            }}
            onFocus={(e) => e.target.select()}
            slotProps={{
              htmlInput: { min: 0, max: 365, style: { textAlign: "center" } },
            }}
            sx={{
              width: 64,
              "& .MuiOutlinedInput-root": {
                borderRadius: 1.5,
                fontSize: "0.6875rem",
                bgcolor: theme.palette.background.paper,
              },
              "& input[type=\"number\"]::-webkit-outer-spin-button, & input[type=\"number\"]::-webkit-inner-spin-button": {
                WebkitAppearance: "none",
                margin: 0,
              },
              "& input[type=\"number\"]": { MozAppearance: "textfield" },
            }}
          />
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <Typography
            variant="caption"
            sx={{
              fontSize: "0.625rem",
              color: theme.palette.text.secondary,
              fontWeight: 600,
              whiteSpace: "nowrap",
            }}
          >
            From
          </Typography>
          <TextField
            type="date"
            size="small"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            sx={{
              width: 130,
              "& .MuiOutlinedInput-root": {
                borderRadius: 1.5,
                fontSize: "0.6875rem",
                bgcolor: theme.palette.background.paper,
              },
            }}
          />
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <Typography
            variant="caption"
            sx={{
              fontSize: "0.625rem",
              color: theme.palette.text.secondary,
              fontWeight: 600,
              whiteSpace: "nowrap",
            }}
          >
            To
          </Typography>
          <TextField
            type="date"
            size="small"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            sx={{
              width: 130,
              "& .MuiOutlinedInput-root": {
                borderRadius: 1.5,
                fontSize: "0.6875rem",
                bgcolor: theme.palette.background.paper,
              },
            }}
          />
        </Box>
        <Box sx={{ flex: 1 }} />
        <Tooltip title="Refresh">
          <IconButton
            size="small"
            onClick={loadBills}
            sx={{ color: theme.palette.text.secondary }}
          >
            <RefreshIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>

      {/* Bills Table — grouped by bill instead of flat items */}
      {loading ? (
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            minHeight: 300,
          }}
        >
          <CircularProgress size={36} />
        </Box>
      ) : filteredBills.length === 0 ? (
        <Card
          sx={{
            borderRadius: 2,
            border: "1px dashed",
            borderColor: theme.palette.text.disabled,
            bgcolor: theme.palette.background.default,
          }}
        >
          <CardContent sx={{ textAlign: "center", py: 6 }}>
            <Typography sx={{ fontSize: "2.5rem", mb: 1 }}>🧪</Typography>
            <Typography
              variant="body1"
              sx={{ fontWeight: 600, color: theme.palette.text.secondary }}
            >
              {bills.length === 0
                ? "No bills in this range"
                : "No bills pending collection"}
            </Typography>
            <Typography
              variant="body2"
              sx={{ color: theme.palette.text.disabled, mt: 0.5 }}
            >
              {searchQuery
                ? "Try adjusting your search"
                : bills.length === 0
                  ? "Try widening the date range or clearing the client filter"
                  : "All samples have been collected"}
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Card variant="outlined" sx={{ borderRadius: 1.5, overflow: "hidden" }}>
          <TableContainer sx={{ maxHeight: "calc(100vh - 300px)" }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={headerSx}>#</TableCell>
                  <TableCell sx={headerSx}>Lab ID</TableCell>
                  <TableCell sx={headerSx}>UHID</TableCell>
                  <TableCell sx={headerSx}>Bill No</TableCell>
                  <TableCell sx={headerSx}>Patient</TableCell>
                  <TableCell sx={headerSx}>Tests</TableCell>
                  <TableCell sx={headerSx}>Status</TableCell>
                  <TableCell sx={headerSx}>Billed At</TableCell>
                  <TableCell sx={headerSx} align="right">
                    Action
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredBills.map((bill, idx) => {
                  const patient = bill.patient as any;
                  const patientName = getPatientName(patient);
                  const initials = patientName
                    .split(" ")
                    .map((n: string) => n[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase();
                  const ageSex = `${patient.age || ""}${patient.ageUnit || ""}/${patient.sex?.charAt(0) || ""}`;
                  const billPending = (bill.items || []).filter(
                    (i) => i.status === "pending",
                  ).length;
                  const billCollected = (bill.items || []).filter(
                    (i) => i.status === "collected",
                  ).length;
                  const totalItems = (bill.items || []).length;
                  const billWorkflow = (bill as any).workflow;
                  return (
                    <TableRow
                      key={bill.id}
                      hover
                      sx={{
                        "&:hover": {
                          bgcolor: isDark ? "rgba(30,58,95,0.08)" : "#F8FAFC",
                        },
                        transition: "background-color 0.1s ease",
                        cursor: "pointer",
                      }}
                      onClick={() => setCollectionBill(bill)}
                    >
                      <TableCell sx={cellSx}>
                        <Typography
                          sx={{
                            fontSize: "0.6875rem",
                            fontWeight: 500,
                            color: theme.palette.text.secondary,
                          }}
                        >
                          {idx + 1}
                        </Typography>
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <Typography
                          sx={{
                            fontSize: "0.6875rem",
                            fontWeight: 600,
                            fontFamily: "monospace",
                            color: isDark ? "#34D399" : "#0F766E",
                          }}
                        >
                          {bill.labNo || "—"}
                        </Typography>
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <Typography
                          sx={{
                            fontSize: "0.6875rem",
                            fontWeight: 600,
                            fontFamily: "monospace",
                            color: isDark ? "#60A5FA" : "#1E40AF",
                          }}
                        >
                          {patient.patientId || "—"}
                        </Typography>
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <Typography
                          sx={{
                            fontSize: "0.6875rem",
                            fontFamily: "monospace",
                            color: theme.palette.text.secondary,
                          }}
                        >
                          {bill.billNo || "—"}
                        </Typography>
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: 0.75,
                          }}
                        >
                          <Avatar
                            sx={{
                              width: 24,
                              height: 24,
                              borderRadius: 0.75,
                              bgcolor: "#EFF6FF",
                              color: "#1E40AF",
                              fontSize: "0.5rem",
                              fontWeight: 700,
                              flexShrink: 0,
                            }}
                          >
                            {initials}
                          </Avatar>
                          <Box>
                            <Typography
                              sx={{
                                fontSize: "0.75rem",
                                fontWeight: 600,
                                lineHeight: 1.2,
                              }}
                            >
                              {patientName}
                            </Typography>
                            <Typography
                              sx={{
                                fontSize: "0.625rem",
                                color: theme.palette.text.disabled,
                                lineHeight: 1.2,
                              }}
                            >
                              {ageSex}
                              {patient.mobile ? ` · ${patient.mobile}` : ""}
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <Typography
                          sx={{ fontSize: "0.6875rem", fontWeight: 500 }}
                        >
                          {totalItems} item{totalItems !== 1 ? "s" : ""}
                        </Typography>
                        <Box sx={{ display: "flex", gap: 0.5, mt: 0.25 }}>
                          {billPending > 0 && (
                            <Chip
                              label={`${billPending} pending`}
                              size="small"
                              sx={{
                                height: 18,
                                fontSize: "0.5625rem",
                                fontWeight: 600,
                                bgcolor: "#FFFBEB",
                                color: "#92400E",
                              }}
                            />
                          )}
                          {billCollected > 0 && (
                            <Chip
                              label={`${billCollected} done`}
                              size="small"
                              sx={{
                                height: 18,
                                fontSize: "0.5625rem",
                                fontWeight: 600,
                                bgcolor: "#EFF6FF",
                                color: "#1E40AF",
                              }}
                            />
                          )}
                        </Box>
                      </TableCell>
                      <TableCell sx={cellSx}>
                        {billWorkflow ? (
                          <StatusBadge
                            status={
                              billWorkflow.currentStage?.toLowerCase() ||
                              "billed"
                            }
                            size="small"
                          />
                        ) : (
                          <StatusBadge
                            status={billPending === 0 ? "collected" : "pending"}
                            size="small"
                          />
                        )}
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <Typography
                          sx={{
                            fontSize: "0.6875rem",
                            fontFamily: "monospace",
                            color: theme.palette.text.secondary,
                          }}
                        >
                          {formatShortDate(bill.billedAt)}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ ...cellSx, textAlign: "right" }}>
                        <Button
                          size="small"
                          variant="contained"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCollectionBill(bill);
                          }}
                          startIcon={<ScienceIcon sx={{ fontSize: 14 }} />}
                          sx={{
                            textTransform: "none",
                            fontWeight: 600,
                            fontSize: "0.625rem",
                            borderRadius: 1,
                            px: 1.5,
                            py: 0.25,
                            minWidth: 65,
                          }}
                        >
                          Collect
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}

      {/* ── Collection Dialog (popup form per bill) ────────── */}
      <CollectionDialog
        open={!!collectionBill}
        bill={collectionBill}
        onClose={() => setCollectionBill(null)}
        onCollect={handleCollect}
        onUndo={handleUndo}
        actionLoading={actionLoading}
        onRefresh={loadBills}
      />

      {/* ── Notifications ─────────────────────────────────── */}
      <Snackbar
        open={!!error}
        autoHideDuration={5000}
        onClose={() => setError("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Box
          sx={{
            bgcolor: theme.palette.error.main,
            color: "white",
            px: 2.5,
            py: 1.5,
            borderRadius: 2,
            fontWeight: 500,
            fontSize: "0.875rem",
            display: "flex",
            alignItems: "center",
            gap: 1,
            boxShadow: "0 8px 24px rgba(220,38,38,0.25)",
          }}
        >
          <span>⚠</span> {error}
        </Box>
      </Snackbar>

      <Snackbar
        open={!!successMsg}
        autoHideDuration={3000}
        onClose={() => setSuccessMsg("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Box
          sx={{
            bgcolor: theme.palette.success.dark,
            color: "white",
            px: 2.5,
            py: 1.5,
            borderRadius: 2,
            fontWeight: 500,
            fontSize: "0.875rem",
            display: "flex",
            alignItems: "center",
            gap: 1,
            boxShadow: "0 8px 24px rgba(5,150,105,0.25)",
          }}
        >
          <span>✓</span> {successMsg}
        </Box>
      </Snackbar>
    </Box>
  );
}
