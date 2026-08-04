import { useState, useEffect, useCallback } from 'react';
import { useTheme } from '@mui/material/styles';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Divider from '@mui/material/Divider';
import Chip from '@mui/material/Chip';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import CircularProgress from '@mui/material/CircularProgress';
import Switch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Tooltip from '@mui/material/Tooltip';
import IconButton from '@mui/material/IconButton';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import RefreshIcon from '@mui/icons-material/Refresh';
import DeleteIcon from '@mui/icons-material/Delete';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import SaveIcon from '@mui/icons-material/Save';
import api from '../../lib/api';

interface ApiConfig {
  url: string;
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT';
  timeout: number;
  auth: {
    type: 'none' | 'bearer' | 'basic' | 'oauth2';
    bearerToken?: string;
    basicUsername?: string;
    basicPassword?: string;
    oauth2TokenUrl?: string;
    oauth2ClientId?: string;
    oauth2ClientSecret?: string;
  };
  headers?: Record<string, string>;
  resultFieldMapping?: Record<string, string>;
  orderFieldMapping?: Record<string, string>;
  successCodes?: number[];
  successResponseField?: string;
  successResponseValue?: string;
  schedule?: {
    enabled: boolean;
    intervalMinutes: number;
  };
  isActive: boolean;
}

const defaultResultConfig: ApiConfig = {
  url: '',
  endpoint: '/api/lab-results',
  method: 'POST',
  timeout: 30000,
  auth: { type: 'none' },
  successCodes: [200, 201, 202],
  isActive: false,
  schedule: { enabled: false, intervalMinutes: 5 },
  resultFieldMapping: {
    analyzer_id: 'analyzer_id',
    barcode_no: 'barcode_no',
    analyte_code: 'analyte_code',
    result: 'result',
    parameter_name: 'parameter_name',
    unit: 'unit',
    flag: 'flag',
    refrange: 'refrange',
    analyzer_order_id: 'analyzer_order_id',
    result_received_at: 'result_received_at',
  },
};

const defaultWorkOrderConfig: ApiConfig = {
  url: '',
  endpoint: '/api/work-orders?analyzer_id={analyzer_id}',
  method: 'GET',
  timeout: 30000,
  auth: { type: 'none' },
  successCodes: [200],
  isActive: false,
  schedule: { enabled: false, intervalMinutes: 5 },
  orderFieldMapping: {
    barcode_no: 'barcode_no',
    uhid: 'uhid',
    patient_name: 'patient_name',
    gender: 'gender',
    dob_ad: 'dob_ad',
    orders_array: 'orders',
    analytes_array: 'analytes',
    analyzer_id: 'analyzer_id',
    analyte_code: 'analyte_code',
    analyzer_order_id: 'analyzer_order_id',
    parameter_name: 'parameter_name',
    specimen_type: 'specimen_type',
  },
};

export default function ApiIntegrationSettings() {
  const theme = useTheme();
  const [tab, setTab] = useState(0);

  // Config state
  const [resultConfig, setResultConfig] = useState<ApiConfig>(defaultResultConfig);
  const [workOrderConfig, setWorkOrderConfig] = useState<ApiConfig>(defaultWorkOrderConfig);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [testLoading, setTestLoading] = useState(false);

  // Logs
  const [logs, setLogs] = useState<any[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logTab, setLogTab] = useState(0);

  // Snackbar
  const [snackbar, setSnackbar] = useState<{ message: string; severity: 'success' | 'error' } | null>(null);

  const loadConfigs = useCallback(async () => {
    setLoading(true);
    try {
      const [resResult, resWork] = await Promise.all([
        api.get('/api-integration/result'),
        api.get('/api-integration/workOrder'),
      ]);
      if (resResult.data) setResultConfig(resResult.data);
      if (resWork.data) setWorkOrderConfig(resWork.data);
    } catch { /* use defaults */ }
    finally { setLoading(false); }
  }, []);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const { data } = await api.get('/api-integration/logs?limit=100');
      setLogs(data.logs || []);
    } catch { /* ignore */ }
    finally { setLogsLoading(false); }
  }, []);

  useEffect(() => { loadConfigs(); }, [loadConfigs]);

  const handleSave = async (key: 'result' | 'workOrder', config: ApiConfig) => {
    setSaving(true);
    try {
      await api.patch(`/api-integration/${key}`, config);
      setSnackbar({ message: 'Configuration saved', severity: 'success' });
    } catch (err: any) {
      setSnackbar({ message: err.response?.data?.message || 'Failed to save', severity: 'error' });
    } finally { setSaving(false); }
  };

  const handleTest = async (key: 'result' | 'workOrder', config: ApiConfig) => {
    setTestLoading(true);
    setTestResult(null);
    try {
      const endpoint = key === 'result' ? '/api-integration/test/result' : '/api-integration/test/work-order';
      const { data } = await api.post(endpoint, config);
      setTestResult(data);
      setSnackbar({
        message: data.success ? 'Test succeeded!' : `Test failed: ${data.error || 'Unknown'}`,
        severity: data.success ? 'success' : 'error',
      });
    } catch (err: any) {
      setTestResult({ success: false, error: err.message });
      setSnackbar({ message: 'Test request failed', severity: 'error' });
    } finally { setTestLoading(false); }
  };

  const handleClearLogs = async () => {
    try {
      await api.delete('/api-integration/logs');
      setLogs([]);
      setSnackbar({ message: 'Logs cleared', severity: 'success' });
    } catch { /* ignore */ }
  };

  const currentConfig = tab === 0 ? resultConfig : workOrderConfig;
  const setCurrentConfig = tab === 0 ? setResultConfig : setWorkOrderConfig;
  const configKey: 'result' | 'workOrder' = tab === 0 ? 'result' : 'workOrder';

  const updateConfig = (updates: Partial<ApiConfig>) => {
    setCurrentConfig(prev => ({ ...prev, ...updates }));
  };

  const sectionTitle = (text: string) => (
    <Typography sx={{ fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', color: theme.palette.text.secondary, mt: 2, mb: 0.75 }}>
      {text}
    </Typography>
  );

  if (loading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress size={28} /></Box>;
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Box>
          <Typography sx={{ fontWeight: 700, fontSize: '0.875rem' }}>API Integration</Typography>
          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
            Configure connections to external analyzers and LIS systems
          </Typography>
        </Box>
      </Box>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2, '& .MuiTab-root': { fontSize: '0.75rem', fontWeight: 600, minHeight: 36, textTransform: 'none' } }}>
        <Tab label="Result API (Outgoing)" />
        <Tab label="Work Order API (Incoming)" />
        <Tab label="Audit Logs" />
      </Tabs>

      {/* ── Result API / Work Order API Config ───────────────────── */}
      {tab < 2 && (
        <Box>
          {/* Connection */}
          {sectionTitle('Connection')}
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
            <TextField size="small" label="Base URL" value={currentConfig.url}
              onChange={e => updateConfig({ url: e.target.value })}
              placeholder="https://external-system.com" sx={{ flex: 2, minWidth: 250 }}
              slotProps={{ htmlInput: { style: { fontSize: '0.8rem' } } }} />
            <TextField size="small" label="Endpoint Path" value={currentConfig.endpoint}
              onChange={e => updateConfig({ endpoint: e.target.value })}
              placeholder="/api/lab-results" sx={{ flex: 1.5, minWidth: 180 }}
              slotProps={{ htmlInput: { style: { fontSize: '0.8rem' } } }} />
            <FormControl size="small" sx={{ width: 100 }}>
              <InputLabel>Method</InputLabel>
              <Select value={currentConfig.method} label="Method"
                onChange={e => updateConfig({ method: e.target.value as any })}>
                <MenuItem value="GET">GET</MenuItem>
                <MenuItem value="POST">POST</MenuItem>
                <MenuItem value="PUT">PUT</MenuItem>
              </Select>
            </FormControl>
            <TextField size="small" label="Timeout (ms)" type="number" value={currentConfig.timeout}
              onChange={e => updateConfig({ timeout: parseInt(e.target.value) || 30000 })}
              sx={{ width: 110 }} slotProps={{ htmlInput: { min: 1000, step: 1000 } }} />
          </Box>

          {/* Security */}
          {sectionTitle('Security')}
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
            <FormControl size="small" sx={{ width: 140 }}>
              <InputLabel>Auth Type</InputLabel>
              <Select value={currentConfig.auth.type} label="Auth Type"
                onChange={e => updateConfig({ auth: { ...currentConfig.auth, type: e.target.value as any } })}>
                <MenuItem value="none">None</MenuItem>
                <MenuItem value="bearer">Bearer Token</MenuItem>
                <MenuItem value="basic">Basic Auth</MenuItem>
                <MenuItem value="oauth2">OAuth2</MenuItem>
              </Select>
            </FormControl>

            {currentConfig.auth.type === 'bearer' && (
              <TextField size="small" label="Bearer Token" type="password" value={currentConfig.auth.bearerToken || ''}
                onChange={e => updateConfig({ auth: { ...currentConfig.auth, bearerToken: e.target.value } })}
                sx={{ flex: 1, minWidth: 200 }} slotProps={{ htmlInput: { style: { fontSize: '0.8rem' } } }} />
            )}
            {currentConfig.auth.type === 'basic' && (
              <>
                <TextField size="small" label="Username" value={currentConfig.auth.basicUsername || ''}
                  onChange={e => updateConfig({ auth: { ...currentConfig.auth, basicUsername: e.target.value } })}
                  sx={{ width: 180 }} />
                <TextField size="small" label="Password" type="password" value={currentConfig.auth.basicPassword || ''}
                  onChange={e => updateConfig({ auth: { ...currentConfig.auth, basicPassword: e.target.value } })}
                  sx={{ width: 180 }} />
              </>
            )}
            {currentConfig.auth.type === 'oauth2' && (
              <>
                <TextField size="small" label="Token URL" value={currentConfig.auth.oauth2TokenUrl || ''}
                  onChange={e => updateConfig({ auth: { ...currentConfig.auth, oauth2TokenUrl: e.target.value } })}
                  sx={{ flex: 1, minWidth: 200 }} />
                <TextField size="small" label="Client ID" value={currentConfig.auth.oauth2ClientId || ''}
                  onChange={e => updateConfig({ auth: { ...currentConfig.auth, oauth2ClientId: e.target.value } })}
                  sx={{ width: 160 }} />
                <TextField size="small" label="Client Secret" type="password" value={currentConfig.auth.oauth2ClientSecret || ''}
                  onChange={e => updateConfig({ auth: { ...currentConfig.auth, oauth2ClientSecret: e.target.value } })}
                  sx={{ width: 160 }} />
              </>
            )}
          </Box>

          {/* Schedule */}
          {sectionTitle('Schedule')}
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
            <FormControlLabel control={
              <Switch size="small" checked={currentConfig.schedule?.enabled || false}
                onChange={e => updateConfig({ schedule: { ...(currentConfig.schedule || { intervalMinutes: 5 }), enabled: e.target.checked } })} />
            } label="Enable auto-sync" sx={{ '& .MuiFormControlLabel-label': { fontSize: '0.75rem' } }} />
            {currentConfig.schedule?.enabled && (
              <TextField size="small" label="Interval (minutes)" type="number"
                value={currentConfig.schedule?.intervalMinutes || 5}
                onChange={e => updateConfig({ schedule: { ...currentConfig.schedule!, intervalMinutes: parseInt(e.target.value) || 5 } })}
                sx={{ width: 140 }} />
            )}
          </Box>

          {/* Success rules */}
          {sectionTitle('Success Rules')}
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
            <TextField size="small" label="Success Codes" value={(currentConfig.successCodes || [200]).join(',')}
              onChange={e => updateConfig({ successCodes: e.target.value.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n)) })}
              placeholder="200,201,202" sx={{ width: 180 }} slotProps={{ htmlInput: { style: { fontSize: '0.8rem' } } }} />
            <TextField size="small" label="Response field (optional)" value={currentConfig.successResponseField || ''}
              onChange={e => updateConfig({ successResponseField: e.target.value || undefined })}
              placeholder="e.g. status" sx={{ width: 180 }} />
            <TextField size="small" label="Expected value" value={currentConfig.successResponseValue || ''}
              onChange={e => updateConfig({ successResponseValue: e.target.value || undefined })}
              placeholder="e.g. success" sx={{ width: 140 }} />
          </Box>

          {/* Activation */}
          <Box sx={{ mt: 2, display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
            <FormControlLabel control={
              <Switch size="small" checked={currentConfig.isActive}
                onChange={e => updateConfig({ isActive: e.target.checked })} />
            } label="Active (enable live data flow)" sx={{ '& .MuiFormControlLabel-label': { fontSize: '0.75rem', fontWeight: 600 } }} />

            <Button size="small" variant="outlined" color="primary" startIcon={<SaveIcon />}
              onClick={() => handleSave(configKey, currentConfig)} disabled={saving}
              sx={{ textTransform: 'none', fontSize: '0.75rem' }}>
              {saving ? 'Saving...' : 'Save Configuration'}
            </Button>
            <Button size="small" variant="outlined" color="secondary" startIcon={<PlayArrowIcon />}
              onClick={() => handleTest(configKey, currentConfig)} disabled={testLoading}
              sx={{ textTransform: 'none', fontSize: '0.75rem' }}>
              {testLoading ? 'Testing...' : (configKey === 'result' ? 'Send Test' : 'Fetch Test')}
            </Button>
          </Box>

          {/* Test Result */}
          {testResult && (
            <Box sx={{ mt: 2, p: 1.5, borderRadius: 1, bgcolor: testResult.success ? '#F0FDF4' : '#FEF2F2', border: '1px solid', borderColor: testResult.success ? '#BBF7D0' : '#FECACA' }}>
              <Typography sx={{ fontWeight: 600, fontSize: '0.75rem', color: testResult.success ? '#166534' : '#991B1B', mb: 0.5 }}>
                {testResult.success ? '✓ Test Succeeded' : '✗ Test Failed'}
              </Typography>
              <Typography sx={{ fontSize: '0.7rem', color: '#64748B', fontFamily: 'monospace', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                Status: {testResult.status || '-'} | Duration: {testResult.duration || '-'}ms
                {testResult.error ? `\nError: ${testResult.error}` : ''}
                {testResult.data ? `\nResponse: ${JSON.stringify(testResult.data, null, 2).slice(0, 500)}` : ''}
              </Typography>
            </Box>
          )}

          {/* Field mappings info */}
          {tab === 0 && (
            <Box sx={{ mt: 2 }}>
              <Divider sx={{ my: 1.5 }} />
              <Typography sx={{ fontWeight: 600, fontSize: '0.7rem', color: theme.palette.text.secondary }}>
                Default JSON field mappings — adjust in configuration file if needed
              </Typography>
              <Typography sx={{ fontSize: '0.65rem', color: '#94A3B8', fontFamily: 'monospace', mt: 0.5 }}>
                {JSON.stringify(currentConfig.resultFieldMapping, null, 2)}
              </Typography>
            </Box>
          )}
          {tab === 1 && (
            <Box sx={{ mt: 2 }}>
              <Divider sx={{ my: 1.5 }} />
              <Typography sx={{ fontWeight: 600, fontSize: '0.7rem', color: theme.palette.text.secondary }}>
                Default JSON field mappings — adjust in configuration file if needed
              </Typography>
              <Typography sx={{ fontSize: '0.65rem', color: '#94A3B8', fontFamily: 'monospace', mt: 0.5 }}>
                {JSON.stringify(currentConfig.orderFieldMapping, null, 2)}
              </Typography>
            </Box>
          )}
        </Box>
      )}

      {/* ── Audit Logs Tab ──────────────────────────────────────── */}
      {tab === 2 && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
            <Typography sx={{ fontWeight: 600, fontSize: '0.75rem', color: theme.palette.text.secondary }}>
              Recent API calls ({logs.length} records)
            </Typography>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button size="small" startIcon={<RefreshIcon />} onClick={loadLogs}
                sx={{ textTransform: 'none', fontSize: '0.7rem' }}>Refresh</Button>
              <Button size="small" color="error" startIcon={<DeleteIcon />} onClick={handleClearLogs}
                sx={{ textTransform: 'none', fontSize: '0.7rem' }}>Clear</Button>
            </Box>
          </Box>

          <Tabs value={logTab} onChange={(_, v) => setLogTab(v)}
            sx={{ mb: 1.5, '& .MuiTab-root': { fontSize: '0.7rem', fontWeight: 600, minHeight: 30, textTransform: 'none', px: 1.5 } }}>
            <Tab label="All" />
            <Tab label="Success" />
            <Tab label="Failed" />
          </Tabs>

          {logsLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={24} /></Box>
          ) : (
            <TableContainer sx={{ maxHeight: 400 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.6rem', textTransform: 'uppercase', color: theme.palette.text.secondary, bgcolor: '#F8FAFC' }}>Time</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.6rem', textTransform: 'uppercase', color: theme.palette.text.secondary, bgcolor: '#F8FAFC' }}>API</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.6rem', textTransform: 'uppercase', color: theme.palette.text.secondary, bgcolor: '#F8FAFC' }}>Direction</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.6rem', textTransform: 'uppercase', color: theme.palette.text.secondary, bgcolor: '#F8FAFC' }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.6rem', textTransform: 'uppercase', color: theme.palette.text.secondary, bgcolor: '#F8FAFC' }}>Duration</TableCell>
                    <TableCell sx={{ fontWeight: 700, fontSize: '0.6rem', textTransform: 'uppercase', color: theme.palette.text.secondary, bgcolor: '#F8FAFC' }}>Error</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {logs
                    .filter(l => logTab === 0 || (logTab === 1 && l.success) || (logTab === 2 && !l.success))
                    .map(l => (
                      <TableRow key={l.id} hover sx={{ opacity: l.success ? 1 : 0.85 }}>
                        <TableCell sx={{ fontSize: '0.65rem', fontFamily: 'monospace', py: 0.5 }}>
                          {new Date(l.createdAt).toLocaleString()}
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.65rem', py: 0.5 }}>
                          <Chip label={l.integrationKey} size="small" sx={{ height: 18, fontSize: '0.55rem', fontWeight: 600 }} />
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.65rem', py: 0.5 }}>
                          <Chip label={l.direction} size="small" sx={{ height: 18, fontSize: '0.55rem' }} />
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.65rem', py: 0.5 }}>
                          <Chip label={l.responseStatus || '-'} size="small"
                            sx={{ height: 18, fontSize: '0.55rem', fontWeight: 600,
                              bgcolor: l.success ? '#F0FDF4' : '#FEF2F2',
                              color: l.success ? '#166534' : '#991B1B' }} />
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.65rem', fontFamily: 'monospace', py: 0.5 }}>
                          {l.durationMs ? `${l.durationMs}ms` : '-'}
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.65rem', py: 0.5, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {l.errorMessage || '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  {logs.filter(l => logTab === 0 || (logTab === 1 && l.success) || (logTab === 2 && !l.success)).length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: '#94A3B8', fontSize: '0.7rem', fontStyle: 'italic' }}>
                        No logs recorded yet. Run a test to see results here.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Box>
      )}

      <Snackbar open={!!snackbar} autoHideDuration={4000} onClose={() => setSnackbar(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        {snackbar ? <Alert severity={snackbar.severity} variant="filled" sx={{ fontSize: '0.75rem' }}>{snackbar.message}</Alert> : undefined}
      </Snackbar>
    </Box>
  );
}
