import { useState, useEffect } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Snackbar from '@mui/material/Snackbar';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Button from '@mui/material/Button';
import { useTheme } from '@mui/material/styles';
import RefreshIcon from '@mui/icons-material/Refresh';
import NepaliDatePicker from '../components/NepaliDatePicker';
import { getCancelledItems } from '../lib/api';
import { formatShortDate, formatNPR, bsToAdDate } from '../lib/utils';
import type { CancelledItem } from '../types';

export function CancelledItemsPage() {
  const theme = useTheme();
  const [items, setItems] = useState<CancelledItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [startDate, setStartDate] = useState(''); // BS date string
  const [endDate, setEndDate] = useState('');     // BS date string

  useEffect(() => { loadData(); }, []);

  const loadData = async (from?: string, to?: string) => {
    try {
      setLoading(true);
      const data = await getCancelledItems(
        from ? bsToAdDate(from) : undefined,
        to ? bsToAdDate(to) : undefined
      );
      if (import.meta.env.DEV) console.log('[CancelledItems] API response:', data);
      if (!Array.isArray(data)) {
        console.error('[CancelledItems] Expected array, got:', typeof data, data);
        setItems([]);
        setError('Unexpected response format from server');
      } else {
        setItems(data);
        setError('');
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to load cancelled items';
      console.error('[CancelledItems] Load error:', err);
      setError(msg);
    }
    finally { setLoading(false); }
  };

  const handleFilter = () => loadData(startDate, endDate);

  const clearFilters = () => {
    setStartDate('');
    setEndDate('');
    loadData();
  };

  const hasDateFilter = !!startDate || !!endDate;

  const totalRefunded = items.reduce((s, i) => s + i.totalRefund, 0);
  const totalLost = items.reduce((s, i) => s + i.netAmount, 0);

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.text.primary }}>Cancelled Items</Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary, mt: 0.5 }}>Tests that have been cancelled with refund information</Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          <NepaliDatePicker
            label="From (BS)"
            value={startDate}
            onChange={setStartDate}
            size="small"
            sx={{ minWidth: 140 }}
          />
          <NepaliDatePicker
            label="To (BS)"
            value={endDate}
            onChange={setEndDate}
            size="small"
            sx={{ minWidth: 140 }}
          />
          <Button variant="contained" size="small" onClick={handleFilter}>Apply</Button>
          {hasDateFilter && (
            <Button variant="text" size="small" color="error" onClick={clearFilters}>Clear</Button>
          )}
          <Button variant="outlined" size="small" onClick={() => loadData()} startIcon={<RefreshIcon />}>Refresh</Button>
        </Box>
      </Box>

      <Card>
        <CardContent sx={{ p: 0, '&:last-child': { pb: 0 } }}>
          <Box sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: theme.palette.divider, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="subtitle2">All Cancelled Items</Typography>
            <Typography variant="caption" sx={{ color: theme.palette.text.disabled }}>{items.length} items</Typography>
          </Box>
          {items.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6 }}><Typography variant="body2" sx={{ color: theme.palette.text.disabled }}>No cancelled items found.</Typography></Box>
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Patient</TableCell>
                    <TableCell>Test</TableCell>
                    <TableCell>Amount</TableCell>
                    <TableCell>Reason</TableCell>
                    <TableCell>Cancelled By</TableCell>
                    <TableCell>Refund</TableCell>
                    <TableCell>Date</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id} hover>
                      <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{item.patientName}</Typography><Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>{item.billNo}</Typography></TableCell>
                      <TableCell><Typography variant="body2">{item.test.name}</Typography></TableCell>
                      <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{formatNPR(item.netAmount)}</Typography></TableCell>
                      <TableCell><Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>{item.reason || '-'}</Typography></TableCell>
                      <TableCell><Typography variant="body2">{item.cancelledBy}</Typography></TableCell>
                      <TableCell>{item.totalRefund > 0 ? <Chip label={formatNPR(item.totalRefund)} size="small" color="error" variant="outlined" sx={{ borderRadius: 1, fontWeight: 600 }} /> : <Typography variant="body2" sx={{ color: theme.palette.text.disabled }}>No refund</Typography>}</TableCell>
                      <TableCell><Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>{formatShortDate(item.cancelledAt)}</Typography></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      {/* Error Snackbar */}
      <Snackbar
        open={!!error}
        autoHideDuration={5000}
        onClose={() => setError('')}
        message={error || ''}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        slotProps={{ content: { sx: { bgcolor: theme.palette.error.main, borderRadius: 2, fontWeight: 500 } } }}
      />

      {items.length > 0 && (
        <Card>
          <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: theme.palette.text.primary, mb: 1.5 }}>Summary</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2 }}>
              <Box>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Total Cancelled</Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.text.primary }}>{items.length}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Total Refunded</Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.error.main }}>{formatNPR(totalRefunded)}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Total Amount Lost</Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.text.primary }}>{formatNPR(totalLost)}</Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
