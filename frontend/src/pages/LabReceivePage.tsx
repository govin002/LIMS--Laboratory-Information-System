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
import Divider from '@mui/material/Divider';
import { useTheme } from '@mui/material/styles';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import UndoIcon from '@mui/icons-material/Undo';
import RefreshIcon from '@mui/icons-material/Refresh';
import CloseIcon from '@mui/icons-material/Close';
import ErrorIcon from '@mui/icons-material/Error';
import { getBills, receiveSpecimen, rejectSpecimen, undoReceiveSpecimen } from '../lib/api';
import { useAuthStore } from '../stores/auth-store';
import { formatShortDate, getPatientName } from '../lib/utils';
import type { Bill } from '../types';

// ─── Status Config ────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; dot: string }> = {
  collected: { label: 'Collected', color: '#1E40AF', bg: '#EFF6FF', dot: '#3B82F6' },
  received: { label: 'Received', color: '#166534', bg: '#F0FDF4', dot: '#22C55E' },
  rejected: { label: 'Rejected', color: '#991B1B', bg: '#FEF2F2', dot: '#DC2626' },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] || { label: status, color: '#475569', bg: '#F1F5F9', dot: '#94A3B8' };
  return (
    <Box sx={{
      display: 'inline-flex', alignItems: 'center', gap: 0.5,
      px: 0.75, py: 0.15, borderRadius: 0.75,
      bgcolor: cfg.bg, color: cfg.color,
      fontSize: '0.625rem', fontWeight: 600, whiteSpace: 'nowrap',
    }}>
      <Box sx={{ width: 5, height: 5, borderRadius: '50%', bgcolor: cfg.dot, flexShrink: 0 }} />
      {cfg.label}
    </Box>
  );
}

// ─── Summary Stats ────────────────────────────────────────────

function SummaryStats({ collected, received, rejected }: { collected: number; received: number; rejected: number }) {
  const items = [
    { key: 'collected', label: 'Awaiting Receive', count: collected, cfg: STATUS_CONFIG.collected },
    { key: 'received', label: 'Received', count: received, cfg: STATUS_CONFIG.received },
    { key: 'rejected', label: 'Rejected', count: rejected, cfg: STATUS_CONFIG.rejected },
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

export function LabReceivePage() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { user } = useAuthStore();

  // ── Data ─────────────────────────────────────────────────────
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // ── Filters ──────────────────────────────────────────────────
  const [statusFilter, setStatusFilter] = useState<'all' | 'collected' | 'received' | 'rejected'>('collected');
  const [searchQuery, setSearchQuery] = useState('');

  // ── Rejection Dialog ─────────────────────────────────────────
  const [rejectTarget, setRejectTarget] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // ── Undo Dialog ──────────────────────────────────────────────
  const [undoTarget, setUndoTarget] = useState<string | null>(null);

  useEffect(() => { loadBills(); }, []);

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

  // ── Actions ──────────────────────────────────────────────────

  const handleReceive = async (itemId: string) => {
    setActionLoading(itemId);
    try {
      await receiveSpecimen(itemId, user?.name || 'Lab Staff');
      await loadBills();
      setSuccessMsg('Specimen received in lab successfully');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to receive specimen');
    } finally {
      setActionLoading(null);
    }
  };

  const confirmReject = async () => {
    if (!rejectTarget || !rejectReason.trim()) return;
    setActionLoading(rejectTarget);
    setRejectTarget(null);
    try {
      await rejectSpecimen(rejectTarget, rejectReason.trim(), user?.name || 'Lab Staff');
      await loadBills();
      setSuccessMsg('Specimen rejected');
      setRejectReason('');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to reject specimen');
    } finally {
      setActionLoading(null);
    }
  };

  const confirmUndo = async () => {
    if (!undoTarget) return;
    setActionLoading(undoTarget);
    setUndoTarget(null);
    try {
      await undoReceiveSpecimen(undoTarget);
      await loadBills();
      setSuccessMsg('Receive status reverted');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to undo receive');
    } finally {
      setActionLoading(null);
    }
  };

  // ── Derived Data ─────────────────────────────────────────────

  const allItems = useMemo(
    () => bills.flatMap((b) => b.items.map((i) => ({ ...i, bill: b }))),
    [bills]
  );

  // Only show items that have been collected (have a specimen)
  const collectedItems = useMemo(
    () => allItems.filter((i) => i.status === 'collected'),
    [allItems]
  );

  // Track specimen status from the specimen relation
  const itemsWithSpecimenStatus = useMemo(() => {
    return collectedItems.map((item) => {
      const specimenStatus = (item as any)?.specimen?.status || 'COLLECTED';
      const isReceived = specimenStatus === 'RECEIVED';
      const isRejected = specimenStatus === 'REJECTED';
      return {
        ...item,
        specimenStatus: specimenStatus as string,
        displayStatus: isReceived ? 'received' : isRejected ? 'rejected' : 'collected',
      };
    });
  }, [collectedItems]);

  const filteredItems = useMemo(() => {
    let items = itemsWithSpecimenStatus;
    if (statusFilter === 'collected') items = items.filter((i) => i.displayStatus === 'collected');
    else if (statusFilter === 'received') items = items.filter((i) => i.displayStatus === 'received');
    else if (statusFilter === 'rejected') items = items.filter((i) => i.displayStatus === 'rejected');

    if (!searchQuery.trim()) return items;
    const q = searchQuery.toLowerCase();
    return items.filter((item) =>
      getPatientName(item.bill.patient).toLowerCase().includes(q) ||
      item.bill.billNo.toLowerCase().includes(q) ||
      (item.bill.labNo || '').toLowerCase().includes(q) ||
      (item.test?.name || '').toLowerCase().includes(q)
    );
  }, [itemsWithSpecimenStatus, statusFilter, searchQuery]);

  const pendingCount = itemsWithSpecimenStatus.filter((i) => i.displayStatus === 'collected').length;
  const receivedCount = itemsWithSpecimenStatus.filter((i) => i.displayStatus === 'received').length;
  const rejectedCount = itemsWithSpecimenStatus.filter((i) => i.displayStatus === 'rejected').length;

  // ── Table Styles ────────────────────────────────────────────

  const cellSx = {
    py: 0.75, px: 1, fontSize: '0.75rem',
    borderBottom: '1px solid', borderColor: isDark ? theme.palette.divider : '#F1F5F9',
  };

  const headerSx = {
    fontWeight: 700, fontSize: '0.625rem', textTransform: 'uppercase' as const,
    letterSpacing: '0.04em', color: theme.palette.text.secondary,
    bgcolor: isDark ? theme.palette.background.default : '#F8FAFC',
    borderBottom: '2px solid', borderBottomColor: '#0D9488',
    py: 0.75, px: 1, whiteSpace: 'nowrap' as const,
  };

  // ── Render ──────────────────────────────────────────────────

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 400 }}>
        <Box sx={{ textAlign: 'center' }}>
          <CircularProgress size={36} />
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary, mt: 2 }}>Loading specimens...</Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Header */}
      <Box>
        <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '0.9375rem' }}>Lab Receive</Typography>
        <Typography variant="body2" sx={{ color: theme.palette.text.secondary, mt: 0.25 }}>
          Receive collected specimens into the lab — {filteredItems.length} items
        </Typography>
      </Box>

      {/* Summary Stats */}
      <SummaryStats collected={pendingCount} received={receivedCount} rejected={rejectedCount} />

      {/* Top Controls */}
      <Box sx={{
        display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap',
        p: 1.5, borderRadius: 2, bgcolor: isDark ? 'rgba(13,148,136,0.08)' : '#F0FDFA',
        border: '1px solid', borderColor: isDark ? 'rgba(13,148,136,0.2)' : '#CCFBF1',
      }}>
        <TextField
          placeholder="Search patient, bill, lab, or test..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          size="small"
          sx={{
            minWidth: 200,
            '& .MuiOutlinedInput-root': { bgcolor: theme.palette.background.paper, borderRadius: 1.5, fontSize: '0.75rem' },
          }}
          slotProps={{
            input: {
              startAdornment: <InputAdornment position="start"><Box component="span" sx={{ color: theme.palette.text.disabled, fontSize: '1rem' }}>🔍</Box></InputAdornment>,
            },
          }}
        />

        <Divider orientation="vertical" flexItem />

        {/* Status filter chips */}
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          {([
            { value: 'collected' as const, label: `Awaiting (${pendingCount})` },
            { value: 'received' as const, label: `Received (${receivedCount})` },
            { value: 'rejected' as const, label: `Rejected (${rejectedCount})` },
            { value: 'all' as const, label: 'All' },
          ]).map((opt) => (
            <Chip key={opt.value} label={opt.label} size="small" onClick={() => setStatusFilter(opt.value)}
              sx={{
                fontWeight: 600, fontSize: '0.6875rem', borderRadius: 1.5,
                bgcolor: statusFilter === opt.value ? '#0D9488' : theme.palette.background.default,
                color: statusFilter === opt.value ? '#FFFFFF' : theme.palette.text.secondary,
                '&:hover': { bgcolor: statusFilter === opt.value ? '#0F766E' : theme.palette.divider },
                transition: 'all 0.15s ease',
              }}
            />
          ))}
        </Box>

        <Divider orientation="vertical" flexItem />

        <Tooltip title="Refresh">
          <IconButton size="small" onClick={loadBills} sx={{ color: theme.palette.text.secondary }}>
            <RefreshIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>

      {/* Items Table */}
      {filteredItems.length === 0 ? (
        <Card sx={{ borderRadius: 2, border: '1px dashed', borderColor: theme.palette.text.disabled, bgcolor: theme.palette.background.default }}>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <Typography sx={{ fontSize: '2.5rem', mb: 1 }}>
              {statusFilter === 'rejected' ? '🚫' : statusFilter === 'received' ? '✅' : '🧪'}
            </Typography>
            <Typography variant="body1" sx={{ fontWeight: 600, color: theme.palette.text.secondary }}>
              {statusFilter === 'collected' ? 'No specimens awaiting receive'
                : statusFilter === 'received' ? 'No received specimens'
                : statusFilter === 'rejected' ? 'No rejected specimens'
                : 'No specimens found'}
            </Typography>
            <Typography variant="body2" sx={{ color: theme.palette.text.disabled, mt: 0.5 }}>
              {searchQuery ? 'Try adjusting your search' : 'Collect samples first to see them here'}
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
                  <TableCell sx={headerSx}>Collected Info</TableCell>
                  <TableCell sx={headerSx}>Status</TableCell>
                  <TableCell sx={headerSx} align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredItems.map((item, idx) => {
                  const patient = item.bill.patient as any;
                  const patientName = getPatientName(patient);
                  const initials = patientName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase();
                  const ageSex = `${patient.age || ''}${patient.ageUnit || ''}/${patient.sex?.charAt(0) || ''}`;
                  const isReceived = item.displayStatus === 'received';
                  const isRejected = item.displayStatus === 'rejected';
                  return (
                    <TableRow key={item.id} hover
                      sx={{
                        '&:hover': { bgcolor: isDark ? 'rgba(13,148,136,0.04)' : '#F8FAFC' },
                        transition: 'background-color 0.1s ease',
                        ...(isRejected ? { bgcolor: isDark ? 'rgba(220,38,38,0.04)' : '#FEF2F2' } : {}),
                        ...(isReceived ? { bgcolor: isDark ? 'rgba(22,101,52,0.04)' : '#F0FDF4' } : {}),
                      }}>
                      <TableCell sx={cellSx}>
                        <Typography sx={{ fontSize: '0.6875rem', fontWeight: 500, color: theme.palette.text.secondary }}>{idx + 1}</Typography>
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
                            bgcolor: isReceived ? '#F0FDF4' : isRejected ? '#FEF2F2' : '#EFF6FF',
                            color: isReceived ? '#166534' : isRejected ? '#991B1B' : '#1E40AF',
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
                        {item.collectedAt ? (
                          <Box>
                            <Typography sx={{ fontSize: '0.6875rem', fontWeight: 500, fontFamily: 'monospace', color: theme.palette.text.primary }}>
                              {formatShortDate(item.collectedAt)}
                            </Typography>
                            <Typography sx={{ fontSize: '0.5625rem', color: theme.palette.text.disabled, fontFamily: 'monospace' }}>
                              {item.collectedBy ? `by ${item.collectedBy}` : ''}
                            </Typography>
                          </Box>
                        ) : (
                          <Typography sx={{ fontSize: '0.6875rem', color: theme.palette.text.disabled }}>—</Typography>
                        )}
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <StatusBadge status={item.displayStatus} />
                        {isRejected && (item as any).specimen?.rejectionReason && (
                          <Tooltip title={(item as any).specimen.rejectionReason} arrow>
                            <Typography sx={{ fontSize: '0.5625rem', color: '#DC2626', mt: 0.25, maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {`Reason: ${(item as any).specimen.rejectionReason}`}
                            </Typography>
                          </Tooltip>
                        )}
                      </TableCell>
                      <TableCell sx={{ ...cellSx, textAlign: 'right' }}>
                        <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                          {!isReceived && !isRejected ? (
                            <>
                              <Tooltip title="Receive in lab">
                                <Button size="small" variant="contained"
                                  onClick={() => handleReceive(item.id)}
                                  disabled={actionLoading === item.id}
                                  startIcon={actionLoading === item.id ? <CircularProgress size={12} sx={{ color: 'white' }} /> : <CheckCircleIcon sx={{ fontSize: 14 }} />}
                                  sx={{
                                    textTransform: 'none', fontWeight: 600, fontSize: '0.625rem', borderRadius: 1,
                                    px: 1, py: 0.25, minWidth: 65,
                                    bgcolor: '#0D9488', '&:hover': { bgcolor: '#0F766E' },
                                  }}>
                                  Receive
                                </Button>
                              </Tooltip>
                              <Tooltip title="Reject specimen">
                                <IconButton size="small" onClick={() => setRejectTarget(item.id)}
                                  sx={{ color: '#DC2626', '&:hover': { bgcolor: '#FEF2F2' } }}>
                                  <ErrorIcon sx={{ fontSize: 14 }} />
                                </IconButton>
                              </Tooltip>
                            </>
                          ) : (
                            <Tooltip title={isReceived ? 'Revert receive' : 'Revert rejection'}>
                              <IconButton size="small" onClick={() => setUndoTarget(item.id)}
                                disabled={actionLoading === item.id}
                                sx={{ color: theme.palette.text.secondary, '&:hover': { color: '#DC2626', bgcolor: '#FEF2F2' } }}>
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

      {/* ── Rejection Dialog ───────────────────────────────── */}
      <Dialog open={!!rejectTarget} onClose={() => { setRejectTarget(null); setRejectReason(''); }}
        slotProps={{ paper: { sx: { borderRadius: 3 } } }}>
        <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          Reject Specimen
          <IconButton size="small" onClick={() => { setRejectTarget(null); setRejectReason(''); }} sx={{ color: theme.palette.text.secondary }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ color: theme.palette.text.secondary, mb: 2 }}>
            Provide a reason for rejecting this specimen. Rejected specimens cannot be used for testing.
          </DialogContentText>
          <TextField
            autoFocus
            label="Rejection Reason"
            placeholder="e.g. Hemolyzed, Insufficient quantity, Wrong container..."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            fullWidth
            multiline
            minRows={2}
            size="small"
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5 } }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => { setRejectTarget(null); setRejectReason(''); }}
            sx={{ color: theme.palette.text.secondary, textTransform: 'none', fontWeight: 600 }}>Cancel</Button>
          <Button onClick={confirmReject} variant="contained" color="error"
            disabled={!rejectReason.trim()}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>Reject Specimen</Button>
        </DialogActions>
      </Dialog>

      {/* ── Undo Confirmation Dialog ───────────────────────── */}
      <Dialog open={!!undoTarget} onClose={() => setUndoTarget(null)}
        slotProps={{ paper: { sx: { borderRadius: 3 } } }}>
        <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          Revert Receive Status
          <IconButton size="small" onClick={() => setUndoTarget(null)} sx={{ color: theme.palette.text.secondary }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ color: theme.palette.text.secondary }}>
            Are you sure you want to revert this specimen's status back to <strong>Collected</strong>?
            This will clear any received/rejected timestamps.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setUndoTarget(null)} sx={{ color: theme.palette.text.secondary, textTransform: 'none', fontWeight: 600 }}>Cancel</Button>
          <Button onClick={confirmUndo} variant="contained" color="warning" sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>Confirm Revert</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
