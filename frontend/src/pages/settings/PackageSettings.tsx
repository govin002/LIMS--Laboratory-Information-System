import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Autocomplete from '@mui/material/Autocomplete';
import Chip from '@mui/material/Chip';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import CircularProgress from '@mui/material/CircularProgress';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import InventoryIcon from '@mui/icons-material/Inventory';
import {
  PageHeader, SearchField, SettingsCard, CardRow, CardInfo, CardAvatar,
  StatusChip, EmptyState, SettingsDialog, DialogHeader,
  SettingsDialogContent, SettingsDialogActions, DetailField,
  SettingsSnackbar, DeleteButton, type SnackState,
} from '../../components/settings/SettingsComponents';
import Typography from '@mui/material/Typography';
import { packageApi, testApi } from '../../lib/api-settings';
import type { TestPackage, LaboratoryTest } from '../../types';
import ConfirmDialog from '../../components/ConfirmDialog';

// ─── Package Detail Dialog ────────────────────────────────────

function PackageDetailDialog({
  open, pkg, onClose, onEdit, onDelete,
}: {
  open: boolean; pkg: TestPackage | null; onClose: () => void;
  onEdit: (pkg: TestPackage) => void; onDelete: (id: string, name: string) => void;
}) {
  if (!pkg) return null;

  return (
    <SettingsDialog open={open} onClose={onClose}>
      <DialogHeader
        icon={<InventoryIcon />}
        title={pkg.name}
        subtitle={pkg.code}
        onClose={onClose}
      />
      <SettingsDialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <DetailField label="Name" value={pkg.name} />
          <DetailField label="Code" value={pkg.code} mono />
          <DetailField label="Description" value={pkg.description || 'No description'} />
          <DetailField label="Price" value={`रू ${pkg.price?.toLocaleString()}`} />
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Included Tests ({pkg.tests?.length || 0})
            </Typography>
            <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mt: 0.5 }}>
              {(pkg.tests || []).map((t: any) => (
                <Chip key={t.test?.id || t.testId} label={t.test?.name || t.name || t.testId}
                  size="small" variant="outlined" sx={{ height: 20, fontSize: '0.65rem' }} />
              ))}
              {(!pkg.tests || pkg.tests.length === 0) && (
                <Typography variant="caption" sx={{ color: 'text.disabled' }}>No tests included</Typography>
              )}
            </Box>
          </Box>
          <DetailField label="Status" value={pkg.isActive ? 'Active' : 'Inactive'} chip="status" />
        </Box>
      </SettingsDialogContent>
      <SettingsDialogActions sx={{ justifyContent: 'space-between' }}>
        <DeleteButton onClick={() => onDelete(pkg.id, pkg.name)} />
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button size="small" variant="outlined" startIcon={<EditIcon />}
            onClick={() => { onEdit(pkg); onClose(); }}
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

function PackageFormDialog({ open, editing, form, saving, tests, onClose, onFormChange, onSave }: {
  open: boolean; editing: TestPackage | null;
  form: { code: string; name: string; description: string; price: number; isActive: boolean; testIds: string[] }; saving: boolean;
  tests: LaboratoryTest[]; onClose: () => void; onFormChange: (updates: any) => void; onSave: () => void;
}) {
  const selectedTests = tests.filter(t => form.testIds.includes(t.id));

  return (
    <SettingsDialog open={open} onClose={onClose}>
      <DialogHeader
        icon={<InventoryIcon />}
        title={editing ? 'Edit Package' : 'Add Package'}
        onClose={onClose}
      />
      <SettingsDialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField label="Code" value={form.code} onChange={(e) => onFormChange({ code: e.target.value })} required fullWidth size="small" />
            <TextField label="Name" value={form.name} onChange={(e) => onFormChange({ name: e.target.value })} required fullWidth size="small" />
          </Box>
          <TextField label="Description" value={form.description} onChange={(e) => onFormChange({ description: e.target.value })} multiline rows={2} fullWidth size="small" />
          <TextField label="Price (NPR)" type="number" value={form.price}
            onChange={(e) => onFormChange({ price: Number(e.target.value) })} fullWidth size="small"
            onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }} />
          <FormControlLabel control={<Switch size="small" checked={form.isActive} onChange={(e) => onFormChange({ isActive: e.target.checked })} />} label="Active" />
          <Autocomplete multiple size="small" options={tests} value={selectedTests}
            getOptionLabel={(o) => `${o.code} — ${o.name}`}
            onChange={(_, v) => onFormChange({ testIds: v.map(x => x.id) })}
            renderInput={(p) => <TextField {...p} label="Included Tests" size="small" />}
            renderTags={(value, getTagProps) =>
              value.map((option, index) => (
                <Chip label={`${option.code}`} size="small" {...getTagProps({ index })} key={option.id} sx={{ height: 20, fontSize: '0.65rem' }} />
              ))
            }
          />
        </Box>
      </SettingsDialogContent>
      <SettingsDialogActions>
        <Button size="small" onClick={onClose} sx={{ color: 'text.secondary', textTransform: 'none' }}>Cancel</Button>
        <Button size="small" variant="contained" onClick={onSave}
          disabled={!form.name.trim() || !form.code.trim() || saving}
          sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
          {saving ? <CircularProgress size={14} sx={{ mr: 0.5 }} /> : null}
          {editing ? 'Update' : 'Create'}
        </Button>
      </SettingsDialogActions>
    </SettingsDialog>
  );
}

// ─── Main Component ───────────────────────────────────────────

export default function PackageSettings() {
  const [packages, setPackages] = useState<TestPackage[]>([]);
  const [tests, setTests] = useState<LaboratoryTest[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [detailPkg, setDetailPkg] = useState<TestPackage | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TestPackage | null>(null);
  const [form, setForm] = useState({ code: '', name: '', description: '', price: 0, isActive: true, testIds: [] as string[] });
  const [saving, setSaving] = useState(false);
  const [snack, setSnack] = useState<SnackState>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { const [p, t] = await Promise.all([packageApi.list(), testApi.active()]); setPackages(p.data); setTests(t.data); }
    catch { setSnack({ msg: 'Failed to load', severity: 'error' }); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => { setEditing(null); setForm({ code: '', name: '', description: '', price: 0, isActive: true, testIds: [] }); setDialogOpen(true); };
  const openEdit = (pkg: TestPackage) => {
    setEditing(pkg);
    setForm({
      code: pkg.code, name: pkg.name, description: pkg.description || '', price: pkg.price, isActive: pkg.isActive,
      testIds: pkg.tests?.map((t: any) => t.test?.id || t.testId) || [],
    });
    setDialogOpen(true);
  };
  const closeForm = () => { setDialogOpen(false); setEditing(null); setForm({ code: '', name: '', description: '', price: 0, isActive: true, testIds: [] }); };
  const handleFormChange = (updates: any) => setForm(f => ({ ...f, ...updates }));

  const handleSave = async () => {
    if (!form.name.trim() || !form.code.trim()) return;
    setSaving(true);
    try {
      if (editing) { await packageApi.update(editing.id, form); setSnack({ msg: 'Package updated', severity: 'success' }); }
      else { await packageApi.create(form); setSnack({ msg: 'Package created', severity: 'success' }); }
      closeForm(); load();
    } catch { setSnack({ msg: 'Save failed', severity: 'error' }); }
    finally { setSaving(false); }
  };

  const handleDelete = (id: string, name: string) => setDeleteTarget({ id, name });

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { id } = deleteTarget;
    setDeleteTarget(null);
    try { await packageApi.remove(id); setDetailPkg(null); setSnack({ msg: 'Package deleted', severity: 'success' }); load(); }
    catch { setSnack({ msg: 'Delete failed', severity: 'error' }); }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>;

  const filteredPackages = packages.filter(pkg =>
    !search || pkg.name.toLowerCase().includes(search.toLowerCase()) || pkg.code.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Box>
      <PageHeader
        title="Test Packages"
        subtitle="Group tests into billable packages"
        action={
          <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={openCreate}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
            Add Package
          </Button>
        }
      />
      <SearchField value={search} onChange={setSearch} placeholder="Search packages…" />
      {filteredPackages.length === 0 ? (
        <EmptyState icon={<InventoryIcon />} message="No packages found" />
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {filteredPackages.map(pkg => (
            <SettingsCard key={pkg.id} onClick={() => setDetailPkg(pkg)}>
              <CardRow right={<><StatusChip active={pkg.isActive} /><InventoryIcon sx={{ fontSize: 18, color: 'text.disabled' }} /></>}>
                <CardAvatar letter={pkg.name} />
                <CardInfo
                  primary={pkg.name}
                  secondary={`${pkg.code} · रू ${pkg.price?.toLocaleString()} · ${(pkg.tests || []).length} tests`}
                />
              </CardRow>
            </SettingsCard>
          ))}
        </Box>
      )}
      <PackageDetailDialog open={!!detailPkg} pkg={detailPkg}
        onClose={() => setDetailPkg(null)} onEdit={openEdit} onDelete={handleDelete} />
      <PackageFormDialog open={dialogOpen} editing={editing} form={form} saving={saving} tests={tests}
        onClose={closeForm} onFormChange={handleFormChange} onSave={handleSave} />
      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete package "${deleteTarget?.name || ''}"?`}
        message="This action cannot be undone."
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
      <SettingsSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  );
}
