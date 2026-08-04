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
import ScienceIcon from '@mui/icons-material/Science';
import CircularProgress from '@mui/material/CircularProgress';
import { useTheme } from '@mui/material/styles';
import ConfirmDialog from '../../components/ConfirmDialog';

interface AnalyteCode {
  id: string;
  code: string;
  name: string;
  description: string | null;
  unitName: string | null;
  referenceRange: string | null;
  departmentId: string | null;
  department: { id: string; name: string } | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface Department {
  id: string;
  name: string;
}

interface AnalyteForm {
  code: string;
  name: string;
  description: string;
  unitName: string;
  referenceRange: string;
  departmentId: string;
  isActive: boolean;
}

const EMPTY_FORM: AnalyteForm = {
  code: '',
  name: '',
  description: '',
  unitName: '',
  referenceRange: '',
  departmentId: '',
  isActive: true,
};

export default function AnalyteCodeSettings() {
  const theme = useTheme();
  const [codes, setCodes] = useState<AnalyteCode[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AnalyteCode | null>(null);
  const [form, setForm] = useState<AnalyteForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; code: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/analyte-codes');
      setCodes(data || []);
    } catch { /* ignore */ }
    setLoading(false);
  }, []);

  const loadDepts = useCallback(async () => {
    try {
      const { data } = await api.get('/departments');
      setDepartments(data || []);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { load(); loadDepts(); }, [load, loadDepts]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setDialogOpen(true);
  };

  const openEdit = (c: AnalyteCode) => {
    setEditing(c);
    setForm({
      code: c.code,
      name: c.name,
      description: c.description || '',
      unitName: c.unitName || '',
      referenceRange: c.referenceRange || '',
      departmentId: c.departmentId || '',
      isActive: c.isActive,
    });
    setDialogOpen(true);
  };

  const closeForm = () => {
    setDialogOpen(false);
    setEditing(null);
    setForm({ ...EMPTY_FORM });
  };

  const handleSave = async () => {
    if (!form.code.trim() || !form.name.trim()) return;
    setSaving(true);
    try {
      if (editing) {
        await api.patch(`/analyte-codes/${editing.id}`, form);
      } else {
        await api.post('/analyte-codes', form);
      }
      closeForm();
      load();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to save analyte code');
    }
    setSaving(false);
  };

  const handleDelete = (id: string, code: string) => setDeleteTarget({ id, code });

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { id } = deleteTarget;
    setDeleteTarget(null);
    try {
      await api.delete(`/analyte-codes/${id}`);
      load();
    } catch { alert('Failed to delete — may be in use by analyzer mappings'); }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress size={28} />
      </Box>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>Analyte Codes</Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary, mt: 0.25 }}>
            Manage laboratory analyte codes separately from test parameters
          </Typography>
        </Box>
        <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={openCreate}
          sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
          Add Code
        </Button>
      </Box>

      <TableContainer component={Paper} sx={{ borderRadius: 2, boxShadow: theme.palette.mode === 'dark' ? '0 2px 12px rgba(0,0,0,0.2)' : '0 2px 12px rgba(0,0,0,0.04)' }}>
        <Table size="small">
          <TableHead>
            <TableRow sx={{
              '& th': { fontWeight: 700, fontSize: '0.75rem', color: theme.palette.text.secondary, textTransform: 'uppercase', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.03)' : '#F8FAFC' },
            }}>
              <TableCell>Code</TableCell>
              <TableCell>Name</TableCell>
              <TableCell>Unit</TableCell>
              <TableCell>Reference Range</TableCell>
              <TableCell>Department</TableCell>
              <TableCell align="center">Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {codes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 4, color: theme.palette.text.disabled, fontStyle: 'italic' }}>
                  No analyte codes configured yet. Click "Add Code" to create one.
                </TableCell>
              </TableRow>
            ) : codes.map(c => (
              <TableRow key={c.id} sx={{ '&:hover': { bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.03)' : '#FAFBFC' } }}>
                <TableCell>
                  <Chip label={c.code} size="small" sx={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '0.75rem' }} />
                </TableCell>
                <TableCell sx={{ fontWeight: 600 }}>{c.name}</TableCell>
                <TableCell sx={{ color: theme.palette.text.secondary, fontSize: '0.8125rem' }}>{c.unitName || '-'}</TableCell>
                <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem', color: theme.palette.text.secondary }}>{c.referenceRange || '-'}</TableCell>
                <TableCell sx={{ fontSize: '0.8125rem' }}>{c.department?.name || '-'}</TableCell>
                <TableCell align="center">
                  <Chip label={c.isActive ? 'Active' : 'Inactive'} size="small"
                    color={c.isActive ? 'success' : 'default'}
                    sx={{ fontSize: '0.6875rem', fontWeight: 600 }} />
                </TableCell>
                <TableCell align="right">
                  <Tooltip title="Edit"><IconButton size="small" onClick={() => openEdit(c)}><EditIcon fontSize="small" /></IconButton></Tooltip>
                  <Tooltip title="Delete"><IconButton size="small" onClick={() => handleDelete(c.id, c.code)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete analyte code "${deleteTarget?.code || ''}"?`}
        message="This action cannot be undone. Codes in use by analyzer mappings cannot be deleted."
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />

      {/* ═══ Form Dialog ═══ */}
      <Dialog open={dialogOpen} onClose={closeForm} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '0.9375rem', display: 'flex', alignItems: 'center', gap: 1 }}>
          <ScienceIcon fontSize="small" />
          {editing ? 'Edit Analyte Code' : 'Add Analyte Code'}
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <Box sx={{ display: 'flex', gap: 2 }}>
              <TextField label="Code" size="small" value={form.code}
                onChange={e => setForm(f => ({ ...f, code: e.target.value.toUpperCase() }))}
                placeholder="e.g. GLU" required fullWidth
                disabled={!!editing} />
              <TextField label="Name" size="small" value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Glucose" required fullWidth />
            </Box>
            <TextField label="Description" size="small" value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="Brief description of the analyte" fullWidth multiline rows={2} />
            <Box sx={{ display: 'flex', gap: 2 }}>
              <TextField label="Unit" size="small" value={form.unitName}
                onChange={e => setForm(f => ({ ...f, unitName: e.target.value }))}
                placeholder="e.g. mg/dL" fullWidth />
              <TextField label="Reference Range" size="small" value={form.referenceRange}
                onChange={e => setForm(f => ({ ...f, referenceRange: e.target.value }))}
                placeholder="e.g. 70-110 mg/dL" fullWidth />
            </Box>
            <TextField select label="Department" size="small" value={form.departmentId}
              onChange={e => setForm(f => ({ ...f, departmentId: e.target.value }))} fullWidth>
              <MenuItem value="">— None —</MenuItem>
              {departments.map(d => (
                <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>
              ))}
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={closeForm} sx={{ textTransform: 'none', fontWeight: 600 }}>Cancel</Button>
          <Button variant="contained" onClick={handleSave}
            disabled={!form.code.trim() || !form.name.trim() || saving}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
            {saving ? <CircularProgress size={14} sx={{ mr: 0.5 }} /> : null}
            {editing ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
