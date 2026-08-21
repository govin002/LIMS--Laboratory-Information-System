import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Card from '@mui/material/Card';
import CardHeader from '@mui/material/CardHeader';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { useTheme } from '@mui/material/styles';
import RefreshIcon from '@mui/icons-material/Refresh';
import GroupIcon from '@mui/icons-material/Group';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import BiotechIcon from '@mui/icons-material/Biotech';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import PersonAddAlt1Icon from '@mui/icons-material/PersonAddAlt1';
import PointOfSaleIcon from '@mui/icons-material/PointOfSale';
import NepaliDatePicker from '../components/NepaliDatePicker';

import { getDashboardStats } from '../lib/api';
import { formatNPR, bsToAdDate, adToBsDate } from '../lib/utils';
import type { DashboardStats } from '../types';

function StatCard({ label, value, icon, color }: { label: string; value: string | number; icon: React.ReactNode; color: string }) {
  const theme = useTheme();
  return (
    <Card sx={{ height: '100%', bgcolor: theme.palette.background.paper, transition: 'all 0.15s', '&:hover': { boxShadow: theme.palette.mode === 'dark' ? '0 4px 16px rgba(0,0,0,0.3)' : '0 4px 16px rgba(0,0,0,0.08)' } }}>
      <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2.5, '&:last-child': { pb: 2.5 }, minHeight: 104 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.6875rem' }}>{label}</Typography>
          <Typography sx={{ fontWeight: 800, color: theme.palette.text.primary, fontSize: { xs: '1.25rem', md: '1.75rem' }, lineHeight: 1.1, mt: 0.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</Typography>
        </Box>
        <Box sx={{ width: 48, height: 48, borderRadius: 2, background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          {icon}
        </Box>
      </CardContent>
    </Card>
  );
}

function PendingReportsCard({ count, onOpen }: { count: number; onOpen: () => void }) {
  const theme = useTheme();
  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: theme.palette.background.paper }}>
      <CardHeader
        title="Pending Reports"
        subheader="Awaiting verification & authorization"
        action={
          <Box sx={{ width: 44, height: 44, borderRadius: 2, background: 'linear-gradient(135deg, #8B5CF6, #A78BFA)', display: 'flex', alignItems: 'center', justifyContent: 'center', mr: 1 }}>
            <FactCheckIcon sx={{ color: '#FFFFFF', fontSize: 24 }} />
          </Box>
        }
      />
      <CardContent sx={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 1.5, '&:last-child': { pb: 2.5 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Typography sx={{ fontSize: '2.5rem', fontWeight: 800, lineHeight: 1, color: theme.palette.text.primary }}>{count}</Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary, maxWidth: 220 }}>
            reports in the queue right now — verify and authorize to keep reporting on schedule.
          </Typography>
        </Box>
        <Box sx={{ flex: 1 }} />
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button variant="contained" startIcon={<FactCheckIcon sx={{ fontSize: 18 }} />} onClick={onOpen}>
            Open Result Queue
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}

function QuickActionsCard({ onNavigate }: { onNavigate: (path: string) => void }) {
  const theme = useTheme();
  const actions = [
    { label: 'New Registration', path: '/registration', icon: <PersonAddAlt1Icon fontSize="inherit" />, color: '#2563EB' },
    { label: 'New Bill', path: '/billing', icon: <PointOfSaleIcon fontSize="inherit" />, color: '#0D9488' },
    { label: 'Collect Samples', path: '/samples', icon: <BiotechIcon fontSize="inherit" />, color: '#16A34A' },
    { label: 'Enter Results', path: '/results', icon: <FactCheckIcon fontSize="inherit" />, color: '#8B5CF6' },
  ];
  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: theme.palette.background.paper }}>
      <CardHeader
        title="Quick Actions"
        subheader="Jump straight into the work"
        action={
          <Box sx={{ width: 44, height: 44, borderRadius: 2, background: 'linear-gradient(135deg, #0D9488, #14B8A6)', display: 'flex', alignItems: 'center', justifyContent: 'center', mr: 1 }}>
            <ReceiptLongIcon sx={{ color: '#FFFFFF', fontSize: 24 }} />
          </Box>
        }
      />
      <CardContent sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, flex: 1, alignContent: 'start', '&:last-child': { pb: 2.5 } }}>
        {actions.map((a) => (
          <Button
            key={a.path}
            onClick={() => onNavigate(a.path)}
            variant="outlined"
            fullWidth
            sx={{
              height: 72,
              flexDirection: 'column',
              gap: 0.75,
              borderColor: theme.palette.divider,
              borderRadius: 2,
              bgcolor: theme.palette.background.paper,
              '&:hover': { borderColor: a.color, bgcolor: `${a.color}0D` },
              transition: 'all 0.15s ease',
            }}
          >
            <Box sx={{ width: 34, height: 34, borderRadius: 1.5, background: `${a.color}14`, color: a.color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {a.icon}
            </Box>
            <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: theme.palette.text.primary, lineHeight: 1.2 }}>{a.label}</Typography>
          </Button>
        ))}
      </CardContent>
    </Card>
  );
}

export function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Default view = today (same as the Patient List) — pickers are pre-filled
  // with today's BS date, so the scope is always visible.
  const todayBS = useMemo(() => adToBsDate(new Date()) || '', []);
  const [startDate, setStartDate] = useState(todayBS); // BS date string
  const [endDate, setEndDate] = useState(todayBS);     // BS date string
  const theme = useTheme();
  const navigate = useNavigate();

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
    } catch (err) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      setError(apiErr?.response?.data?.message || (err instanceof Error ? err.message : 'Failed to load dashboard'));
    } finally {
      setLoading(false);
    }
  };

  const handleDateFilter = () => {
    loadStats(startDate, endDate);
  };

  // Reset the range back to today's default.
  const resetToToday = () => {
    setStartDate(todayBS);
    setEndDate(todayBS);
    loadStats(todayBS, todayBS);
  };

  const isDefaultToday = startDate === todayBS && endDate === todayBS;

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}><CircularProgress /></Box>;

  if (error) return (
    <Box sx={{ textAlign: 'center', py: 10 }}>
      <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>
      <Button variant="contained" onClick={() => loadStats()}>Retry</Button>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minHeight: 0 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.text.primary }}>Dashboard</Typography>
        <Box sx={{ display: 'flex', gap: 0.75, alignItems: 'center', flexWrap: 'wrap' }}>
          <NepaliDatePicker
            label="From (BS)"
            value={startDate}
            onChange={setStartDate}
            size="small"
          />
          <NepaliDatePicker
            label="To (BS)"
            value={endDate}
            onChange={setEndDate}
            size="small"
          />
          <Button variant="contained" size="small" onClick={handleDateFilter} sx={{ fontSize: '0.75rem', borderRadius: 1.5, textTransform: 'none', fontWeight: 600, px: 1.5 }}>Apply</Button>
          {!isDefaultToday && (
            <Button variant="text" size="small" color="error" onClick={resetToToday} sx={{ fontSize: '0.75rem', textTransform: 'none', fontWeight: 600 }}>Reset</Button>
          )}
          <Button variant="outlined" size="small" onClick={() => loadStats(startDate, endDate)} startIcon={<RefreshIcon />} sx={{ fontSize: '0.75rem', borderRadius: 1.5, textTransform: 'none', fontWeight: 600, px: 1.5 }}>Refresh</Button>
        </Box>
      </Box>

      {/* KPI stat cards — stretch to fill available width */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(3, 1fr)', xl: 'repeat(5, 1fr)' }, gap: 1.5 }}>
        <StatCard label="Patients Today" value={stats?.totalPatients ?? 0} icon={<GroupIcon sx={{ color: 'white', fontSize: 28 }} />} color="linear-gradient(135deg, #3B82F6, #60A5FA)" />
        <StatCard label="Visits Today" value={stats?.totalVisits ?? 0} icon={<ReceiptLongIcon sx={{ color: 'white', fontSize: 28 }} />} color="linear-gradient(135deg, #0D9488, #14B8A6)" />
        <StatCard label="Samples Today" value={stats?.samplesToday ?? 0} icon={<BiotechIcon sx={{ color: 'white', fontSize: 28 }} />} color="linear-gradient(135deg, #22C55E, #4ADE80)" />
        <StatCard label="Revenue Today" value={formatNPR(stats?.revenueToday ?? 0)} icon={<AttachMoneyIcon sx={{ color: 'white', fontSize: 28 }} />} color="linear-gradient(135deg, #F59E0B, #FBBF24)" />
        <StatCard label="Pending Reports" value={stats?.pendingReports ?? 0} icon={<FactCheckIcon sx={{ color: 'white', fontSize: 28 }} />} color="linear-gradient(135deg, #8B5CF6, #A78BFA)" />
      </Box>

      {/* Secondary row — fills the remaining viewport height with actionable content */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.4fr 1fr' }, gap: 1.5, flex: 1, minHeight: 0, alignItems: 'stretch', alignContent: 'stretch' }}>
        <PendingReportsCard count={stats?.pendingReports ?? 0} onOpen={() => navigate('/results')} />
        <QuickActionsCard onNavigate={navigate} />
      </Box>
    </Box>
  );
}
