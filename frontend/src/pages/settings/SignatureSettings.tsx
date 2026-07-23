import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import TextField from '@mui/material/TextField';
import Avatar from '@mui/material/Avatar';
import Chip from '@mui/material/Chip';
import Switch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';
import Divider from '@mui/material/Divider';
import CircularProgress from '@mui/material/CircularProgress';
import { useTheme } from '@mui/material/styles';

import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import CloseIcon from '@mui/icons-material/Close';
import BadgeIcon from '@mui/icons-material/Badge';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import ManageAccountsIcon from '@mui/icons-material/ManageAccounts';

import {
  SettingsDialog, DialogHeader, SettingsDialogContent, SettingsDialogActions,
  SettingsSnackbar, SettingsCard, CardRow, CardInfo, CardAvatar,
  EmptyState, type SnackState,
} from '../../components/settings/SettingsComponents';
import { deptApi, signatureApi } from '../../lib/api-settings';
import type { Department } from '../../types';

// ─── Types ────────────────────────────────────────────────────

interface SignatureEntry {
  id: string;
  departmentId: string;
  label: string;
  name: string;
  designation: string | null;
  nmcNo: string | null;
  qualification: string | null;
  signatureImage: string | null;
  sortOrder: number;
  isActive: boolean;
}

interface DeptSignatureGroup {
  department: { id: string; name: string };
  signatures: SignatureEntry[];
}

const EMPTY_FORM = {
  label: '',
  name: '',
  designation: '',
  nmcNo: '',
  qualification: '',
  signatureImage: '',
  sortOrder: 0,
};

// ─── Signature Form Dialog ────────────────────────────────────

function SignatureFormDialog({
  open, editingId, form, saving, isDark,
  onClose, onFormChange, onImageUpload, onSave,
}: {
  open: boolean; editingId: string | null; form: any; saving: boolean; isDark: boolean;
  onClose: () => void; onFormChange: (updates: any) => void;
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void; onSave: () => void;
}) {
  return (
    <SettingsDialog open={open} onClose={onClose}>
      <DialogHeader
        icon={<BadgeIcon />}
        title={editingId ? 'Edit Signature' : 'Add Signature'}
        onClose={onClose}
      />
      <SettingsDialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <TextField label="Role Label" value={form.label} onChange={(e) => onFormChange({ label: e.target.value })}
            placeholder="e.g. Pathologist, Lab Manager" size="small" fullWidth required
            helperText="This appears as the role title on the report" />
          <TextField label="Full Name" value={form.name} onChange={(e) => onFormChange({ name: e.target.value })}
            placeholder="e.g. Dr. Ram Thapa" size="small" fullWidth required />
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
            <TextField label="Designation" value={form.designation} onChange={(e) => onFormChange({ designation: e.target.value })}
              placeholder="e.g. MD Pathologist" size="small" fullWidth />
            <TextField label="NMC Number" value={form.nmcNo} onChange={(e) => onFormChange({ nmcNo: e.target.value })}
              placeholder="e.g. NMC-4521" size="small" fullWidth />
          </Box>
          <TextField label="Qualification" value={form.qualification} onChange={(e) => onFormChange({ qualification: e.target.value })}
            placeholder="e.g. MBBS, MD Pathology" size="small" fullWidth />
          <TextField label="Sort Order" type="number" value={form.sortOrder}
            onChange={(e) => onFormChange({ sortOrder: parseInt(e.target.value) || 0 })} size="small" fullWidth />

          {/* Digital Signature Upload */}
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', mb: 0.5, display: 'block' }}>
              Digital Signature Image
            </Typography>
            {form.signatureImage ? (
              <Box sx={{
                display: 'flex', alignItems: 'center', gap: 1.5, p: 1, borderRadius: 1.5,
                bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#FAFBFC',
                border: '1px solid', borderColor: 'divider',
              }}>
                <Box sx={{ width: 100, height: 60, bgcolor: '#fff', borderRadius: 1, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid', borderColor: 'divider' }}>
                  <img src={form.signatureImage} alt="Signature preview" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                </Box>
                <Box>
                  <Button size="small" variant="outlined" component="label" sx={{ textTransform: 'none', fontSize: '0.75rem' }}>
                    Change Image
                    <input type="file" hidden accept="image/*" onChange={onImageUpload} />
                  </Button>
                  <Button size="small" color="error" onClick={() => onFormChange({ signatureImage: '' })}
                    sx={{ textTransform: 'none', fontSize: '0.75rem', ml: 1 }}>
                    Remove
                  </Button>
                </Box>
              </Box>
            ) : (
              <Button variant="outlined" component="label" startIcon={<CloudUploadIcon />}
                sx={{ textTransform: 'none', borderRadius: 1.5, fontSize: '0.75rem', p: 1.5, width: '100%', borderStyle: 'dashed' }}>
                Upload Signature Image
                <input type="file" hidden accept="image/*" onChange={onImageUpload} />
              </Button>
            )}
          </Box>
        </Box>
      </SettingsDialogContent>
      <SettingsDialogActions>
        <Button size="small" onClick={onClose} sx={{ color: 'text.secondary', textTransform: 'none' }}>Cancel</Button>
        <Button size="small" variant="contained" onClick={onSave} disabled={saving}
          sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
          {saving ? <CircularProgress size={14} sx={{ mr: 0.5 }} /> : null}
          {editingId ? 'Update' : 'Create'}
        </Button>
      </SettingsDialogActions>
    </SettingsDialog>
  );
}

// ─── Department Signatures Dialog ─────────────────────────────

function DeptSignaturesDialog({
  open, department, signatures, isDark,
  onClose, onAdd, onEdit, onDelete, onToggleActive,
}: {
  open: boolean; department: { id: string; name: string } | null; signatures: SignatureEntry[]; isDark: boolean;
  onClose: () => void; onAdd: () => void; onEdit: (sig: SignatureEntry) => void;
  onDelete: (id: string) => void; onToggleActive: (id: string, active: boolean) => void;
}) {
  return (
    <SettingsDialog open={open} onClose={onClose} maxHeight="85vh">
      <DialogHeader
        icon={<Avatar sx={{ width: 32, height: 32, bgcolor: '#0D9488', fontSize: '0.75rem', fontWeight: 700 }}>{department?.name?.charAt(0) || 'D'}</Avatar>}
        title={department?.name || 'Department'}
        subtitle={`${signatures.filter(s => s.isActive).length} active · ${signatures.length} total`}
        onClose={onClose}
        action={
          <Button size="small" variant="contained" startIcon={<AddIcon />} onClick={onAdd}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.7rem' }}>
            Add
          </Button>
        }
      />
      <SettingsDialogContent sx={{ px: 2, py: 2 }}>
        {signatures.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <BadgeIcon sx={{ fontSize: 40, color: 'text.disabled', mb: 1 }} />
            <Typography variant="body2" sx={{ color: 'text.disabled' }}>No signatures configured for this department.</Typography>
            <Button size="small" variant="outlined" startIcon={<AddIcon />} onClick={onAdd}
              sx={{ mt: 1.5, borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>
              Add First Signature
            </Button>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
            {signatures.map((sig, idx) => (
              <Box key={sig.id}>
                <Box sx={{
                  display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, borderRadius: 1.5,
                  bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#FAFBFC',
                  border: '1px solid', borderColor: 'divider',
                  opacity: sig.isActive ? 1 : 0.5,
                  transition: 'opacity 0.15s ease',
                }}>
                  {/* Close/Remove button */}
                  <Box
                    onClick={() => onDelete(sig.id)}
                    sx={{ width: 22, height: 22, borderRadius: '50%', bgcolor: '#FEE2E2', color: '#DC2626', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0, '&:hover': { bgcolor: '#FECACA' } }}
                  >
                    <CloseIcon sx={{ fontSize: 12 }} />
                  </Box>

                  {/* Signature image */}
                  <Box sx={{
                    width: 55, height: 32, borderRadius: 1, bgcolor: '#fff', border: '1px solid', borderColor: 'divider',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0,
                  }}>
                    {sig.signatureImage ? (
                      <img src={sig.signatureImage} alt="sig" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                    ) : (
                      <Typography sx={{ fontSize: '0.45rem', color: 'text.disabled' }}>No img</Typography>
                    )}
                  </Box>

                  {/* Name and details */}
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                      <Typography sx={{ fontWeight: 600, fontSize: '0.8125rem' }}>{sig.name}</Typography>
                      {!sig.isActive && (
                        <Chip label="Inactive" size="small" sx={{ height: 16, fontSize: '0.5rem', fontWeight: 700, bgcolor: '#FEF2F2', color: '#DC2626' }} />
                      )}
                      <Chip label={sig.label} size="small" sx={{ height: 18, fontSize: '0.5625rem', fontWeight: 600, bgcolor: '#0D948810', color: '#0D9488' }} />
                      <Typography variant="caption" sx={{ color: 'text.disabled' }}>#{sig.sortOrder}</Typography>
                    </Box>
                    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                      {[sig.designation, sig.qualification, sig.nmcNo].filter(Boolean).join(' · ') || 'No details'}
                    </Typography>
                  </Box>

                  {/* Actions */}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25, flexShrink: 0 }}>
                    <FormControlLabel
                      control={<Switch size="small" checked={sig.isActive}
                        onChange={(e) => { e.stopPropagation(); onToggleActive(sig.id, e.target.checked); }}
                        sx={{ '& .MuiSwitch-thumb': { width: 12, height: 12 }, '& .MuiSwitch-track': { borderRadius: 6 } }} />}
                      label="" sx={{ m: 0 }} />
                    <Box onClick={() => onEdit(sig)} sx={{ cursor: 'pointer', color: 'text.secondary', display: 'flex' }}>
                      <EditIcon sx={{ fontSize: 16 }} />
                    </Box>
                    <Box onClick={() => onDelete(sig.id)} sx={{ cursor: 'pointer', color: 'error.main', display: 'flex' }}>
                      <CloseIcon sx={{ fontSize: 14 }} />
                    </Box>
                  </Box>
                </Box>
                {idx < signatures.length - 1 && <Divider sx={{ my: 0.5 }} />}
              </Box>
            ))}
          </Box>
        )}
      </SettingsDialogContent>
      <SettingsDialogActions>
        <Button size="small" onClick={onClose} sx={{ color: 'text.secondary', textTransform: 'none' }}>Close</Button>
      </SettingsDialogActions>
    </SettingsDialog>
  );
}

// ─── Main Component ───────────────────────────────────────────

export default function SignatureSettings() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const [departments, setDepartments] = useState<Department[]>([]);
  const [groups, setGroups] = useState<DeptSignatureGroup[]>([]);
  const [loading, setLoading] = useState(true);

  const [deptDialogDept, setDeptDialogDept] = useState<{ id: string; name: string } | null>(null);
  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM, departmentId: '' });
  const [saving, setSaving] = useState(false);
  const [snack, setSnack] = useState<SnackState>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [deptRes, sigRes] = await Promise.all([deptApi.list(), signatureApi.listGrouped()]);
      setDepartments(deptRes.data);
      setGroups(sigRes.data);
    } catch { setSnack({ msg: 'Failed to load data', severity: 'error' }); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const getSignaturesForDept = (deptId: string): SignatureEntry[] => {
    const group = groups.find(g => g.department.id === deptId);
    return group?.signatures || [];
  };

  const openDeptDialog = (dept: Department) => setDeptDialogDept({ id: dept.id, name: dept.name });
  const closeDeptDialog = () => setDeptDialogDept(null);

  const openCreate = () => {
    if (!deptDialogDept) return;
    setEditingId(null);
    setForm({ ...EMPTY_FORM, departmentId: deptDialogDept.id });
    setFormDialogOpen(true);
  };

  const openEdit = (sig: SignatureEntry) => {
    setEditingId(sig.id);
    setForm({
      departmentId: sig.departmentId, label: sig.label, name: sig.name,
      designation: sig.designation || '', nmcNo: sig.nmcNo || '', qualification: sig.qualification || '',
      signatureImage: sig.signatureImage || '', sortOrder: sig.sortOrder,
    });
    setFormDialogOpen(true);
  };

  const closeFormDialog = () => { setFormDialogOpen(false); setEditingId(null); setForm({ ...EMPTY_FORM, departmentId: '' }); };
  const handleFormChange = (updates: any) => setForm(prev => ({ ...prev, ...updates }));

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => { const result = ev.target?.result as string; setForm(prev => ({ ...prev, signatureImage: result })); };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!form.label.trim() || !form.name.trim()) { setSnack({ msg: 'Label and Name are required', severity: 'error' }); return; }
    setSaving(true);
    try {
      if (editingId) { await signatureApi.update(editingId, form); setSnack({ msg: 'Signature updated', severity: 'success' }); }
      else { await signatureApi.create(form); setSnack({ msg: 'Signature created', severity: 'success' }); }
      closeFormDialog(); load();
    } catch { setSnack({ msg: 'Failed to save signature', severity: 'error' }); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this signature?')) return;
    try { await signatureApi.remove(id); setSnack({ msg: 'Signature deleted', severity: 'success' }); load(); }
    catch { setSnack({ msg: 'Failed to delete', severity: 'error' }); }
  };

  const handleToggleActive = async (id: string, active: boolean) => {
    try { await signatureApi.update(id, { isActive: active }); setSnack({ msg: `Signature ${active ? 'activated' : 'deactivated'}`, severity: 'success' }); load(); }
    catch { setSnack({ msg: 'Failed to update status', severity: 'error' }); }
  };

  return (
    <Box>
      <PageHeader
        title="Department Signatures"
        subtitle="Configure signatories for each department's report"
      />

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress size={32} /></Box>
      ) : departments.length === 0 ? (
        <EmptyState icon={<BadgeIcon />} message="No departments found. Create departments first." />
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {departments.map((dept) => {
            const sigs = getSignaturesForDept(dept.id);
            const activeCount = sigs.filter(s => s.isActive).length;

            return (
              <SettingsCard key={dept.id} onClick={() => openDeptDialog(dept)}>
                <CardRow right={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Chip label={activeCount > 0 ? `${activeCount} signer${activeCount > 1 ? 's' : ''}` : 'No signers'}
                      size="small" sx={{
                        height: 20, fontSize: '0.6rem', fontWeight: 600,
                        bgcolor: activeCount > 0 ? '#0D948810' : '#F1F5F9',
                        color: activeCount > 0 ? '#0D9488' : '#94A3B8',
                      }} />
                    <ManageAccountsIcon sx={{ fontSize: 18, color: 'text.disabled' }} />
                  </Box>
                }>
                  <CardAvatar letter={dept.name} />
                  <CardInfo primary={dept.name} secondary={`${activeCount} active · ${sigs.length} total`} />
                </CardRow>
              </SettingsCard>
            );
          })}
        </Box>
      )}

      <DeptSignaturesDialog
        open={!!deptDialogDept} department={deptDialogDept}
        signatures={deptDialogDept ? getSignaturesForDept(deptDialogDept.id) : []}
        isDark={isDark}
        onClose={closeDeptDialog} onAdd={openCreate} onEdit={openEdit}
        onDelete={handleDelete} onToggleActive={handleToggleActive}
      />

      <SignatureFormDialog
        open={formDialogOpen} editingId={editingId} form={form} saving={saving} isDark={isDark}
        onClose={closeFormDialog} onFormChange={handleFormChange}
        onImageUpload={handleImageUpload} onSave={handleSave}
      />

      <SettingsSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  );
}
