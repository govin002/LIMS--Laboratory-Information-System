import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Table from '@mui/material/Table';
import TableHead from '@mui/material/TableHead';
import TableBody from '@mui/material/TableBody';
import TableRow from '@mui/material/TableRow';
import TableCell from '@mui/material/TableCell';
import Chip from '@mui/material/Chip';
import TextField from '@mui/material/TextField';
import { useTheme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import CircularProgress from '@mui/material/CircularProgress';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import InputAdornment from '@mui/material/InputAdornment';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import { auditApi } from '../../lib/api-settings';

function actionColor(action: string): 'info' | 'success' | 'error' | 'warning' | 'default' {
  if (action.startsWith('PERMISSIONS')) return 'warning';
  if (action.startsWith('ROLE_CREATED') || action.startsWith('USER_CREATED')) return 'success';
  if (action.startsWith('ROLE_DELETED') || action.startsWith('USER_DELETED')) return 'error';
  if (action.startsWith('LOGIN')) return 'info';
  return 'default';
}

export default function AuditLogSettings() {
  const theme = useTheme();
  const [logs, setLogs] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await auditApi.list();
      // The API now returns { logs, total, page, limit, totalPages }
      const payload = data as any;
      setLogs(payload?.logs || (Array.isArray(payload) ? payload : []));
    }
    catch { setSnack({ msg: 'Failed to load audit logs', severity: 'error' }); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>;

  const filteredLogs = logs.filter(log =>
    !search ||
    (log.user?.name || log.userId || '').toLowerCase().includes(search.toLowerCase()) ||
    log.action.toLowerCase().includes(search.toLowerCase()) ||
    log.resource.toLowerCase().includes(search.toLowerCase()) ||
    (log.details ? JSON.stringify(log.details).toLowerCase() : '').includes(search.toLowerCase())
  );

  return (
    <>
      <Card>
      <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 600 }}>Audit Logs</Typography>
          <Tooltip title="Refresh"><IconButton size="small" onClick={load}><RefreshIcon /></IconButton></Tooltip>
        </Box>
        <TextField
          size="small"
          placeholder="Search audit logs…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" sx={{ color: 'text.disabled' }} />
              </InputAdornment>
            ),
          }}
          sx={{ mb: 1.5, maxWidth: 280 }}
        />
        <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Date/Time</TableCell><TableCell>User</TableCell><TableCell>Action</TableCell><TableCell>Resource</TableCell><TableCell>Details</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {filteredLogs.map(log => (
            <TableRow key={log.id} hover>
              <TableCell sx={{ whiteSpace: 'nowrap', fontFamily: 'monospace', fontSize: '0.75rem' }}>
                {log.createdAt ? new Date(log.createdAt).toLocaleString() : '—'}
              </TableCell>
              <TableCell sx={{ fontWeight: 500 }}>{log.user?.name || log.userId || '—'}</TableCell>
              <TableCell><Chip label={log.action} size="small" color={actionColor(log.action)} /></TableCell>
              <TableCell>{log.resource}{log.resourceId ? `:${log.resourceId.slice(0, 8)}` : ''}</TableCell>
              <TableCell sx={{ maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', fontSize: '0.75rem', color: theme.palette.text.secondary }}>
                {log.details ? JSON.stringify(log.details).slice(0, 100) : '—'}
              </TableCell>
            </TableRow>
          ))}
          {filteredLogs.length === 0 && (
            <TableRow><TableCell colSpan={5} align="center" sx={{ py: 2.5, color: theme.palette.text.disabled }}>No audit logs found</TableCell></TableRow>
          )}
        </TableBody>
      </Table>
    </CardContent></Card>

      <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        {snack ? <Alert severity={snack.severity} onClose={() => setSnack(null)}>{snack.msg}</Alert> : undefined}
      </Snackbar>
    </>
  );
}
