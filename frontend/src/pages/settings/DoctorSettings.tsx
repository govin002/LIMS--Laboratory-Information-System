import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import {
  PageHeader, SearchField, SettingsCard, CardRow, CardInfo, CardAvatar,
  StatusChip, EmptyState, SettingsDialog, DialogHeader,
  SettingsDialogContent, SettingsDialogActions, DetailField,
  SettingsSnackbar, DeleteButton, type SnackState,
} from '../../components/settings/SettingsComponents';
import { doctorApi } from '../../lib/api-settings';
import type { Doctor } from '../../types';
import ConfirmDialog from '../../components/ConfirmDialog';

// ─── Doctor Detail Dialog ─────────────────────────────────────

function DoctorDetailDialog({
  open, doctor, onClose, onEdit, onDelete,
}: {
  open: boolean; doctor: Doctor | null; onClose: () => void;
  onEdit: (d: Doctor) => void; onDelete: (id: string, name: string) => void;
}) {
  if (!doctor) return null;

  return (
    <SettingsDialog open={open} onClose={onClose} maxWidth="xs">
      <DialogHeader
        icon={<LocalHospitalIcon />}
        title={doctor.name}
        subtitle={doctor.specialization || 'No specialization'}
        onClose={onClose}
      />
      <SettingsDialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <DetailField label="Specialization" value={doctor.specialization || '—'} />
          <DetailField label="Mobile" value={doctor.mobile || '—'} />
          <DetailField label="Email" value={doctor.email || '—'} />
          <DetailField label="Address" value={doctor.address || '—'} />
          <DetailField label="Status" value={doctor.isActive ? 'Active' : 'Inactive'} chip="status" />
        </Box>
      </SettingsDialogContent>
      <SettingsDialogActions sx={{ justifyContent: 'space-between' }}>
        <DeleteButton onClick={() => onDelete(doctor.id, doctor.name)} />
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button size="small" variant="outlined" startIcon={<EditIcon />}
            onClick={() => { onEdit(doctor); onClose(); }}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>
            Edit
          </Button>
          <Button size="small" onClick={onClose} sx={{ color: 'text.secondary', textTransform: 'none' }}>Close</Button>
        </Box>
      </SettingsDialogActions>
    </SettingsDialog>
  );
}

// ─── Form Dialog ───────────────────────────────────────────────

function DoctorFormDialog({ open, editing, form, saving, onClose, onFormChange, onSave }: {
  open: boolean; editing: Doctor | null;
  form: { name: string; specialization: string; mobile: string; email: string; address: string }; saving: boolean;
  onClose: () => void; onFormChange: (updates: any) => void; onSave: () => void;
}) {
  return (
    <SettingsDialog open={open} onClose={onClose}>
      <DialogHeader
        icon={<LocalHospitalIcon />}
        title={editing ? 'Edit Doctor' : 'Add Doctor'}
        onClose={onClose}
      />
      <SettingsDialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <TextField label="Name" value={form.name} onChange={(e) => onFormChange({ name: e.target.value })} required fullWidth size="small" />
          <TextField label="Specialization" value={form.specialization} onChange={(e) => onFormChange({ specialization: e.target.value })} fullWidth size="small" placeholder="e.g. Cardiologist" />
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField label="Mobile" value={form.mobile} onChange={(e) => onFormChange({ mobile: e.target.value })} fullWidth size="small" />
            <TextField label="Email" value={form.email} onChange={(e) => onFormChange({ email: e.target.value })} fullWidth size="small" />
          </Box>
          <TextField label="Address" value={form.address} onChange={(e) => onFormChange({ address: e.target.value })} multiline rows={2} fullWidth size="small" />
        </Box>
      </SettingsDialogContent>
      <SettingsDialogActions>
        <Button size="small" onClick={onClose} sx={{ color: 'text.secondary', textTransform: 'none' }}>Cancel</Button>
        <Button size="small" variant="contained" onClick={onSave} disabled={!form.name.trim() || saving}
          sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
          {saving ? <CircularProgress size={14} sx={{ mr: 0.5 }} /> : null}
          {editing ? 'Update' : 'Create'}
        </Button>
      </SettingsDialogActions>
    </SettingsDialog>
  );
}

// ─── Main Component ───────────────────────────────────────────

export default function DoctorSettings() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [detailDoctor, setDetailDoctor] = useState<Doctor | null>(null);
  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Doctor | null>(null);
  const [form, setForm] = useState({ name: '', specialization: '', mobile: '', email: '', address: '' });
  const [saving, setSaving] = useState(false);
  const [snack, setSnack] = useState<SnackState>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { const { data } = await doctorApi.list(); setDoctors(data); }
    catch { setSnack({ msg: 'Failed to load', severity: 'error' }); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => { setEditing(null); setForm({ name: '', specialization: '', mobile: '', email: '', address: '' }); setFormDialogOpen(true); };
  const openEdit = (d: Doctor) => { setEditing(d); setForm({ name: d.name, specialization: d.specialization || '', mobile: d.mobile || '', email: d.email || '', address: d.address || '' }); setFormDialogOpen(true); };
  const closeForm = () => { setFormDialogOpen(false); setEditing(null); setForm({ name: '', specialization: '', mobile: '', email: '', address: '' }); };
  const handleFormChange = (updates: any) => setForm(f => ({ ...f, ...updates }));

  const handleSave = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      if (editing) { await doctorApi.update(editing.id, form); setSnack({ msg: 'Doctor updated', severity: 'success' }); }
      else { await doctorApi.create(form); setSnack({ msg: 'Doctor created', severity: 'success' }); }
      closeForm(); load();
    } catch { setSnack({ msg: 'Save failed', severity: 'error' }); }
    finally { setSaving(false); }
  };

  const handleDelete = (id: string, name: string) => setDeleteTarget({ id, name });

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { id } = deleteTarget;
    setDeleteTarget(null);
    try { await doctorApi.remove(id); setDetailDoctor(null); setSnack({ msg: 'Doctor deleted', severity: 'success' }); load(); }
    catch { setSnack({ msg: 'Delete failed', severity: 'error' }); }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>;

  const filteredDoctors = doctors.filter(d =>
    !search || d.name.toLowerCase().includes(search.toLowerCase()) ||
    (d.specialization || '').toLowerCase().includes(search.toLowerCase()) ||
    (d.mobile || '').toLowerCase().includes(search.toLowerCase()) ||
    (d.email || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Box>
      <PageHeader
        title="Referring Doctors"
        subtitle="Manage referring doctors and specialists"
        action={
          <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={openCreate}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
            Add Doctor
          </Button>
        }
      />
      <SearchField value={search} onChange={setSearch} placeholder="Search doctors…" />
      {filteredDoctors.length === 0 ? (
        <EmptyState icon={<LocalHospitalIcon />} message="No doctors found" />
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {filteredDoctors.map(d => (
            <SettingsCard key={d.id} onClick={() => setDetailDoctor(d)}>
              <CardRow right={<><StatusChip active={d.isActive} /><LocalHospitalIcon sx={{ fontSize: 18, color: 'text.disabled' }} /></>}>
                <CardAvatar letter={d.name} />
                <CardInfo
                  primary={d.name}
                  secondary={`${d.specialization || 'General'}${d.mobile ? ` · ${d.mobile}` : ''}`}
                />
              </CardRow>
            </SettingsCard>
          ))}
        </Box>
      )}
      <DoctorDetailDialog open={!!detailDoctor} doctor={detailDoctor}
        onClose={() => setDetailDoctor(null)} onEdit={openEdit} onDelete={handleDelete} />
      <DoctorFormDialog open={formDialogOpen} editing={editing} form={form} saving={saving}
        onClose={closeForm} onFormChange={handleFormChange} onSave={handleSave} />
      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete doctor "${deleteTarget?.name || ''}"?`}
        message="This action cannot be undone."
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
      <SettingsSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  );
}
