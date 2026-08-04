import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import CircularProgress from '@mui/material/CircularProgress';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import ScienceIcon from '@mui/icons-material/Science';
import {
  PageHeader, SearchField, SettingsCard, CardRow, CardInfo, CardAvatar,
  EmptyState, SettingsDialog, DialogHeader,
  SettingsDialogContent, SettingsDialogActions, DetailField,
  SettingsSnackbar, DeleteButton, type SnackState,
} from '../../components/settings/SettingsComponents';
import { unitApi, methodApi, sourceApi, organismApi, antibioticApi } from '../../lib/api-settings';
import ConfirmDialog from '../../components/ConfirmDialog';

interface MetaItem { id: string; name: string; code?: string; [key: string]: any; }

const tabs = ['Test Units', 'Test Methods', 'Test Sources', 'Organisms', 'Antibiotics'];
const apis = [unitApi, methodApi, sourceApi, organismApi, antibioticApi];
const nameLabels = ['Unit Name', 'Method Name', 'Source Name', 'Organism Name', 'Antibiotic Name'];
const codeLabels = ['Unit Code', 'Method Code', 'Source Code', 'Organism Code', 'Antibiotic Code'];
const tabIcons = ['Unit', 'Method', 'Source', 'Org', 'Abx'];

// ─── Item Detail Dialog ───────────────────────────────────────

function ItemDetailDialog({
  open, item, nameLabel, codeLabel, onClose, onEdit, onDelete,
}: {
  open: boolean; item: MetaItem | null; nameLabel: string; codeLabel: string;
  onClose: () => void; onEdit: (item: MetaItem) => void; onDelete: (id: string, name: string) => void;
}) {
  if (!item) return null;

  return (
    <SettingsDialog open={open} onClose={onClose} maxWidth="xs">
      <DialogHeader
        icon={<ScienceIcon />}
        title={item.name}
        subtitle={item.code ? `Code: ${item.code}` : 'No code'}
        onClose={onClose}
      />
      <SettingsDialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <DetailField label={nameLabel} value={item.name} />
          <DetailField label={codeLabel} value={item.code || '—'} mono />
        </Box>
      </SettingsDialogContent>
      <SettingsDialogActions sx={{ justifyContent: 'space-between' }}>
        <DeleteButton onClick={() => onDelete(item.id, item.name)} />
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button size="small" variant="outlined" startIcon={<EditIcon />}
            onClick={() => { onEdit(item); onClose(); }}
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

function ItemFormDialog({ open, editing, form, saving, nameLabel, codeLabel, onClose, onFormChange, onSave }: {
  open: boolean; editing: MetaItem | null; form: { name: string; code: string }; saving: boolean;
  nameLabel: string; codeLabel: string;
  onClose: () => void; onFormChange: (updates: any) => void; onSave: () => void;
}) {
  return (
    <SettingsDialog open={open} onClose={onClose} maxWidth="xs">
      <DialogHeader
        icon={<ScienceIcon />}
        title={editing ? `Edit ${nameLabel}` : `Add ${nameLabel}`}
        onClose={onClose}
      />
      <SettingsDialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <TextField label={codeLabel} value={form.code} onChange={(e) => onFormChange({ code: e.target.value })} fullWidth size="small" />
          <TextField label={nameLabel} value={form.name} onChange={(e) => onFormChange({ name: e.target.value })} required fullWidth size="small" />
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

export default function MetadataSettings() {
  const [tabIndex, setTabIndex] = useState(0);
  const [items, setItems] = useState<MetaItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [detailItem, setDetailItem] = useState<MetaItem | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MetaItem | null>(null);
  const [form, setForm] = useState({ name: '', code: '' });
  const [saving, setSaving] = useState(false);
  const [snack, setSnack] = useState<SnackState>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const api = apis[tabIndex];
  const nameLabel = nameLabels[tabIndex];
  const codeLabel = codeLabels[tabIndex];

  const load = useCallback(async () => {
    setLoading(true);
    try { const { data } = await api.list(); setItems(data); }
    catch { setSnack({ msg: 'Failed to load', severity: 'error' }); }
    finally { setLoading(false); }
  }, [api]);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => { setEditing(null); setForm({ name: '', code: '' }); setDialogOpen(true); };
  const openEdit = (item: MetaItem) => { setEditing(item); setForm({ name: item.name, code: item.code || '' }); setDialogOpen(true); };
  const closeForm = () => { setDialogOpen(false); setEditing(null); setForm({ name: '', code: '' }); };
  const handleFormChange = (updates: any) => setForm(f => ({ ...f, ...updates }));

  const handleSave = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      if (editing) { await api.update(editing.id, form); setSnack({ msg: 'Updated', severity: 'success' }); }
      else { await api.create(form); setSnack({ msg: 'Created', severity: 'success' }); }
      closeForm(); load();
    } catch { setSnack({ msg: 'Save failed', severity: 'error' }); }
    finally { setSaving(false); }
  };

  const handleDelete = (id: string, name: string) => setDeleteTarget({ id, name });

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { id } = deleteTarget;
    setDeleteTarget(null);
    try { await api.remove(id); setDetailItem(null); setSnack({ msg: 'Deleted', severity: 'success' }); load(); }
    catch { setSnack({ msg: 'Delete failed', severity: 'error' }); }
  };

  const filteredItems = items.filter(item =>
    !search || item.name.toLowerCase().includes(search.toLowerCase()) ||
    (item.code || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Box>
      <Card variant="outlined" sx={{ borderRadius: 2, mb: 2 }}>
        <Tabs value={tabIndex} onChange={(_, v) => setTabIndex(v)}
          variant="scrollable" scrollButtons="auto"
          sx={{ px: 2, borderBottom: 1, borderColor: 'divider', minHeight: 40, '& .MuiTab-root': { minHeight: 40, py: 0.5 } }}>
          {tabs.map(t => <Tab key={t} label={t} />)}
        </Tabs>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 2, pt: 1.5, pb: 0 }}>
          <SearchField value={search} onChange={setSearch} placeholder={`Search ${tabs[tabIndex].toLowerCase()}…`} sx={{ mb: 0, maxWidth: 280 }} />
          <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={openCreate}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
            Add {tabIcons[tabIndex]}
          </Button>
        </Box>
      </Card>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
      ) : filteredItems.length === 0 ? (
        <EmptyState icon={<ScienceIcon />} message={`No ${tabs[tabIndex].toLowerCase()} found`} />
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {filteredItems.map(item => (
            <SettingsCard key={item.id} onClick={() => setDetailItem(item)} accent="teal">
              <CardRow right={<ScienceIcon sx={{ fontSize: 16, color: 'text.disabled' }} />}>
                <CardAvatar letter={item.name} size={32} />
                <CardInfo
                  primary={item.name}
                  secondary={item.code || '—'}
                />
              </CardRow>
            </SettingsCard>
          ))}
        </Box>
      )}

      <ItemDetailDialog open={!!detailItem} item={detailItem}
        nameLabel={nameLabel} codeLabel={codeLabel}
        onClose={() => setDetailItem(null)} onEdit={openEdit} onDelete={handleDelete} />
      <ItemFormDialog open={dialogOpen} editing={editing} form={form} saving={saving}
        nameLabel={nameLabel} codeLabel={codeLabel}
        onClose={closeForm} onFormChange={handleFormChange} onSave={handleSave} />
      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete "${deleteTarget?.name || ''}"?`}
        message="This action cannot be undone."
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
      <SettingsSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  );
}
