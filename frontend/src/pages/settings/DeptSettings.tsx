import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import BusinessIcon from '@mui/icons-material/Business';
import {
  PageHeader, SearchField, SettingsCard, CardRow, CardInfo, CardAvatar,
  StatusChip, EmptyState, SettingsDialog, DialogHeader,
  SettingsDialogContent, SettingsDialogActions, DetailField,
  SettingsSnackbar, DeleteButton, type SnackState,
} from '../../components/settings/SettingsComponents';
import { deptApi } from '../../lib/api-settings';
import type { Department } from '../../types';
import ConfirmDialog from '../../components/ConfirmDialog';

// ─── Dept Detail Dialog ───────────────────────────────────────

function DeptDetailDialog({
  open, department, onClose, onEdit, onDelete,
}: {
  open: boolean; department: Department | null; onClose: () => void;
  onEdit: (d: Department) => void; onDelete: (id: string, name: string) => void;
}) {
  if (!department) return null;

  return (
    <SettingsDialog open={open} onClose={onClose} maxWidth="xs">
      <DialogHeader
        icon={<BusinessIcon />}
        title={department.name}
        subtitle={department.code ? `Code: ${department.code}` : 'No code'}
        onClose={onClose}
      />
      <SettingsDialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <DetailField label="Name" value={department.name} />
          <DetailField label="Code" value={department.code || '—'} mono />
          <DetailField label="Description" value={department.description || 'No description'} />
          <DetailField label="Display Order" value={String(department.sortOrder ?? 0)} />
          <DetailField label="Status" value={department.isActive ? 'Active' : 'Inactive'} chip="status" />
        </Box>
      </SettingsDialogContent>
      <SettingsDialogActions sx={{ justifyContent: 'space-between' }}>
        <DeleteButton onClick={() => onDelete(department.id, department.name)} />
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button size="small" variant="outlined" startIcon={<EditIcon />}
            onClick={() => { onEdit(department); onClose(); }}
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

interface DeptForm {
  name: string; code: string; description: string; sortOrder: number;
}

function DeptFormDialog({ open, editing, form, saving, onClose, onFormChange, onSave }: {
  open: boolean; editing: Department | null;
  form: DeptForm; saving: boolean;
  onClose: () => void; onFormChange: (updates: any) => void; onSave: () => void;
}) {
  return (
    <SettingsDialog open={open} onClose={onClose}>
      <DialogHeader
        icon={<BusinessIcon />}
        title={editing ? 'Edit Department' : 'Add Department'}
        onClose={onClose}
      />
      <SettingsDialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <TextField label="Name" value={form.name} onChange={(e) => onFormChange({ name: e.target.value })} required fullWidth size="small" />
          <TextField label="Code" value={form.code} onChange={(e) => onFormChange({ code: e.target.value })} fullWidth size="small" placeholder="e.g. HEM" />
          <TextField label="Description" value={form.description} onChange={(e) => onFormChange({ description: e.target.value })} multiline rows={2} fullWidth size="small" />
          <TextField label="Display Order" type="number" value={form.sortOrder}
            onChange={(e) => onFormChange({ sortOrder: Number(e.target.value) })} fullWidth size="small"
            placeholder="Lower = first"
            onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }} />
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

const EMPTY_FORM: DeptForm = { name: '', code: '', description: '', sortOrder: 0 };

export default function DeptSettings() {
  const [depts, setDepts] = useState<Department[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [detailDept, setDetailDept] = useState<Department | null>(null);
  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [form, setForm] = useState<DeptForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [snack, setSnack] = useState<SnackState>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { const { data } = await deptApi.list(); setDepts(data); }
    catch { setSnack({ msg: 'Failed to load departments', severity: 'error' }); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM });
    setFormDialogOpen(true);
  };
  const openEdit = (d: Department) => {
    setEditing(d);
    setForm({ name: d.name, code: d.code || '', description: d.description || '', sortOrder: d.sortOrder ?? 0 });
    setFormDialogOpen(true);
  };
  const closeForm = () => {
    setFormDialogOpen(false); setEditing(null);
    setForm({ ...EMPTY_FORM });
  };
  const handleFormChange = (updates: any) => setForm(f => ({ ...f, ...updates }));

  const handleSave = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      if (editing) { await deptApi.update(editing.id, form); setSnack({ msg: 'Department updated', severity: 'success' }); }
      else { await deptApi.create(form); setSnack({ msg: 'Department created', severity: 'success' }); }
      closeForm(); load();
    } catch { setSnack({ msg: 'Save failed', severity: 'error' }); }
    finally { setSaving(false); }
  };

  const handleDelete = (id: string, name: string) => setDeleteTarget({ id, name });

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { id } = deleteTarget;
    setDeleteTarget(null);
    try { await deptApi.remove(id); setDetailDept(null); setSnack({ msg: 'Department deleted', severity: 'success' }); load(); }
    catch { setSnack({ msg: 'Delete failed — may have tests assigned', severity: 'error' }); }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>;

  const filteredDepts = depts.filter(d =>
    !search || d.name.toLowerCase().includes(search.toLowerCase()) ||
    (d.code || '').toLowerCase().includes(search.toLowerCase()) ||
    (d.description || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Box>
      <PageHeader
        title="Departments"
        subtitle="Manage laboratory departments"
        action={
          <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={openCreate}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
            Add Department
          </Button>
        }
      />

      <SearchField value={search} onChange={setSearch} placeholder="Search departments…" />

      {filteredDepts.length === 0 ? (
        <EmptyState icon={<BusinessIcon />} message="No departments found" />
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {filteredDepts.map(d => (
            <SettingsCard key={d.id} onClick={() => setDetailDept(d)}>
              <CardRow right={<><StatusChip active={d.isActive} /><BusinessIcon sx={{ fontSize: 18, color: 'text.disabled' }} /></>}>
                <CardAvatar letter={d.name} />
                <CardInfo
                  primary={d.name}
                  secondary={`${d.code ? `Code: ${d.code}` : 'No code'}${d.description ? ` · ${d.description.length > 30 ? `${d.description.slice(0, 30)}…` : d.description}` : ''}${typeof d.sortOrder === 'number' ? ` · Order: ${d.sortOrder}` : ''}`}
                />
              </CardRow>
            </SettingsCard>
          ))}
        </Box>
      )}

      <DeptDetailDialog open={!!detailDept} department={detailDept}
        onClose={() => setDetailDept(null)} onEdit={openEdit} onDelete={handleDelete} />
      <DeptFormDialog open={formDialogOpen} editing={editing} form={form} saving={saving}
        onClose={closeForm} onFormChange={handleFormChange} onSave={handleSave} />
      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete department "${deleteTarget?.name || ''}"?`}
        message="This action cannot be undone. Departments with assigned tests cannot be deleted."
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
      <SettingsSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  );
}
