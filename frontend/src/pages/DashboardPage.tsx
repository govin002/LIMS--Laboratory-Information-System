import { useState, useEffect } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { useTheme } from '@mui/material/styles';
import RefreshIcon from '@mui/icons-material/Refresh';
import PeopleIcon from '@mui/icons-material/People';
import ReceiptIcon from '@mui/icons-material/Receipt';
import ScienceIcon from '@mui/icons-material/Science';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import AssignmentIcon from '@mui/icons-material/Assignment';
import NepaliDatePicker from '../components/NepaliDatePicker';

import { getDashboardStats } from '../lib/api';
import { useAuthStore } from '../stores/auth-store';
import { formatNPR, bsToAdDate } from '../lib/utils';
import type { DashboardStats } from '../types';

function StatCard({ label, value, icon, color }: { label: string; value: string | number; icon: React.ReactNode; color: string }) {
  const theme = useTheme();
  return (
    <Card sx={{ bgcolor: theme.palette.background.paper, transition: 'all 0.15s', '&:hover': { boxShadow: theme.palette.mode === 'dark' ? '0 4px 16px rgba(0,0,0,0.3)' : '0 4px 16px rgba(0,0,0,0.08)' } }}>
      <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, '&:last-child': { pb: 1.5 } }}>
        <Box>
          <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.625rem' }}>{label}</Typography>
          <Typography variant="h5" sx={{ fontWeight: 800, color: theme.palette.text.primary, lineHeight: 1.2, mt: 0.25 }}>{value}</Typography>
        </Box>
        <Box sx={{ width: 36, height: 36, borderRadius: 1.5, background: color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {icon}
        </Box>
      </CardContent>
    </Card>
  );
}

export function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(''); // BS date string
  const [endDate, setEndDate] = useState('');     // BS date string
  const theme = useTheme();
  const { user } = useAuthStore();

  useEffect(() => { loadStats(); }, []);

  const loadStats = async (from?: string, to?: string) => {
    try {
      setLoading(true);
      setError(null);
      const data = await getDashboardStats(
        from ? bsToAdDate(from) : undefined,
        to ? bsToAdDate(to) : undefined
      );
      setStats(data);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  const handleDateFilter = () => {
    loadStats(startDate, endDate);
  };

  const clearFilters = () => {
    setStartDate('');
    setEndDate('');
    loadStats();
  };

  const hasDateFilter = !!startDate || !!endDate;

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}><CircularProgress /></Box>;

  if (error) return (
    <Box sx={{ textAlign: 'center', py: 10 }}>
      <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>
      <Button variant="contained" onClick={loadStats}>Retry</Button>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.text.primary }}>Dashboard</Typography>
        <Box sx={{ display: 'flex', gap: 0.75, alignItems: 'center' }}>
          <NepaliDatePicker
            label="From (BS)"
            value={startDate}
            onChange={setStartDate}
            size="small"
            sx={{ minWidth: 120 }}
          />
          <NepaliDatePicker
            label="To (BS)"
            value={endDate}
            onChange={setEndDate}
            size="small"
            sx={{ minWidth: 120 }}
          />
          <Button variant="contained" size="small" onClick={handleDateFilter} sx={{ fontSize: '0.75rem', borderRadius: 1.5, textTransform: 'none', fontWeight: 600, px: 1.5 }}>Apply</Button>
          {hasDateFilter && (
            <Button variant="text" size="small" color="error" onClick={clearFilters} sx={{ fontSize: '0.75rem', textTransform: 'none', fontWeight: 600 }}>Clear</Button>
          )}
          <Button variant="outlined" size="small" onClick={() => loadStats()} startIcon={<RefreshIcon />} sx={{ fontSize: '0.75rem', borderRadius: 1.5, textTransform: 'none', fontWeight: 600, px: 1.5 }}>Refresh</Button>
        </Box>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(3, 1fr)', xl: 'repeat(5, 1fr)' }, gap: 1.5 }}>
        <StatCard label="Total Patients" value={stats?.totalPatients ?? 0} icon={<PeopleIcon sx={{ color: 'white', fontSize: 24 }} />} color="linear-gradient(135deg, #1E3A5F, #2E5A8A)" />
        <StatCard label="Total Visits" value={stats?.totalVisits ?? 0} icon={<ReceiptIcon sx={{ color: 'white', fontSize: 24 }} />} color="linear-gradient(135deg, #0D9488, #14B8A6)" />
        <StatCard label="Samples Today" value={stats?.samplesToday ?? 0} icon={<ScienceIcon sx={{ color: 'white', fontSize: 24 }} />} color="linear-gradient(135deg, #22C55E, #4ADE80)" />
        <StatCard label="Revenue Today" value={formatNPR(stats?.revenueToday ?? 0)} icon={<AttachMoneyIcon sx={{ color: 'white', fontSize: 24 }} />} color="linear-gradient(135deg, #F59E0B, #FBBF24)" />
        <StatCard label="Pending Reports" value={stats?.pendingReports ?? 0} icon={<AssignmentIcon sx={{ color: 'white', fontSize: 24 }} />} color="linear-gradient(135deg, #8B5CF6, #A78BFA)" />
      </Box>
    </Box>
  );
}