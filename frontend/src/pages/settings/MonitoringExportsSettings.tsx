import { useState, useCallback } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Chip from '@mui/material/Chip';
import Tooltip from '@mui/material/Tooltip';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import { useTheme } from '@mui/material/styles';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import TodayIcon from '@mui/icons-material/Today';
import DateRangeIcon from '@mui/icons-material/DateRange';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import api from '../../lib/api';

interface DatePreset {
  label: string;
  icon: React.ReactNode;
  getRange: () => { start: string; end: string };
  description: string;
  color: string;
}

const presets: DatePreset[] = [
  {
    label: 'Today',
    icon: <TodayIcon sx={{ fontSize: 18 }} />,
    getRange: () => {
      const now = new Date();
      return {
        start: toISODate(now),
        end: toISODate(now),
      };
    },
    description: 'Activity from the current day',
    color: '#2563EB',
  },
  {
    label: 'This Week',
    icon: <DateRangeIcon sx={{ fontSize: 18 }} />,
    getRange: () => {
      const now = new Date();
      const start = new Date(now);
      start.setDate(now.getDate() - now.getDay()); // Sunday
      return { start: toISODate(start), end: toISODate(now) };
    },
    description: 'Activity from this week (Sun–today)',
    color: '#0D9488',
  },
  {
    label: 'This Month',
    icon: <CalendarMonthIcon sx={{ fontSize: 18 }} />,
    getRange: () => {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { start: toISODate(start), end: toISODate(now) };
    },
    description: 'Activity from the current month',
    color: '#7C3AED',
  },
  {
    label: 'This Year',
    icon: <CalendarTodayIcon sx={{ fontSize: 18 }} />,
    getRange: () => {
      const now = new Date();
      const start = new Date(now.getFullYear(), 0, 1);
      return { start: toISODate(start), end: toISODate(now) };
    },
    description: 'All activity from this year',
    color: '#0891B2',
  },
  {
    label: 'All Time',
    icon: <UnfoldMoreIcon sx={{ fontSize: 18 }} />,
    getRange: () => ({ start: '', end: '' }),
    description: 'Complete history — no date filter',
    color: '#64748B',
  },
];

function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function buildQueryString(start: string, end: string): string {
  const params = new URLSearchParams();
  if (start) params.set('startDate', start);
  if (end) params.set('endDate', end);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

const API_PATH = '/monitoring-dashboard/csv';
const BROWSER_URL = '/api/monitoring-dashboard/csv';

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function MonitoringExportsSettings() {
  const theme = useTheme();
  const [downloading, setDownloading] = useState<string | null>(null);
  const [snackbar, setSnackbar] = useState<{ message: string; severity: 'success' | 'error' } | null>(null);

  const handleExport = useCallback(async (preset: DatePreset) => {
    setDownloading(preset.label);
    const { start, end } = preset.getRange();
    const qs = buildQueryString(start, end);

    try {
      // Use the axios path (no /api/ prefix — base URL already includes it)
      const response = await api.get(`${API_PATH}${qs}`, {
        responseType: 'blob',
        headers: { Accept: 'text/csv' },
      });

      // Create a download link and trigger it
      const blob = response.data as Blob;
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      const suffix = start && end ? `${start}_${end}` : 'all_time';
      link.download = `monitoring-dashboard-${suffix}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);

      setSnackbar({ message: `Downloaded: ${preset.label} report`, severity: 'success' });
    } catch (err: any) {
      // Fallback: open in new window with browser URL (includes /api/ prefix)
      window.open(`${BROWSER_URL}${qs}`, '_blank');
      setSnackbar({ message: `Opening ${preset.label} report in new tab`, severity: 'success' });
    } finally {
      setDownloading(null);
    }
  }, []);

  const sectionTitle = (text: string) => (
    <Typography sx={{ fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', color: theme.palette.text.secondary, mt: 2, mb: 0.75 }}>
      {text}
    </Typography>
  );

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Monitoring Dashboard Exports</Typography>
          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
            Download departmental performance reports as CSV files
          </Typography>
        </Box>
      </Box>

      {/* Pre-configured date range buttons */}
      <Card variant="outlined" sx={{ borderRadius: 2, mb: 2 }}>
        <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Typography sx={{ fontWeight: 600, fontSize: '0.8125rem', mb: 1.5 }}>
            Quick Export
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {presets.map((preset) => (
              <Tooltip key={preset.label} title={preset.description} arrow>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={downloading === preset.label ? undefined : preset.icon}
                  disabled={downloading === preset.label}
                  onClick={() => handleExport(preset)}
                  sx={{
                    textTransform: 'none',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    borderRadius: 1.5,
                    borderColor: theme.palette.divider,
                    color: preset.color,
                    '&:hover': {
                      borderColor: preset.color,
                      bgcolor: `${preset.color}08`,
                    },
                    minWidth: 110,
                  }}
                >
                  {downloading === preset.label ? 'Downloading...' : preset.label}
                </Button>
              </Tooltip>
            ))}
          </Box>

          <Box sx={{ mt: 1.5, display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
            {presets.map((preset) => {
              const { start, end } = preset.getRange();
              return (
                <Chip
                  key={preset.label}
                  label={preset.label}
                  size="small"
                  variant="outlined"
                  sx={{
                    fontSize: '0.6rem',
                    height: 18,
                    borderColor: 'transparent',
                    bgcolor: `${preset.color}12`,
                    color: preset.color,
                    fontWeight: 600,
                  }}
                />
              );
            })}
          </Box>
        </CardContent>
      </Card>

      {/* Report description cards */}
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
        {presets.map((preset) => {
          const { start, end } = preset.getRange();
          return (
            <Card
              key={preset.label}
              variant="outlined"
              sx={{
                flex: '1 1 180px',
                borderRadius: 2,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                '&:hover': {
                  borderColor: preset.color,
                  boxShadow: `0 2px 8px ${preset.color}15`,
                },
              }}
              onClick={() => handleExport(preset)}
            >
              <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
                  <Box sx={{ color: preset.color }}>{preset.icon}</Box>
                  <Typography sx={{ fontWeight: 700, fontSize: '0.8125rem', color: preset.color }}>
                    {preset.label}
                  </Typography>
                </Box>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary, display: 'block', mb: 0.5 }}>
                  {preset.description}
                </Typography>
                {start && (
                  <Typography sx={{ fontSize: '0.65rem', fontFamily: 'monospace', color: theme.palette.text.disabled }}>
                    {formatDate(start)}{end !== start ? ` — ${formatDate(end)}` : ''}
                  </Typography>
                )}
                {!start && (
                  <Typography sx={{ fontSize: '0.65rem', fontStyle: 'italic', color: theme.palette.text.disabled }}>
                    No date filter
                  </Typography>
                )}
                <Box sx={{ mt: 1 }}>
                  <Button
                    size="small"
                    variant="text"
                    startIcon={<FileDownloadIcon sx={{ fontSize: 14 }} />}
                    disabled={downloading === preset.label}
                    sx={{
                      textTransform: 'none',
                      fontSize: '0.7rem',
                      fontWeight: 600,
                      color: preset.color,
                      p: 0,
                      minWidth: 'auto',
                      '&:hover': { bgcolor: 'transparent', textDecoration: 'underline' },
                    }}
                  >
                    {downloading === preset.label ? 'Downloading...' : 'Download CSV'}
                  </Button>
                </Box>
              </CardContent>
            </Card>
          );
        })}
      </Box>

      <Divider sx={{ my: 2.5 }} />

      {/* Custom date range section */}
      <Typography sx={{ fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase', color: theme.palette.text.secondary, mb: 0.75 }}>
        API Endpoint
      </Typography>
      <Alert severity="info" variant="outlined" sx={{ fontSize: '0.75rem', borderRadius: 1.5 }}>
        <Typography sx={{ fontWeight: 600, fontSize: '0.75rem', mb: 0.5 }}>
          Direct API URL
        </Typography>
        <Typography sx={{ fontSize: '0.7rem', fontFamily: 'monospace', wordBreak: 'break-all', color: theme.palette.text.secondary }}>
          GET /api/monitoring-dashboard/csv?startDate=YYYY-MM-DD&amp;endDate=YYYY-MM-DD
        </Typography>
        <Typography variant="caption" sx={{ color: theme.palette.text.disabled, display: 'block', mt: 0.5 }}>
          Requires authentication via cookie or Bearer token. Parameters are optional — omit both for all-time data.
        </Typography>
      </Alert>

      <Snackbar
        open={!!snackbar}
        autoHideDuration={3000}
        onClose={() => setSnackbar(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        {snackbar ? (
          <Alert severity={snackbar.severity} variant="filled" sx={{ fontSize: '0.75rem' }}>
            {snackbar.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  );
}
