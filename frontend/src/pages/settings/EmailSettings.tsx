import { useState, useEffect } from 'react';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import Chip from '@mui/material/Chip';
import { useTheme } from '@mui/material/styles';

import SendIcon from '@mui/icons-material/Send';
import EmailIcon from '@mui/icons-material/Email';
import VpnKeyIcon from '@mui/icons-material/VpnKey';
import ScienceIcon from '@mui/icons-material/Science';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import Switch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';
import SaveAltIcon from '@mui/icons-material/SaveAlt';

import { siteApi, emailApi } from '../../lib/api-settings';

interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password: string;
  fromEmail: string;
  fromName: string;
}

const DEFAULT_CONFIG: SmtpConfig = {
  host: '',
  port: 587,
  secure: false,
  username: '',
  password: '',
  fromEmail: '',
  fromName: '',
};

export default function EmailSettings() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const [config, setConfig] = useState<SmtpConfig>({ ...DEFAULT_CONFIG });
  const [loading, setLoading] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [saved, setSaved] = useState(false);
  const [testResult, setTestResult] = useState<{ status: 'success' | 'error' | null; message: string }>({ status: null, message: '' });
  const [testLoading, setTestLoading] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState('');
  const [savePdfCopies, setSavePdfCopies] = useState(false);

  // Load config from site_settings
  const loadConfig = async () => {
    setLoading(true);
    try {
      const { data: settings } = await siteApi.get();
      const raw = settings?.['smtp_config'];
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          setConfig({ ...DEFAULT_CONFIG, ...parsed });
        } catch {
          setConfig({ ...DEFAULT_CONFIG });
        }
      }
      // Load save_pdf_copies setting
      const saveVal = settings?.['save_sent_pdf_copies'];
      setSavePdfCopies(saveVal === '1' || saveVal === 'true');
    } catch {
      // No config saved yet
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadConfig(); }, []);

  const handleChange = (field: keyof SmtpConfig, value: any) => {
    setConfig(prev => ({ ...prev, [field]: value }));
    setSaved(false);
    setTestResult({ status: null, message: '' });
  };

  const handleTest = async () => {
    if (!config.host || !config.username || !config.password) {
      setTestResult({ status: 'error', message: 'Host, username, and password are required to test.' });
      return;
    }
    const recipient = testEmailTo.trim() || config.username;
    if (!recipient.includes('@')) {
      setTestResult({ status: 'error', message: 'Enter a valid recipient email address in the "Test Email To" field.' });
      return;
    }
    setTestLoading(true);
    setTestResult({ status: null, message: '' });

    try {
      // 1. Save config first
      await siteApi.update('smtp_config', JSON.stringify(config));
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
      // 2. Invalidate the cached transporter on the backend
      await emailApi.invalidateCache();
      // 3. Actually send a test email!
      const { data } = await emailApi.sendTest(recipient);
      if (data.success) {
        setTestResult({ status: 'success', message: data.message });
      } else {
        setTestResult({ status: 'error', message: data.message || 'Failed to send test email.' });
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to send test email.';
      setTestResult({ status: 'error', message: msg });
    } finally {
      setTestLoading(false);
    }
  };

  const portPresets = [
    { label: '587 (STARTTLS)', value: 587, secure: false },
    { label: '465 (SSL/TLS)', value: 465, secure: true },
    { label: '25 (Plain)', value: 25, secure: false },
  ];

  const inputSx = {
    '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.8125rem' },
    '& .MuiInputLabel-root': { fontSize: '0.8125rem' },
  };

  if (loading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress size={32} /></Box>;
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
        <Box sx={{ width: 36, height: 36, borderRadius: 1.5, bgcolor: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
          <EmailIcon sx={{ fontSize: 18 }} />
        </Box>
        <Box>
          <Typography sx={{ fontWeight: 700, fontSize: '0.9375rem' }}>Email / SMTP Configuration</Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Configure the SMTP server used to send lab reports and notifications via email
          </Typography>
        </Box>
      </Box>

      <Divider sx={{ mb: 2 }} />

      <Card variant="outlined" sx={{ borderRadius: 2, mb: 2 }}>
        <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
          <Typography sx={{ fontWeight: 700, fontSize: '0.8125rem', mb: 1.5, display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <SendIcon sx={{ fontSize: 16, color: '#2563EB' }} />
            SMTP Server
          </Typography>

          <Box sx={{ display: 'flex', gap: 1.5, mb: 1.5 }}>
            <TextField
              label="SMTP Host"
              value={config.host}
              onChange={e => handleChange('host', e.target.value)}
              placeholder="e.g. smtp.gmail.com"
              size="small"
              fullWidth
              sx={inputSx}
            />
            <TextField
              label="Port"
              type="number"
              value={config.port}
              onChange={e => handleChange('port', parseInt(e.target.value) || 587)}
              size="small"
              sx={{ ...inputSx, width: 120 }}
            />
          </Box>

          {/* Port presets */}
          <Box sx={{ display: 'flex', gap: 0.5, mb: 2 }}>
            {portPresets.map(p => (
              <Chip
                key={p.value}
                label={p.label}
                size="small"
                variant={config.port === p.value ? 'filled' : 'outlined'}
                onClick={() => { handleChange('port', p.value); handleChange('secure', p.secure); }}
                sx={{
                  height: 22, fontSize: '0.6rem', fontWeight: 600, cursor: 'pointer',
                  bgcolor: config.port === p.value ? '#2563EB' : undefined,
                  color: config.port === p.value ? '#fff' : undefined,
                }}
              />
            ))}
          </Box>

          <Box sx={{ display: 'flex', gap: 1.5, mb: 1.5 }}>
            <TextField
              label="Username"
              value={config.username}
              onChange={e => handleChange('username', e.target.value)}
              placeholder="e.g. lab@hospital.com"
              size="small"
              fullWidth
              sx={inputSx}
            />
            <TextField
              label="Password"
              type={showPassword ? 'text' : 'password'}
              value={config.password}
              onChange={e => handleChange('password', e.target.value)}
              placeholder="SMTP password or app password"
              size="small"
              fullWidth
              sx={inputSx}
              slotProps={{
                input: {
                  endAdornment: (
                    <Box
                      component="span"
                      onClick={() => setShowPassword(!showPassword)}
                      sx={{ cursor: 'pointer', display: 'flex', color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
                    >
                      {showPassword ? <VisibilityOffIcon sx={{ fontSize: 16 }} /> : <VisibilityIcon sx={{ fontSize: 16 }} />}
                    </Box>
                  ),
                },
              }}
            />
          </Box>
        </CardContent>
      </Card>

      <Card variant="outlined" sx={{ borderRadius: 2, mb: 2 }}>
        <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
          <Typography sx={{ fontWeight: 700, fontSize: '0.8125rem', mb: 1.5, display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <VpnKeyIcon sx={{ fontSize: 16, color: '#2563EB' }} />
            Sender Details
          </Typography>

          <Box sx={{ display: 'flex', gap: 1.5 }}>
            <TextField
              label="From Email"
              value={config.fromEmail}
              onChange={e => handleChange('fromEmail', e.target.value)}
              placeholder="e.g. reports@lab.com"
              size="small"
              fullWidth
              sx={inputSx}
              helperText="This address appears as the email sender"
            />
            <TextField
              label="From Name"
              value={config.fromName}
              onChange={e => handleChange('fromName', e.target.value)}
              placeholder="e.g. City Lab"
              size="small"
              fullWidth
              sx={inputSx}
              helperText="Display name for the sender"
            />
          </Box>
        </CardContent>
      </Card>

      {/* Test Email Recipient */}
      <Card variant="outlined" sx={{ borderRadius: 2, mb: 2 }}>
        <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
          <Typography sx={{ fontWeight: 700, fontSize: '0.8125rem', mb: 1, display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <ScienceIcon sx={{ fontSize: 16, color: '#2563EB' }} />
            Send Test Email
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1 }}>
            Enter a recipient email address to send a real test email and verify your SMTP configuration is working.
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <TextField
              label="Test Email To"
              value={testEmailTo}
              onChange={e => setTestEmailTo(e.target.value)}
              placeholder={config.username || 'recipient@example.com'}
              size="small"
              fullWidth
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.8125rem' } }}
            />
            <Button
              variant="contained"
              color="primary"
              startIcon={testLoading ? <CircularProgress size={14} color="inherit" /> : <SendIcon />}
              onClick={handleTest}
              disabled={testLoading || !config.host}
              sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.8125rem', minWidth: 140, height: 40 }}
            >
              {testLoading ? 'Sending...' : 'Send Test'}
            </Button>
          </Box>
          {saved && (
            <Chip
              icon={<CheckCircleIcon />}
              label="Config Saved"
              color="success"
              size="small"
              sx={{ fontWeight: 600, height: 22, mt: 1 }}
            />
          )}
        </CardContent>
      </Card>

      {/* Test result */}
      {testResult.status && (
        <Card variant="outlined" sx={{
          borderRadius: 2,
          bgcolor: testResult.status === 'success' ? (isDark ? '#064E3B' : '#F0FDF4') : (isDark ? '#7F1D1D' : '#FEF2F2'),
          borderColor: testResult.status === 'success' ? '#22C55E' : '#EF4444',
        }}>
          <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 }, display: 'flex', alignItems: 'center', gap: 1 }}>
            {testResult.status === 'success' ? (
              <CheckCircleIcon sx={{ fontSize: 18, color: '#22C55E' }} />
            ) : (
              <ErrorIcon sx={{ fontSize: 18, color: '#EF4444' }} />
            )}
            <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.8125rem' }}>
              {testResult.message}
            </Typography>
          </CardContent>
        </Card>
      )}

      {/* Save PDF Copies Toggle */}
      <Card variant="outlined" sx={{ borderRadius: 2, mb: 2 }}>
        <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <SaveAltIcon sx={{ fontSize: 16, color: '#2563EB' }} />
                Save PDF Copies
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
                When enabled, a copy of each sent PDF report will be saved to <code>uploads/reports/YYYY/MM/DD/</code>
              </Typography>
            </Box>
            <FormControlLabel
              control={
                <Switch
                  checked={savePdfCopies}
                  onChange={async (e) => {
                    const newVal = e.target.checked;
                    setSavePdfCopies(newVal);
                    try {
                      await siteApi.update('save_sent_pdf_copies', newVal ? '1' : '0');
                    } catch {
                      // Revert on failure
                      setSavePdfCopies(!newVal);
                    }
                  }}
                />
              }
              label=""
              sx={{ m: 0 }}
            />
          </Box>
        </CardContent>
      </Card>

      {/* Info box */}
      <Card variant="outlined" sx={{ borderRadius: 2, bgcolor: isDark ? '#1E3A5F10' : '#EFF6FF', borderColor: '#93C5FD' }}>
        <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Typography variant="caption" sx={{ fontWeight: 700, color: '#2563EB', fontSize: '0.625rem', textTransform: 'uppercase' }}>
            💡 How to get SMTP credentials
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25, fontSize: '0.75rem' }}>
            <strong>Gmail:</strong> Enable 2-Step Verification → Generate an App Password in Google Account → Security.
            Use that app password here (not your regular password).
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25, fontSize: '0.75rem' }}>
            <strong>Other providers:</strong> Use the SMTP settings provided by your email service (Host, Port, Username, Password).
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
}
