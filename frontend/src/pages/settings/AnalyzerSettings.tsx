import { useState, useEffect, useCallback } from 'react';
import api from '../../lib/api';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import IconButton from '@mui/material/IconButton';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Tooltip from '@mui/material/Tooltip';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { useTheme } from '@mui/material/styles';
import ConfirmDialog from '../../components/ConfirmDialog';

interface Analyzer {
  id: string;
  code: string;
  name: string;
  model: string | null;
  manufacturer: string | null;
  interfaceType: string;
  departmentId: string | null;
  isActive: boolean;
  department?: { id: string; name: string } | null;
  _count?: { analyteMappings: number };
}

interface Department {
  id: string;
  name: string;
}

const INTERFACE_TYPES = ['LIS', 'HL7', 'ASTM', 'Serial', 'File'];

export default function AnalyzerSettings() {
  const theme = useTheme();
  const [analyzers, setAnalyzers] = useState<Analyzer[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);

  // Analyzer dialog
  const [analyzerDialog, setAnalyzerDialog] = useState(false);
  const [editingAnalyzer, setEditingAnalyzer] = useState<Analyzer | null>(null);
  const [form, setForm] = useState({ code: '', name: '', model: '', manufacturer: '', interfaceType: 'LIS', departmentId: '', isActive: true });
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const loadAnalyzers = useCallback(async () => {
    try {
      const { data } = await api.get('/analyzers');
      setAnalyzers(data || []);
    } catch { /* ignore */ }
    setLoading(false);
  }, []);

  const loadDepartments = useCallback(async () => {
    try {
      const { data } = await api.get('/departments');
      setDepartments(data || []);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    loadAnalyzers();
    loadDepartments();
  }, [loadAnalyzers, loadDepartments]);

  // ── Analyzer CRUD ──

  const openAddAnalyzer = () => {
    setEditingAnalyzer(null);
    setForm({ code: '', name: '', model: '', manufacturer: '', interfaceType: 'LIS', departmentId: '', isActive: true });
    setAnalyzerDialog(true);
  };

  const openEditAnalyzer = (a: Analyzer) => {
    setEditingAnalyzer(a);
    setForm({
      code: a.code,
      name: a.name,
      model: a.model || '',
      manufacturer: a.manufacturer || '',
      interfaceType: a.interfaceType,
      departmentId: a.departmentId || '',
      isActive: a.isActive,
    });
    setAnalyzerDialog(true);
  };

  const saveAnalyzer = async () => {
    try {
      if (editingAnalyzer) {
        await api.patch(`/analyzers/${editingAnalyzer.id}`, form);
      } else {
        await api.post('/analyzers', form);
      }
      setAnalyzerDialog(false);
      loadAnalyzers();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to save analyzer');
    }
  };

  const deleteAnalyzer = (id: string, name: string) => setDeleteTarget({ id, name });

  const confirmDeleteAnalyzer = async () => {
    if (!deleteTarget) return;
    const { id } = deleteTarget;
    setDeleteTarget(null);
    try {
      await api.delete(`/analyzers/${id}`);
      loadAnalyzers();
    } catch { alert('Failed to delete analyzer'); }
  };

  // Mapping management moved to dedicated Analyte Mappings settings tab

  // ── Render ──

  if (loading) return <Typography sx={{ color: theme.palette.text.secondary, fontSize: '0.875rem' }}>Loading analyzers...</Typography>;

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>Analyzers & Instruments</Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary, mt: 0.25 }}>
            Register lab analyzers and instruments
          </Typography>
        </Box>
        <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={openAddAnalyzer}
          sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
          Add Analyzer
        </Button>
      </Box>

      {/* Analyzer list */}
      <TableContainer component={Paper} sx={{ borderRadius: 2, boxShadow: theme.palette.mode === 'dark' ? '0 2px 12px rgba(0,0,0,0.2)' : '0 2px 12px rgba(0,0,0,0.04)' }}>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ '& th': { fontWeight: 700, fontSize: '0.75rem', color: theme.palette.text.secondary, textTransform: 'uppercase', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.03)' : '#F8FAFC' } }}>
              <TableCell>Code</TableCell>
              <TableCell>Name</TableCell>
              <TableCell>Model</TableCell>
              <TableCell>Interface</TableCell>
              <TableCell>Department</TableCell>
              <TableCell align="center">Analyte Mappings</TableCell>
              <TableCell align="center">Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {analyzers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} align="center" sx={{ py: 4, color: theme.palette.text.disabled, fontStyle: 'italic' }}>
                  No analyzers configured yet. Click "Add Analyzer" to register one.
                </TableCell>
              </TableRow>
            ) : analyzers.map(a => (
              <TableRow key={a.id} sx={{ '&:hover': { bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.03)' : '#FAFBFC' } }}>
                <TableCell><Chip label={a.code} size="small" sx={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '0.75rem' }} /></TableCell>
                <TableCell sx={{ fontWeight: 600 }}>{a.name}</TableCell>
                <TableCell sx={{ color: theme.palette.text.secondary, fontSize: '0.8125rem' }}>{a.model || '-'}</TableCell>
                <TableCell><Chip label={a.interfaceType} size="small" variant="outlined" sx={{ fontSize: '0.6875rem' }} /></TableCell>
                <TableCell sx={{ fontSize: '0.8125rem' }}>{a.department?.name || '-'}</TableCell>
                <TableCell align="center">
                  <Chip label={a._count?.analyteMappings || 0} size="small"
                    sx={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '0.75rem' }} />
                </TableCell>
                <TableCell align="center">
                  <Chip label={a.isActive ? 'Active' : 'Inactive'} size="small"
                    color={a.isActive ? 'success' : 'default'}
                    sx={{ fontSize: '0.6875rem', fontWeight: 600 }} />
                </TableCell>
                <TableCell align="right">
                  <Tooltip title="Edit"><IconButton size="small" onClick={() => openEditAnalyzer(a)}><EditIcon fontSize="small" /></IconButton></Tooltip>
                  <Tooltip title="Delete"><IconButton size="small" onClick={() => deleteAnalyzer(a.id, a.name)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* ═══ Analyzer Dialog ═══ */}
      <Dialog open={analyzerDialog} onClose={() => setAnalyzerDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '0.9375rem' }}>
          {editingAnalyzer ? 'Edit Analyzer' : 'Add Analyzer'}
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <TextField label="Code" size="small" value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value.toUpperCase() }))}
              placeholder="e.g. HEMA-01" required fullWidth />
            <TextField label="Name" size="small" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Sysmex XN-1000" required fullWidth />
            <Box sx={{ display: 'flex', gap: 2 }}>
              <TextField label="Model" size="small" value={form.model} onChange={e => setForm(f => ({ ...f, model: e.target.value }))}
                placeholder="e.g. XN-1000" fullWidth />
              <TextField label="Manufacturer" size="small" value={form.manufacturer} onChange={e => setForm(f => ({ ...f, manufacturer: e.target.value }))}
                placeholder="e.g. Sysmex" fullWidth />
            </Box>
            <Box sx={{ display: 'flex', gap: 2 }}>
              <TextField select label="Interface Type" size="small" value={form.interfaceType}
                onChange={e => setForm(f => ({ ...f, interfaceType: e.target.value }))} fullWidth>
                {INTERFACE_TYPES.map(t => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              </TextField>
              <TextField select label="Department" size="small" value={form.departmentId}
                onChange={e => setForm(f => ({ ...f, departmentId: e.target.value }))} fullWidth>
                <MenuItem value="">— None —</MenuItem>
                {departments.map(d => <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>)}
              </TextField>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setAnalyzerDialog(false)} sx={{ textTransform: 'none', fontWeight: 600 }}>Cancel</Button>
          <Button variant="contained" onClick={saveAnalyzer} disabled={!form.code || !form.name}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
            {editingAnalyzer ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ═══ Delete Confirmation ═══ */}
      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete analyzer "${deleteTarget?.name || ''}"?`}
        message="This will permanently remove the analyzer. All associated analyte mappings will also be removed."
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteAnalyzer}
      />
    </Box>
  );
}
