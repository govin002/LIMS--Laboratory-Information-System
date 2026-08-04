import { useState, useEffect, useCallback } from 'react';
import { useTheme } from '@mui/material/styles';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import IconButton from '@mui/material/IconButton';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Tooltip from '@mui/material/Tooltip';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import CloseIcon from '@mui/icons-material/Close';
import { clientApi } from '../../lib/api-settings';
import ConfirmDialog from '../../components/ConfirmDialog';

export default function ClientSettings() {
  const theme = useTheme();
  const [clients, setClients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({ code: '', name: '', contactPerson: '', mobile: '', email: '', address: '', commissionRate: '' });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { const { data } = await clientApi.list(); setClients(data); }
    catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => { setEditing(null); setForm({ code: '', name: '', contactPerson: '', mobile: '', email: '', address: '', commissionRate: '' }); setDialogOpen(true); };
  const openEdit = (c: any) => { setEditing(c); setForm({ code: c.code, name: c.name, contactPerson: c.contactPerson || '', mobile: c.mobile || '', email: c.email || '', address: c.address || '', commissionRate: c.commissionRate?.toString() || '' }); setDialogOpen(true); };

  const handleSave = async () => {
    if (!form.code.trim() || !form.name.trim()) return;
    setSaving(true);
    try {
      const payload = { ...form, commissionRate: form.commissionRate ? parseFloat(form.commissionRate) : undefined };
      if (editing) await clientApi.update(editing.id, payload);
      else await clientApi.create(payload);
      setDialogOpen(false);
      load();
    } catch { /* ignore */ }
    finally { setSaving(false); }
  };

  const handleDelete = (id: string, name: string) => setDeleteTarget({ id, name });

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { id } = deleteTarget;
    setDeleteTarget(null);
    try { await clientApi.remove(id); load(); }
    catch { /* ignore */ }
  };

  const thSx = { fontWeight: 700, fontSize: '0.625rem', textTransform: 'uppercase', color: theme.palette.text.secondary, bgcolor: '#F8FAFC' };
  const tdSx = { fontSize: '0.75rem', py: 0.75 };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Box>
          <Typography sx={{ fontWeight: 700, fontSize: '0.875rem' }}>Client / Organization Setup</Typography>
          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
            Manage referring organizations, clinics, and hospitals
          </Typography>
        </Box>
        <Button size="small" variant="contained" startIcon={<AddIcon />} onClick={openCreate}>Add Client</Button>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={24} /></Box>
      ) : clients.length === 0 ? (
        <Typography variant="body2" sx={{ color: theme.palette.text.disabled, textAlign: 'center', py: 4 }}>
          No clients defined yet.
        </Typography>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={thSx}>Code</TableCell>
                <TableCell sx={thSx}>Name</TableCell>
                <TableCell sx={thSx}>Contact</TableCell>
                <TableCell sx={thSx}>Mobile</TableCell>
                <TableCell sx={thSx}>Commission</TableCell>
                <TableCell sx={{ ...thSx, textAlign: 'right', pr: 2.5 }}>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {clients.map(c => (
                <TableRow key={c.id} hover>
                  <TableCell sx={{ ...tdSx, fontFamily: 'monospace', fontWeight: 600 }}>{c.code}</TableCell>
                  <TableCell sx={{ ...tdSx, fontWeight: 600 }}>{c.name}</TableCell>
                  <TableCell sx={tdSx}>{c.contactPerson || '—'}</TableCell>
                  <TableCell sx={tdSx}>{c.mobile || '—'}</TableCell>
                  <TableCell sx={tdSx}>{c.commissionRate ? `${c.commissionRate}%` : '—'}</TableCell>
                  <TableCell sx={{ ...tdSx, textAlign: 'right', pr: 2.5 }}>
                    <Tooltip title="Edit"><IconButton size="small" onClick={() => openEdit(c)}><EditIcon fontSize="small" /></IconButton></Tooltip>
                    <Tooltip title="Delete"><IconButton size="small" onClick={() => handleDelete(c.id, c.name)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '0.875rem' }}>
          {editing ? 'Edit Client' : 'Add Client'}
          <IconButton size="small" onClick={() => setDialogOpen(false)} sx={{ float: 'right' }}><CloseIcon fontSize="small" /></IconButton>
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pt: 1 }}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField label="Code" size="small" value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value }))}
                sx={{ width: 120 }} disabled={!!editing} />
              <TextField label="Organization Name" fullWidth size="small" value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </Box>
            <TextField label="Contact Person" fullWidth size="small" value={form.contactPerson}
              onChange={e => setForm(f => ({ ...f, contactPerson: e.target.value }))} />
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField label="Mobile" size="small" value={form.mobile} onChange={e => setForm(f => ({ ...f, mobile: e.target.value }))} sx={{ flex: 1 }} />
              <TextField label="Email" size="small" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} sx={{ flex: 1 }} />
            </Box>
            <TextField label="Address" fullWidth size="small" value={form.address}
              onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
            <TextField label="Commission Rate (%)" size="small" type="number" value={form.commissionRate}
              onChange={e => setForm(f => ({ ...f, commissionRate: e.target.value }))} sx={{ width: 200 }}
              inputProps={{ min: 0, max: 100, step: 0.1 }} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button size="small" onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button size="small" variant="contained" onClick={handleSave} disabled={!form.code.trim() || !form.name.trim() || saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete client "${deleteTarget?.name || ''}"?`}
        message="This action cannot be undone."
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </Box>
  );
}
