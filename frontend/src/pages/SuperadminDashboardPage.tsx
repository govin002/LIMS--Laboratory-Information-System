import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import RefreshIcon from '@mui/icons-material/Refresh';
import BusinessIcon from '@mui/icons-material/Business';
import CloudDoneIcon from '@mui/icons-material/CloudDone';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import PersonIcon from '@mui/icons-material/Person';
import { useAuthStore } from '../stores/auth-store';
import { superadminApi } from '../lib/api-settings';

const PLATFORM_COLORS: Record<string, { label: string; color: string; bg: string }> = {
  cloud: { label: 'Cloud (SaaS)', color: '#059669', bg: '#ECFDF5' },
  self_hosted: { label: 'Self-hosted (server)', color: '#b91c1c', bg: '#FEF2F2' },
};

export function SuperadminDashboardPage() {
  const navigate = useNavigate();
  const { isAuthenticated, logout, user } = useAuthStore();

  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/superadmin/login', { replace: true });
      return;
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, navigate]);

  async function load() {
    setLoading(true);
    setMsg(null);
    try {
      const data = await superadminApi.summary();
      setSummary(data);
    } catch (e: any) {
      setMsg(e?.response?.data?.message || e.message || 'Failed to load.');
    } finally {
      setLoading(false);
    }
  }

  const totalClients = summary?.totalClients ?? 0;
  const activeClients = summary?.activeClients ?? 0;
  const cloud = summary?.cloudClients ?? 0;
  const selfHosted = summary?.selfHostedClients ?? 0;
  const clients = summary?.clients ?? [];

  const byPlatform = useMemo(() => {
    const map = { cloud: 0, self_hosted: 0, other: 0 };
    clients.forEach((c: any) => {
      const key = c.platform || 'self_hosted';
      if (key === 'cloud') map.cloud++;
      else if (key === 'self_hosted') map.self_hosted++;
      else map.other++;
    });
    return map;
  }, [clients]);

  return (
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', p: 3 }}>
      {/* Top bar */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          mb: 3,
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800, color: '#13294B' }}>
            Superadmin Dashboard
          </Typography>
          <Typography variant="body2" sx={{ color: 'rgba(0,0,0,0.55)' }}>
            {user?.name || 'Superadmin'} · {Object.values(user?.roles || []).join(', ')}
          </Typography>
        </Box>
        <Button
          variant="outlined"
          size="small"
          onClick={load}
          startIcon={<RefreshIcon />}
          disabled={loading}
          sx={{ borderColor: 'rgba(255,255,255,0.3)', color: '#fff', '&:hover': { borderColor: '#fff', backgroundColor: 'rgba(255,255,255,0.08)' } }}
        >
          Refresh
        </Button>
      </Box>

      {/* KPI cards */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' },
          gap: 2,
          mb: 3,
        }}
      >
        <KpiCard
          label="Total Clients"
          value={totalClients}
          icon={<BusinessIcon />}
          color="linear-gradient(135deg, #6366f1, #8b5cf6)"
        />
        <KpiCard
          label="Active Clients"
          value={activeClients}
          icon={<PersonIcon />}
          color="linear-gradient(135deg, #059669, #10b981)"
        />
        <KpiCard
          label="Cloud (SaaS)"
          value={cloud}
          icon={<CloudDoneIcon />}
          color="linear-gradient(135deg, #2563eb, #3b82f6)"
        />
        <KpiCard
          label="Self-hosted (Server)"
          value={selfHosted}
          icon={<CloudOffIcon />}
          color="linear-gradient(135deg, #dc2626, #ef4444)"
        />
      </Box>

      {/* Active clients list */}
      <Card
        sx={{
          borderRadius: 3,
          overflow: 'hidden',
          boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <CardContent sx={{ p: 3 }}>
          <Box
            sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}
          >
            <Typography variant="h6" sx={{ fontWeight: 800, color: '#13294B' }}>
              Active Clients
            </Typography>
            <Button size="small" variant="text" onClick={load} sx={{ color: '#fff', '&:hover': { color: '#fff' } }}>
              <RefreshIcon />
            </Button>
          </Box>

          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress />
            </Box>
          ) : msg ? (
            <Typography color="error">{msg}</Typography>
          ) : clients.length === 0 ? (
            <Typography color="text.secondary">No active clients yet.</Typography>
          ) : (
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 0.5,
              }}
            >
              {clients.map((c: any) => (
                <Box
                  key={c.id}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2,
                    p: 1.5,
                    borderRadius: 2,
                    backgroundColor: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.08)',
                  }}
                >
                  <Box
                    sx={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      flexShrink: 0,
                      background: c.isCloud
                        ? 'linear-gradient(135deg, #2563eb, #3b82f6)'
                        : 'linear-gradient(135deg, #dc2626, #ef4444)',
                    }}
                  />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700, color: '#fff', noWrap: true }}>
                      {c.name}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.55)', noWrap: true }}>
                      {c.code} · {c.platform || 'self_hosted'} · {c.activeClients} active
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    label={c.isCloud ? 'Cloud' : 'Self-hosted'}
                    size="small"
                    sx={{
                      fontSize: '0.65rem',
                      fontWeight: 700,
                      color: '#fff',
                      backgroundColor: c.isCloud
                        ? 'rgba(5,150,105,0.25)'
                        : 'rgba(220,38,38,0.25)',
                    }}
                  />
                </Box>
              ))}
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Platform breakdown */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' },
          gap: 2,
          mb: 3,
        }}
      >
        <PlatformCard
          label="Cloud (SaaS)"
          count={byPlatform.cloud}
          total={totalClients}
          color="#2563eb"
          icon={<CloudDoneIcon />}
        />
        <PlatformCard
          label="Self-hosted (Server)"
          count={byPlatform.self_hosted}
          total={totalClients}
          color="#dc2626"
          icon={<CloudOffIcon />}
        />
      </Box>
    </Box>
  );
}

function KpiCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <Card
      sx={{
        borderRadius: 3,
        overflow: 'hidden',
        backgroundColor: 'rgba(255,255,255,0.05)',
        border: '1px solid rgba(255,255,255,0.08)',
        boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
      }}
    >
      <CardContent sx={{ p: 2.5 }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          <Box>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', mb: 0.5 }}>
              {label}
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, color: '#fff', lineHeight: 1.1 }}>
              {value}
            </Typography>
          </Box>
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: 2,
              background: color,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {icon}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

function PlatformCard({
  label,
  count,
  total,
  color,
  icon,
}: {
  label: string;
  count: number;
  total: number;
  color: string;
  icon: React.ReactNode;
}) {
  return (
    <Card
      sx={{
        borderRadius: 3,
        overflow: 'hidden',
        backgroundColor: 'rgba(255,255,255,0.05)',
        border: '1px solid rgba(255,255,255,0.08)',
        boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
      }}
    >
      <CardContent sx={{ p: 2.5, textAlign: 'center' }}>
        <Box sx={{ width: 44, height: 44, borderRadius: '50%', background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 1.5 }}>
          {icon}
        </Box>
        <Typography variant="h3" sx={{ fontWeight: 800, color: '#fff' }}>
          {count}
        </Typography>
        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', display: 'block', mt: 0.5 }}>
          {label}
        </Typography>
        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.35)', display: 'block' }}>
          {total === 0 ? 0 : `${((count / total) * 100).toFixed(0)}% of all clients`}
        </Typography>
      </CardContent>
    </Card>
  );
}
