import { useState, useEffect } from 'react';
import { useTheme } from '@mui/material/styles';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Chip from '@mui/material/Chip';
import { counterApi } from '../../lib/api-settings';

function RefreshIcon({ sx }: { sx?: any }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', ...sx }}>
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
      </svg>
    </Box>
  );
}

function SaveIcon({ sx }: { sx?: any }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', ...sx }}>
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" />
      </svg>
    </Box>
  );
}

function CounterIcon({ sx }: { sx?: any }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', ...sx }}>
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <rect x="4" y="4" width="16" height="16" rx="2" /><path d="M9 8h6" /><path d="M9 12h6" /><path d="M9 16h4" />
      </svg>
    </Box>
  );
}

const fieldSx = {
  '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.8125rem', fontFamily: 'monospace', fontWeight: 600 },
  '& .MuiInputLabel-root': { fontSize: '0.75rem' },
  '& .MuiFormHelperText-root': { fontSize: '0.625rem', ml: 0 },
};

export default function CounterSettings() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [counters, setCounters] = useState<{ bill_no: number; lab_no: number }>({ bill_no: 100000, lab_no: 100000 });
  const [editBillNo, setEditBillNo] = useState('');
  const [editLabNo, setEditLabNo] = useState('');
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await counterApi.get();
      setCounters(data);
      setEditBillNo(String(data.bill_no));
      setEditLabNo(String(data.lab_no));
    } catch {
      setSnack({ msg: 'Failed to load counters', severity: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleSave = async (type: 'bill_no' | 'lab_no') => {
    const val = type === 'bill_no' ? parseInt(editBillNo) : parseInt(editLabNo);
    if (isNaN(val) || val < 1) {
      setSnack({ msg: `Please enter a valid positive number for ${type === 'bill_no' ? 'Bill No' : 'Lab No'}`, severity: 'error' });
      return;
    }
    setSaving(true);
    try {
      const body = type === 'bill_no' ? { bill_no: val } : { lab_no: val };
      const { data } = await counterApi.set(body);
      setSnack({ msg: data.message || `Counter updated successfully!`, severity: 'success' });
      await load();
    } catch {
      setSnack({ msg: 'Failed to update counter', severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const formatCounter = (value: number) => String(value).padStart(6, '0');

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1rem' }}>
            Counter Management
          </Typography>
          <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontSize: '0.75rem' }}>
            Set the starting values for auto-generated bill and lab numbers
          </Typography>
        </Box>
        <Button
          size="small"
          startIcon={<RefreshIcon />}
          onClick={load}
          disabled={loading}
          sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', borderRadius: 1.5 }}
        >
          Refresh
        </Button>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress size={32} />
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Header explanation */}
          <Alert severity="info" sx={{ borderRadius: 2, fontSize: '0.75rem', '& .MuiAlert-message': { fontSize: '0.75rem' } }}>
            The next bill or lab number will use <strong>Next Value</strong>. Current numbers in use will not be affected.
          </Alert>

          {/* Bill No Counter */}
          <Card variant="outlined" sx={{ borderRadius: 2.5, borderLeft: '4px solid', borderLeftColor: '#0D9488' }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                  <CounterIcon sx={{ color: '#0D9488', fontSize: 22 }} />
                  <Typography sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Bill Number</Typography>
                </Box>
                <Chip
                  label={`Current: BILL-${formatCounter(counters.bill_no)}`}
                  size="small"
                  sx={{ height: 22, fontSize: '0.625rem', fontWeight: 600, fontFamily: 'monospace', bgcolor: isDark ? '#1E293B' : '#F1F5F9' }}
                />
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1.5 }}>
                <TextField
                  label="Next Bill No Value"
                  size="small"
                  type="number"
                  value={editBillNo}
                  onChange={(e) => setEditBillNo(e.target.value)}
                  helperText={`Next bill will be: BILL-${formatCounter(parseInt(editBillNo) || 0)}`}
                  sx={{ flex: 1, maxWidth: 280, ...fieldSx }}
                  slotProps={{
                    input: {
                      sx: { fontSize: '0.8125rem', fontFamily: 'monospace' },
                    },
                  }}
                />
                <Button
                  variant="contained"
                  size="small"
                  startIcon={saving ? <CircularProgress size={14} sx={{ color: 'white' }} /> : <SaveIcon />}
                  onClick={() => handleSave('bill_no')}
                  disabled={saving || editBillNo === String(counters.bill_no)}
                  sx={{
                    textTransform: 'none', fontWeight: 600, fontSize: '0.75rem',
                    borderRadius: 1.5, px: 2,
                    bgcolor: '#0D9488', '&:hover': { bgcolor: '#0F766E' },
                    height: 40,
                  }}
                >
                  Save
                </Button>
              </Box>
            </CardContent>
          </Card>

          {/* Lab No Counter */}
          <Card variant="outlined" sx={{ borderRadius: 2.5, borderLeft: '4px solid', borderLeftColor: '#0891B2' }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                  <CounterIcon sx={{ color: '#0891B2', fontSize: 22 }} />
                  <Typography sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Lab Number</Typography>
                </Box>
                <Chip
                  label={`Current: ${formatCounter(counters.lab_no)}`}
                  size="small"
                  sx={{ height: 22, fontSize: '0.625rem', fontWeight: 600, fontFamily: 'monospace', bgcolor: isDark ? '#1E293B' : '#F1F5F9' }}
                />
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1.5 }}>
                <TextField
                  label="Next Lab No Value"
                  size="small"
                  type="number"
                  value={editLabNo}
                  onChange={(e) => setEditLabNo(e.target.value)}
                  helperText={`Next lab number will be: ${formatCounter(parseInt(editLabNo) || 0)}`}
                  sx={{ flex: 1, maxWidth: 280, ...fieldSx }}
                  slotProps={{
                    input: {
                      sx: { fontSize: '0.8125rem', fontFamily: 'monospace' },
                    },
                  }}
                />
                <Button
                  variant="contained"
                  size="small"
                  startIcon={saving ? <CircularProgress size={14} sx={{ color: 'white' }} /> : <SaveIcon />}
                  onClick={() => handleSave('lab_no')}
                  disabled={saving || editLabNo === String(counters.lab_no)}
                  sx={{
                    textTransform: 'none', fontWeight: 600, fontSize: '0.75rem',
                    borderRadius: 1.5, px: 2,
                    bgcolor: '#0891B2', '&:hover': { bgcolor: '#0E7490' },
                    height: 40,
                  }}
                >
                  Save
                </Button>
              </Box>
            </CardContent>
          </Card>

          {/* Info card */}
          <Card variant="outlined" sx={{ borderRadius: 2.5, bgcolor: isDark ? '#1E293B' : '#F8FAFC' }}>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontSize: '0.6875rem', display: 'block' }}>
                <strong>How it works:</strong> Every time a bill is created, the system automatically increments the bill counter.
                Similarly, when a sample is collected, the lab counter increments.
                Use this page to set the starting values if you want to synchronize with an external system or continue from a specific number.
                Changing these values only affects <em>future</em> numbers — existing records are not modified.
              </Typography>
            </CardContent>
          </Card>
        </Box>
      )}

      <Snackbar
        open={!!snack}
        autoHideDuration={4000}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snack?.severity || 'info'} sx={{ borderRadius: 2, fontWeight: 500, fontSize: '0.8125rem' }}>
          {snack?.msg}
        </Alert>
      </Snackbar>
    </Box>
  );
}
