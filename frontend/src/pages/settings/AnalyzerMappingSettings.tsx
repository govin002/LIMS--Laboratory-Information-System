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
import DeleteIcon from '@mui/icons-material/Delete';
import LinkIcon from '@mui/icons-material/Link';
import ScienceIcon from '@mui/icons-material/Science';
import CircularProgress from '@mui/material/CircularProgress';
import { useTheme } from '@mui/material/styles';
import ConfirmDialog from '../../components/ConfirmDialog';

interface Analyzer {
  id: string;
  code: string;
  name: string;
  isActive?: boolean;
}

interface AnalyteCode {
  id: string;
  code: string;
  name: string;
  unitName: string | null;
  referenceRange: string | null;
  department: { id: string; name: string } | null;
  isActive?: boolean;
}

interface Mapping {
  id: string;
  analyzerId: string;
  analyteCode: string;
  analyteCodeId: string;
  isActive: boolean;
  analyzer: { id: string; code: string; name: string };
  analyteCodeRef: AnalyteCode;
}

export default function AnalyzerMappingSettings() {
  const theme = useTheme();
  const [mappings, setMappings] = useState<Mapping[]>([]);
  const [analyzers, setAnalyzers] = useState<Analyzer[]>([]);
  const [analyteCodes, setAnalyteCodes] = useState<AnalyteCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ analyzerId: '', analyteCode: '', analyteCodeId: '' });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; label: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [mappingsRes, analyzersRes, codesRes] = await Promise.all([
        api.get('/analyte-mappings'),
        api.get('/analyzers'),
        api.get('/analyte-codes'),
      ]);
      setMappings(mappingsRes.data || []);
      setAnalyzers(analyzersRes.data || []);
      setAnalyteCodes(codesRes.data || []);
    } catch { /* ignore */ }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => {
    setForm({ analyzerId: '', analyteCode: '', analyteCodeId: '' });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.analyzerId || !form.analyteCode || !form.analyteCodeId) return;
    setSaving(true);
    try {
      await api.post('/analyte-mappings', {
        analyzerId: form.analyzerId,
        analyteCode: form.analyteCode.toUpperCase(),
        analyteCodeId: form.analyteCodeId,
      });
      setDialogOpen(false);
      load();
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to create mapping');
    }
    setSaving(false);
  };

  const handleDelete = (id: string, label: string) => setDeleteTarget({ id, label });

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { id } = deleteTarget;
    setDeleteTarget(null);
    try {
      await api.delete(`/analyte-mappings/${id}`);
      setMappings(prev => prev.filter(m => m.id !== id));
    } catch { alert('Failed to delete mapping'); }
  };

  // Group mappings by analyzer for better readability
  const grouped = mappings.reduce<Record<string, Mapping[]>>((acc, m) => {
    if (!acc[m.analyzerId]) acc[m.analyzerId] = [];
    acc[m.analyzerId].push(m);
    return acc;
  }, {});
  const analyzerIds = Object.keys(grouped).sort();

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
          <Typography variant="h6" sx={{ fontWeight: 700 }}>Analyte Mappings</Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary, mt: 0.25 }}>
            Map external analyzer analyte codes to internal analyte codes
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={openAdd}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
            Add Mapping
          </Button>
        </Box>
      </Box>

      {/* ═══ Mapping List ═══ */}
      {mappings.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: 'center', borderRadius: 2, border: '1px dashed', borderColor: theme.palette.divider }}>
          <LinkIcon sx={{ fontSize: 40, color: theme.palette.text.disabled, mb: 1 }} />
          <Typography variant="body1" sx={{ fontWeight: 600, color: theme.palette.text.secondary }}>
            No mappings configured
          </Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.disabled, mt: 0.5, mb: 2 }}>
            Create mappings between analyzers and analyte codes
          </Typography>
          <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={openAdd}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
            Add Your First Mapping
          </Button>
        </Paper>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {analyzerIds.map(analyzerId => {
            const group = grouped[analyzerId];
            const analyzer = group[0]?.analyzer;
            return (
              <Paper key={analyzerId} sx={{ borderRadius: 2 }}>
                {/* Analyzer header */}
                <Box sx={{
                  px: 2, py: 1.5, display: 'flex', alignItems: 'center', gap: 1.5,
                  borderBottom: '1px solid', borderColor: theme.palette.divider,
                  bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : '#F8FAFC',
                }}>
                  <ScienceIcon sx={{ fontSize: 18, color: theme.palette.primary.main }} />
                  <Typography sx={{ fontWeight: 700, fontSize: '0.875rem' }}>
                    {analyzer?.name || 'Unknown Analyzer'}
                  </Typography>
                  <Chip label={analyzer?.code || '-'} size="small"
                    sx={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '0.6875rem' }} />
                  <Typography variant="caption" sx={{ color: theme.palette.text.disabled, ml: 'auto' }}>
                    {group.length} {group.length === 1 ? 'mapping' : 'mappings'}
                  </Typography>
                </Box>

                {/* Mapping table */}
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow sx={{
                        '& th': { fontWeight: 700, fontSize: '0.6875rem', color: theme.palette.text.secondary, textTransform: 'uppercase', bgcolor: 'transparent' },
                      }}>
                        <TableCell sx={{ pl: 2.5 }}>Analyte Code</TableCell>
                        <TableCell>Internal Code</TableCell>
                        <TableCell>Name</TableCell>
                        <TableCell>Unit</TableCell>
                        <TableCell>Ref. Range</TableCell>
                        <TableCell>Department</TableCell>
                        <TableCell align="right" sx={{ pr: 2.5 }}>Action</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {group.map(m => (
                        <TableRow key={m.id} hover>
                          <TableCell sx={{ pl: 2.5 }}>
                            <Chip label={m.analyteCode} size="small"
                              sx={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '0.75rem' }} />
                          </TableCell>
                          <TableCell>
                            <Chip label={m.analyteCodeRef?.code || '-'} size="small" variant="outlined"
                              sx={{ fontWeight: 600, fontFamily: 'monospace', fontSize: '0.7rem' }} />
                          </TableCell>
                          <TableCell sx={{ fontWeight: 600, fontSize: '0.8125rem' }}>{m.analyteCodeRef?.name || '-'}</TableCell>
                          <TableCell sx={{ color: theme.palette.text.secondary, fontSize: '0.75rem' }}>{m.analyteCodeRef?.unitName || '-'}</TableCell>
                          <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.7rem', color: theme.palette.text.secondary }}>{m.analyteCodeRef?.referenceRange || '-'}</TableCell>
                          <TableCell sx={{ fontSize: '0.75rem' }}>{m.analyteCodeRef?.department?.name || '-'}</TableCell>
                          <TableCell align="right" sx={{ pr: 2.5 }}>
                            <Tooltip title="Remove mapping">
                              <IconButton size="small" onClick={() => handleDelete(m.id, `${m.analyzer?.code || ''} → ${m.analyteCodeRef?.code || m.analyteCode}`)}>
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            );
          })}
        </Box>
      )}

      {/* ═══ Add Mapping Dialog ═══ */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '0.9375rem', display: 'flex', alignItems: 'center', gap: 1 }}>
          <LinkIcon fontSize="small" />
          Add Analyte Mapping
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <TextField select size="small" label="Analyzer" value={form.analyzerId}
              onChange={e => setForm(f => ({ ...f, analyzerId: e.target.value }))} required fullWidth>
              <MenuItem value="">— Select analyzer —</MenuItem>
              {analyzers.filter(a => a.isActive !== false).map(a => (
                <MenuItem key={a.id} value={a.id}>{a.code} — {a.name}</MenuItem>
              ))}
            </TextField>
            <TextField select size="small" label="Internal Analyte Code" value={form.analyteCodeId}
              onChange={e => setForm(f => ({ ...f, analyteCodeId: e.target.value }))} required fullWidth>
              <MenuItem value="">— Select analyte code —</MenuItem>
              {analyteCodes.filter(c => c.isActive !== false).map(c => (
                <MenuItem key={c.id} value={c.id}>
                  [{c.code}] {c.name} {c.unitName ? `- ${c.unitName}` : ''}
                </MenuItem>
              ))}
            </TextField>
            <TextField size="small" label="External Analyte Code" value={form.analyteCode}
              onChange={e => setForm(f => ({ ...f, analyteCode: e.target.value.toUpperCase() }))}
              placeholder="e.g. GLU, HB, WBC" required fullWidth
              helperText="The code the analyzer sends for this analyte" />
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDialogOpen(false)} sx={{ textTransform: 'none', fontWeight: 600 }}>Cancel</Button>
          <Button variant="contained" onClick={handleSave}
            disabled={!form.analyzerId || !form.analyteCode || !form.analyteCodeId || saving}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
            {saving ? <CircularProgress size={14} sx={{ mr: 0.5 }} /> : null}
            Create Mapping
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Remove this mapping?"
        message={
          deleteTarget?.label
            ? <>The mapping <strong>{deleteTarget.label}</strong> will be removed. This action cannot be undone.</>
            : 'This mapping will be removed. This action cannot be undone.'
        }
        confirmLabel="Remove"
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </Box>
  );
}
