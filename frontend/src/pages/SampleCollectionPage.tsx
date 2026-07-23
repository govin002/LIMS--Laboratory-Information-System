import { useState, useEffect, useMemo } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';

import CircularProgress from '@mui/material/CircularProgress';
import Snackbar from '@mui/material/Snackbar';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import Avatar from '@mui/material/Avatar';
import InputAdornment from '@mui/material/InputAdornment';
import Tooltip from '@mui/material/Tooltip';
import IconButton from '@mui/material/IconButton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import Divider from '@mui/material/Divider';
import ScienceIcon from '@mui/icons-material/Science';
import UndoIcon from '@mui/icons-material/Undo';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import CloseIcon from '@mui/icons-material/Close';
import FilterListIcon from '@mui/icons-material/FilterList';
import RefreshIcon from '@mui/icons-material/Refresh';
import { useTheme } from '@mui/material/styles';
import { getBills, collectSample, undoCollection } from '../lib/api';
import { templateApi } from '../lib/api-settings';
import { useAuthStore } from '../stores/auth-store';
import { formatShortDate, getPatientName } from '../lib/utils';
import type { Bill } from '../types';
import type { TemplateContent } from '../lib/templateTypes';
import StickerPreview from '../components/StickerPreview';
import { DEFAULT_STICKER_TEMPLATE } from '../components/StickerPreview';

// ─── Status Config ────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; dot: string }> = {
  pending: { label: 'Pending', color: '#92400E', bg: '#FFFBEB', dot: '#F59E0B' },
  collected: { label: 'Collected', color: '#1E40AF', bg: '#EFF6FF', dot: '#3B82F6' },
  result_entered: { label: 'Entered', color: '#166534', bg: '#F0FDF4', dot: '#22C55E' },
  completed: { label: 'Entered', color: '#166534', bg: '#F0FDF4', dot: '#22C55E' },
  verified: { label: 'Verified', color: '#0F766E', bg: '#F0FDFA', dot: '#14B8A6' },
  authorized: { label: 'Authorized', color: '#6D28D9', bg: '#F5F3FF', dot: '#8B5CF6' },
  dispatched: { label: 'Dispatched', color: '#1E3A5F', bg: '#F1F5F9', dot: '#64748B' },
  cancelled: { label: 'Cancelled', color: '#991B1B', bg: '#FEF2F2', dot: '#DC2626' },
};

// ─── Status Badge ─────────────────────────────────────────────

function StatusBadge({ status, size = 'small' }: { status: string; size?: 'small' | 'medium' }) {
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
}

// ─── Summary Stats ─────────────────────────────────────────────

function SummaryStats({ pending, collected }: { pending: number; collected: number }) {
  const items = [
    { key: 'pending', label: 'Pending Collection', count: pending, cfg: STATUS_CONFIG.pending },
    { key: 'collected', label: 'Collected', count: collected, cfg: STATUS_CONFIG.collected },
  ];
  return (
    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
      {items.map(({ key, label, count, cfg }) => (
        <Box key={key} sx={{
          display: 'flex', alignItems: 'center', gap: 0.75,
          px: 1.5, py: 0.75, borderRadius: 1.5,
          bgcolor: cfg.bg, border: '1px solid', borderColor: cfg.dot + '30',
        }}>
          <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: cfg.dot }} />
          <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: cfg.color }}>{label}</Typography>
          <Typography sx={{ fontSize: '0.8125rem', fontWeight: 800, color: cfg.color, ml: 0.25 }}>{count}</Typography>
        </Box>
      ))}
    </Box>
  );
}

// ─── Main Component ────────────────────────────────────────────

export function SampleCollectionPage() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { user } = useAuthStore();
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'collected'>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [patientTypeFilter, setPatientTypeFilter] = useState<'all' | 'UR'>('all');
  const [billNoFilter, setBillNoFilter] = useState('');
  const [testFilter, setTestFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [undoTarget, setUndoTarget] = useState<string | null>(null);
  const [stickerItem, setStickerItem] = useState<{ bill: Bill; item: any } | null>(null);
  const [stickerTemplate, setStickerTemplate] = useState<TemplateContent>(DEFAULT_STICKER_TEMPLATE);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => { loadBills(); }, []);

  // Load sticker template from backend when the sticker dialog opens
  useEffect(() => {
    if (stickerItem) {
      templateApi.getDefault('sticker')
        .then(({ data }) => {
          if (data?.content) {
            const tpl = typeof data.content === 'string' ? JSON.parse(data.content) : data.content;
            if (tpl?.elements) {
              setStickerTemplate(tpl);
            }
          }
        })
        .catch(() => {
          // Fall back to hardcoded default on error
          setStickerTemplate(DEFAULT_STICKER_TEMPLATE);
        });
    }
  }, [stickerItem]);

  const loadBills = async () => {
    try {
      setLoading(true);
      const data = await getBills(1, 200, true);
      setBills(data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load bills');
    } finally {
      setLoading(false);
    }
  };

  const handleCollect = async (itemId: string) => {
    setActionLoading(itemId);
    try {
      await collectSample(itemId, undefined, user?.name || 'System');
      await loadBills();
      setSuccessMsg('Sample collected successfully');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to collect sample');
    } finally {
      setActionLoading(null);
    }
  };

  const confirmUndo = async () => {
    if (!undoTarget) return;
    setActionLoading(undoTarget);
    setUndoTarget(null);
    try {
      await undoCollection(undoTarget);
      await loadBills();
      setSuccessMsg('Collection undone');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to undo collection');
    } finally {
      setActionLoading(null);
    }
  };

  // ── Derived Data ─────────────────────────────────────────────

  const allItems = useMemo(
    () => bills.flatMap((b) => b.items.map((i) => ({ ...i, bill: b }))),
    [bills]
  );

  const pendingItems = useMemo(
    () => allItems.filter((i) => i.status === 'pending'),
    [allItems]
  );

  const collectedItems = useMemo(
    () => allItems.filter((i) => i.status === 'collected'),
    [allItems]
  );

  const filteredItems = useMemo(() => {
    let items = allItems;
    if (statusFilter === 'all') items = items.filter((i) => i.status === 'pending' || i.status === 'collected');
    if (statusFilter === 'pending') items = items.filter((i) => i.status === 'pending');
    if (statusFilter === 'collected') items = items.filter((i) => i.status === 'collected');

    // Patient type filter (uses patient.source field as proxy: 'UR')
    if (patientTypeFilter !== 'all') {
      const patientBillIds = new Set(
        bills.filter(b => {
          const patient = b.patient as any;
          const src = (patient?.source || '').toLowerCase();
          return src === patientTypeFilter.toLowerCase();
        }).map(b => b.id)
      );
      items = items.filter(item => patientBillIds.has(item.bill.id));
    }

    if (!searchQuery.trim() && !billNoFilter.trim() && !testFilter.trim() && !deptFilter.trim() && !fromDate && !toDate) return items;
    const q = searchQuery.toLowerCase();
    const bq = billNoFilter.toLowerCase();
    const tq = testFilter.toLowerCase();
    const dq = deptFilter.toLowerCase();
    return items.filter((item) => {
      // Main search
      if (q && !getPatientName(item.bill.patient).toLowerCase().includes(q) &&
        !item.bill.billNo.toLowerCase().includes(q) &&
        !(item.bill.labNo || '').toLowerCase().includes(q) &&
        !(item.test?.name || '').toLowerCase().includes(q)) return false;
      // Extended filters
      if (bq && !item.bill.billNo.toLowerCase().includes(bq)) return false;
      if (tq && !(item.test?.name || '').toLowerCase().includes(tq)) return false;
      if (dq && !(item.test?.department || '').toLowerCase().includes(dq)) return false;
      // Date range filter
      if (fromDate) {
        const fd = new Date(fromDate);
        const billedAt = new Date(item.bill.billedAt);
        if (billedAt < fd) return false;
      }
      if (toDate) {
        const td = new Date(toDate);
        td.setHours(23, 59, 59, 999);
        const billedAt = new Date(item.bill.billedAt);
        if (billedAt > td) return false;
      }
      return true;
    });
  }, [allItems, statusFilter, patientTypeFilter, searchQuery, bills, billNoFilter, testFilter, deptFilter, fromDate, toDate]);

  // ── Table Styles ────────────────────────────────────────────

  const cellSx = {
    py: 0.75, px: 1, fontSize: '0.75rem',
    borderBottom: '1px solid', borderColor: isDark ? theme.palette.divider : '#F1F5F9',
  };

  const headerSx = {
    fontWeight: 700, fontSize: '0.625rem', textTransform: 'uppercase' as const,
    letterSpacing: '0.04em', color: theme.palette.text.secondary,
    bgcolor: isDark ? theme.palette.background.default : '#F8FAFC',
    borderBottom: '2px solid', borderBottomColor: theme.palette.primary.main,
    py: 0.75, px: 1, whiteSpace: 'nowrap' as const,
  };

  // ── Render ──────────────────────────────────────────────────

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 400 }}>
        <Box sx={{ textAlign: 'center' }}>
          <CircularProgress size={36} sx={{ color: theme.palette.primary.main }} />
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary, mt: 2 }}>Loading samples...</Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* ── Header ────────────────────────────────────────── */}
      <Box>
        <Typography variant="body2" sx={{ color: theme.palette.text.secondary, mt: 0.25 }}>
          Collect and manage laboratory samples — {filteredItems.length} items
        </Typography>
      </Box>

      {/* ── Summary Stats ─────────────────────────────────── */}
      <SummaryStats pending={pendingItems.length} collected={collectedItems.length} />

      {/* ── Top Controls ──────────────────────────────────── */}
      <Box sx={{
        display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap',
        p: 1.5, borderRadius: 2, bgcolor: isDark ? 'rgba(30,58,95,0.12)' : '#F0F4F8',
        border: '1px solid', borderColor: isDark ? 'rgba(30,58,95,0.3)' : '#E2E8F0',
      }}>
        <TextField
          placeholder="Search patient, bill, lab, or test..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          size="small"
          sx={{
            minWidth: 200,
            '& .MuiOutlinedInput-root': {
              bgcolor: theme.palette.background.paper, borderRadius: 1.5,
              fontSize: '0.75rem',
            },
          }}
          slotProps={{
            input: {
              startAdornment: <InputAdornment position="start"><Box component="span" sx={{ color: theme.palette.text.disabled, fontSize: '1rem' }}>🔍</Box></InputAdornment>,
            },
          }}
        />

        {/* Date range (matching HMIS) */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Typography variant="caption" sx={{ fontSize: '0.625rem', color: theme.palette.text.secondary, fontWeight: 600, whiteSpace: 'nowrap' }}>From</Typography>
          <TextField type="date" size="small" value={fromDate} onChange={(e) => setFromDate(e.target.value)}
            sx={{ width: 130, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.6875rem', bgcolor: theme.palette.background.paper } }} />
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Typography variant="caption" sx={{ fontSize: '0.625rem', color: theme.palette.text.secondary, fontWeight: 600, whiteSpace: 'nowrap' }}>To</Typography>
          <TextField type="date" size="small" value={toDate} onChange={(e) => setToDate(e.target.value)}
            sx={{ width: 130, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.6875rem', bgcolor: theme.palette.background.paper } }} />
        </Box>

        <Divider orientation="vertical" flexItem />

        {/* Status filter chips */}
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          {([
            { value: 'all', label: 'All' },
            { value: 'pending', label: `Pending (${pendingItems.length})` },
            { value: 'collected', label: `Collected (${collectedItems.length})` },
          ] as const).map((opt) => (
            <Chip key={opt.value} label={opt.label} size="small" onClick={() => setStatusFilter(opt.value)}
              sx={{
                fontWeight: 600, fontSize: '0.6875rem', borderRadius: 1.5,
                bgcolor: statusFilter === opt.value ? theme.palette.primary.main : theme.palette.background.default,
                color: statusFilter === opt.value ? theme.palette.common.white : theme.palette.text.secondary,
                '&:hover': { bgcolor: statusFilter === opt.value ? theme.palette.primary.dark : theme.palette.divider },
                transition: 'all 0.15s ease',
              }}
            />
          ))}
        </Box>

        <Divider orientation="vertical" flexItem />

        {/* Patient Type filter */}
        <FormControl size="small" sx={{ minWidth: 80 }}>
          <Select
            value={patientTypeFilter}
            onChange={(e) => setPatientTypeFilter(e.target.value as any)}
            displayEmpty
            sx={{ fontSize: '0.6875rem', borderRadius: 1.5, bgcolor: theme.palette.background.paper }}
          >
            <MenuItem value="all" sx={{ fontSize: '0.75rem' }}>All Types</MenuItem>
            <MenuItem value="UR" sx={{ fontSize: '0.75rem' }}>UR</MenuItem>
          </Select>
        </FormControl>

        {/* Department filter — always visible (matching HMIS) */}
        <TextField size="small" placeholder="Department" value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          sx={{ width: 120, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.6875rem', bgcolor: theme.palette.background.paper } }} />

        <Tooltip title="Toggle extended filters">
          <IconButton size="small" onClick={() => setShowFilters(!showFilters)}
            sx={{ color: showFilters ? theme.palette.primary.main : theme.palette.text.secondary }}>
            <FilterListIcon fontSize="small" />
          </IconButton>
        </Tooltip>

        <Tooltip title="Refresh">
          <IconButton size="small" onClick={loadBills} sx={{ color: theme.palette.text.secondary }}>
            <RefreshIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>

      {/* ── Extended Filters (Bill No, Test name) ──────────── */}
      {showFilters && (
        <Box sx={{
          p: 1.5, borderRadius: 2,
          bgcolor: isDark ? 'rgba(30,58,95,0.08)' : '#FFFFFF',
          border: '1px solid', borderColor: theme.palette.divider,
          display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center',
        }}>
          <TextField size="small" label="Bill No" placeholder="Search by bill no" value={billNoFilter}
            onChange={(e) => setBillNoFilter(e.target.value)}
            sx={{ minWidth: 130, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.75rem' } }} />
          <TextField size="small" label="Test/Investigation" placeholder="Search by test" value={testFilter}
            onChange={(e) => setTestFilter(e.target.value)}
            sx={{ minWidth: 160, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.75rem' } }} />
          <Button size="small" variant="outlined"
            onClick={() => { setSearchQuery(''); setBillNoFilter(''); setTestFilter(''); setDeptFilter(''); setStatusFilter('all'); setPatientTypeFilter('all'); setFromDate(''); setToDate(''); }}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.6875rem' }}>
            Clear Filters
          </Button>
        </Box>
      )}

      {/* ── Items Table (HMIS-style) ──────────────────────── */}
      {filteredItems.length === 0 ? (
        <Card sx={{ borderRadius: 2, border: '1px dashed', borderColor: theme.palette.text.disabled, bgcolor: theme.palette.background.default }}>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <Typography sx={{ fontSize: '2.5rem', mb: 1 }}>{statusFilter === 'collected' ? '📋' : '🧪'}</Typography>
            <Typography variant="body1" sx={{ fontWeight: 600, color: theme.palette.text.secondary }}>
              {statusFilter === 'collected' ? 'No collected samples' : statusFilter === 'pending' ? 'No pending collections' : 'No samples found'}
            </Typography>
            <Typography variant="body2" sx={{ color: theme.palette.text.disabled, mt: 0.5 }}>
              {searchQuery ? 'Try adjusting your search' : statusFilter === 'collected' ? 'Collect samples to see them here' : 'Register patients to see them here'}
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Card variant="outlined" sx={{ borderRadius: 1.5, overflow: 'hidden' }}>
          <TableContainer sx={{ maxHeight: 'calc(100vh - 320px)' }}>
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={headerSx}>#</TableCell>
                  <TableCell sx={headerSx}>Lab ID</TableCell>
                  <TableCell sx={headerSx}>UHID</TableCell>
                  <TableCell sx={headerSx}>Bill No</TableCell>
                  <TableCell sx={headerSx}>Patient Details</TableCell>
                  <TableCell sx={headerSx}>Test / Dept</TableCell>
                  <TableCell sx={headerSx}>Status</TableCell>
                  <TableCell sx={headerSx}>Collected At</TableCell>
                  <TableCell sx={headerSx}>Collected By</TableCell>
                  <TableCell sx={headerSx} align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredItems.map((item, idx) => {
                  const patient = item.bill.patient as any;
                  const patientName = getPatientName(patient);
                  const initials = patientName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase();
                  const ageSex = `${patient.age || ''}${patient.ageUnit || ''}/${patient.sex?.charAt(0) || ''}`;
                  return (
                    <TableRow key={item.id} hover
                      sx={{
                        '&:hover': { bgcolor: isDark ? 'rgba(30,58,95,0.08)' : '#F8FAFC' },
                        transition: 'background-color 0.1s ease',
                      }}>
                      <TableCell sx={cellSx}>
                        <Typography sx={{ fontSize: '0.6875rem', fontWeight: 500, color: theme.palette.text.secondary }}>
                          {idx + 1}
                        </Typography>
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <Typography sx={{ fontSize: '0.6875rem', fontWeight: 600, fontFamily: 'monospace', color: isDark ? '#34D399' : '#0F766E' }}>
                          {item.bill.labNo || '—'}
                        </Typography>
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <Typography sx={{ fontSize: '0.6875rem', fontWeight: 600, fontFamily: 'monospace', color: isDark ? '#60A5FA' : '#1E40AF' }}>
                          {patient.patientId || '—'}
                        </Typography>
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <Typography sx={{ fontSize: '0.6875rem', fontFamily: 'monospace', color: theme.palette.text.secondary }}>
                          {item.bill.billNo || '—'}
                        </Typography>
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                          <Avatar sx={{
                            width: 24, height: 24, borderRadius: 0.75,
                            bgcolor: item.status === 'pending' ? '#FFFBEB' : '#EFF6FF',
                            color: item.status === 'pending' ? '#92400E' : '#1E40AF',
                            fontSize: '0.5rem', fontWeight: 700, flexShrink: 0,
                          }}>{initials}</Avatar>
                          <Box>
                            <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: theme.palette.text.primary, lineHeight: 1.2 }}>
                              {patientName}
                            </Typography>
                            <Typography sx={{ fontSize: '0.625rem', color: theme.palette.text.disabled, lineHeight: 1.2 }}>
                              {ageSex}{patient.mobile ? ` · ${patient.mobile}` : ''}
                            </Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <Typography sx={{ fontSize: '0.6875rem', fontWeight: 500, color: theme.palette.text.primary }}>
                          {item.test?.name || '—'}
                        </Typography>
                        {item.test?.department && (
                          <Typography sx={{ fontSize: '0.5625rem', color: theme.palette.text.disabled }}>
                            {item.test.department}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <StatusBadge status={item.status} />
                      </TableCell>
                      <TableCell sx={cellSx}>
                        {item.status === 'collected' && item.collectedAt ? (
                          <Box>
                            <Typography sx={{ fontSize: '0.6875rem', fontWeight: 500, fontFamily: 'monospace', color: theme.palette.text.primary }}>
                              {formatShortDate(item.collectedAt)}
                            </Typography>
                            <Typography sx={{ fontSize: '0.5625rem', color: theme.palette.text.disabled, fontFamily: 'monospace' }}>
                              {new Date(item.collectedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                            </Typography>
                          </Box>
                        ) : (
                          <Typography sx={{ fontSize: '0.6875rem', color: theme.palette.text.disabled }}>—</Typography>
                        )}
                      </TableCell>
                      <TableCell sx={cellSx}>
                        {item.status === 'collected' && item.collectedBy ? (
                          <Typography sx={{ fontSize: '0.6875rem', fontWeight: 500, color: theme.palette.text.primary }}>
                            {item.collectedBy}
                          </Typography>
                        ) : (
                          <Typography sx={{ fontSize: '0.6875rem', color: theme.palette.text.disabled }}>—</Typography>
                        )}
                      </TableCell>
                      <TableCell sx={{ ...cellSx, textAlign: 'right' }}>
                        <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                          <Tooltip title="Print sticker with barcode">
                            <IconButton size="small" onClick={() => setStickerItem({ bill: item.bill as any, item })}
                              sx={{ color: theme.palette.text.secondary, '&:hover': { color: theme.palette.primary.main } }}>
                              <LocalOfferIcon sx={{ fontSize: 14 }} />
                            </IconButton>
                          </Tooltip>
                          {item.status === 'pending' ? (
                            <Button size="small" variant="contained"
                              onClick={() => handleCollect(item.id)}
                              disabled={actionLoading === item.id}
                              startIcon={actionLoading === item.id ? <CircularProgress size={12} sx={{ color: 'white' }} /> : <ScienceIcon sx={{ fontSize: 14 }} />}
                              sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.625rem', borderRadius: 1, px: 1, py: 0.25, minWidth: 60 }}>
                              Collect
                            </Button>
                          ) : (
                            <Tooltip title="Undo collection">
                              <IconButton size="small" onClick={() => setUndoTarget(item.id)}
                                disabled={actionLoading === item.id}
                                sx={{ color: '#DC2626', '&:hover': { bgcolor: '#FEF2F2' } }}>
                                <UndoIcon sx={{ fontSize: 14 }} />
                              </IconButton>
                            </Tooltip>
                          )}
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}

      {/* ── Notifications ─────────────────────────────────── */}
      <Snackbar open={!!error} autoHideDuration={5000} onClose={() => setError('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Box sx={{ bgcolor: theme.palette.error.main, color: 'white', px: 2.5, py: 1.5, borderRadius: 2, fontWeight: 500, fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 1, boxShadow: '0 8px 24px rgba(220,38,38,0.25)' }}>
          <span>⚠</span> {error}
        </Box>
      </Snackbar>

      <Snackbar open={!!successMsg} autoHideDuration={3000} onClose={() => setSuccessMsg('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Box sx={{ bgcolor: theme.palette.success.dark, color: 'white', px: 2.5, py: 1.5, borderRadius: 2, fontWeight: 500, fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 1, boxShadow: '0 8px 24px rgba(5,150,105,0.25)' }}>
          <span>✓</span> {successMsg}
        </Box>
      </Snackbar>

      {/* ── Sticker Preview Dialog ─────────────────────────── */}
      <Dialog open={!!stickerItem} onClose={() => setStickerItem(null)} maxWidth="sm"
        slotProps={{ paper: { sx: { borderRadius: 2.5, p: 0 } } }}>
        {stickerItem && (() => {
          const { bill, item } = stickerItem;
          const patient = (bill as any)?.patient || {};
          const collectionDate = item.collectedAt
            ? formatShortDate(item.collectedAt)
            : formatShortDate((bill as any).billedAt);
          const stickerData: Record<string, string> = {
            patientName: getPatientName(patient),
            patientId: patient.patientId || '',
            ageSex: `${patient.age || ''}${patient.ageUnit || ''}/${patient.sex || ''}`,
            sampleId: item.id?.slice(0, 8) || (bill as any).labNo || '',
            labNo: (bill as any).labNo || '',
            testName: item.test?.name || 'Test',
            collectionDate,
          };
          return (
            <>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <LocalOfferIcon sx={{ fontSize: 18, color: theme.palette.primary.main }} />
                  <Typography sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Sample Sticker</Typography>
                  <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.6875rem' }}>
                    {(bill as any).labNo || ''} · {getPatientName(patient)}
                  </Typography>
                </Box>
                <IconButton size="small" onClick={() => setStickerItem(null)} sx={{ color: theme.palette.text.secondary }}>
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Box>
              <Box sx={{ p: 2.5, display: 'flex', justifyContent: 'center', bgcolor: '#F8FAFC' }}>
                <StickerPreview template={stickerTemplate} data={stickerData} />
              </Box>
            </>
          );
        })()}
      </Dialog>

      {/* ── Undo Confirmation Dialog ──────────────────────── */}
      <Dialog open={!!undoTarget} onClose={() => setUndoTarget(null)}
        slotProps={{ paper: { sx: { borderRadius: 3 } } }}>
        <DialogTitle sx={{ fontWeight: 700, color: theme.palette.text.primary, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          Confirm Undo Collection
          <IconButton size="small" onClick={() => setUndoTarget(null)} sx={{ color: theme.palette.text.secondary }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ color: theme.palette.text.secondary }}>
            Are you sure you want to undo the sample collection for this item? This will revert its status back to <strong>Pending</strong>.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setUndoTarget(null)} sx={{ color: theme.palette.text.secondary, textTransform: 'none', fontWeight: 600 }}>Cancel</Button>
          <Button onClick={confirmUndo} variant="contained" color="error" sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>Confirm Undo</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
