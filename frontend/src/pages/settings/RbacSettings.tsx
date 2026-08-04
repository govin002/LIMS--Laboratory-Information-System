import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import SecurityIcon from '@mui/icons-material/Security';
import { useTheme } from '@mui/material/styles';
import {
  PageHeader, SearchField, SettingsCard, CardRow, CardInfo, CardAvatar,
  EmptyState, SettingsDialog, DialogHeader,
  SettingsDialogContent, SettingsDialogActions, DetailField,
  SettingsSnackbar, DeleteButton, type SnackState,
} from '../../components/settings/SettingsComponents';
import { rbacApi } from '../../lib/api-settings';
import ConfirmDialog from '../../components/ConfirmDialog';

// ─── Role Permissions Dialog ──────────────────────────────────

function RolePermissionsDialog({
  open, role, permissions, selectedPerms, onClose, onTogglePerm, onSavePerms,
  onSelectAll, allPermIds, onEdit, onDelete,
}: {
  open: boolean; role: any | null; permissions: Record<string, any[]>;
  selectedPerms: string[]; onClose: () => void; onTogglePerm: (permId: string) => void;
  onSavePerms: (roleId: string) => void; onSelectAll: (ids: string[]) => void;
  allPermIds: string[]; onEdit: (role: any) => void; onDelete: (id: string, name: string) => void;
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  if (!role) return null;

  const permCount = role.rolePermissions?.length || 0;
  const userCount = role._count?.userRoles || 0;
  const allSelected = selectedPerms.length === allPermIds.length;

  return (
    <SettingsDialog open={open} onClose={onClose} maxWidth="md" maxHeight="85vh">
      <DialogHeader
        icon={<SecurityIcon />}
        title={role.name}
        subtitle={`${userCount} users · ${permCount} permissions`}
        onClose={onClose}
        action={
          <Button size="small" variant="text"
            onClick={() => onSelectAll(allSelected ? [] : allPermIds)}
            sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.7rem' }}>
            {allSelected ? 'Deselect All' : 'Select All'}
          </Button>
        }
      />
      <SettingsDialogContent sx={{ px: 2, py: 2 }}>
        {/* Role Info */}
        <Box sx={{ mb: 2, px: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>{role.description || 'No description'}</Typography>
            {role.isSystem && <Chip label="SYSTEM" size="small" color="info" variant="outlined" sx={{ height: 18, fontSize: '0.55rem' }} />}
          </Box>
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            <Button size="small" variant="outlined" startIcon={<EditIcon />}
              onClick={() => { onEdit(role); }}
              sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.65rem' }}>
              Edit
            </Button>
            {!role.isSystem && <DeleteButton onClick={() => onDelete(role.id, role.name)} />}
          </Box>
        </Box>

        {/* Permissions */}
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, px: 1 }}>Permissions</Typography>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {Object.entries(permissions).length === 0 && (
            <Typography variant="body2" sx={{ color: 'text.disabled', textAlign: 'center', py: 2 }}>No permissions available</Typography>
          )}
          {Object.entries(permissions).map(([resource, perms]) => (
            <Card key={resource} variant="outlined" sx={{ borderRadius: 1.5, bgcolor: isDark ? 'rgba(255,255,255,0.02)' : '#FAFBFC' }}>
              <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: 'text.secondary', mb: 0.75, display: 'block' }}>
                  {resource}
                </Typography>
                <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                  {perms.map(p => (
                    <Chip key={p.id} label={p.action} size="small"
                      color={selectedPerms.includes(p.id) ? 'primary' : 'default'}
                      variant={selectedPerms.includes(p.id) ? 'filled' : 'outlined'}
                      onClick={() => onTogglePerm(p.id)}
                      sx={{ cursor: 'pointer', fontWeight: 600, fontSize: '0.65rem' }} />
                  ))}
                </Box>
              </CardContent>
            </Card>
          ))}
        </Box>
      </SettingsDialogContent>
      <SettingsDialogActions sx={{ justifyContent: 'space-between' }}>
        <Button size="small" onClick={onClose} sx={{ color: 'text.secondary', textTransform: 'none' }}>Cancel</Button>
        <Button size="small" variant="contained" onClick={() => onSavePerms(role.id)}
          sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
          Save Permissions
        </Button>
      </SettingsDialogActions>
    </SettingsDialog>
  );
}

// ─── Form Dialog ───────────────────────────────────────────────

function RoleFormDialog({ open, editing, form, saving, onClose, onFormChange, onSave }: {
  open: boolean; editing: any | null; form: { name: string; description: string }; saving: boolean;
  onClose: () => void; onFormChange: (updates: any) => void; onSave: () => void;
}) {
  return (
    <SettingsDialog open={open} onClose={onClose} maxWidth="xs">
      <DialogHeader icon={<SecurityIcon />} title={editing ? 'Edit Role' : 'Add Role'} onClose={onClose} />
      <SettingsDialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <TextField label="Role Name" value={form.name} onChange={(e) => onFormChange({ name: e.target.value })} required fullWidth size="small" />
          <TextField label="Description" value={form.description} onChange={(e) => onFormChange({ description: e.target.value })} fullWidth multiline rows={2} size="small" />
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

export default function RbacSettings() {
  const [roles, setRoles] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<Record<string, any[]>>({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [permsDialogRole, setPermsDialogRole] = useState<any | null>(null);
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [snack, setSnack] = useState<SnackState>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { const [r, p] = await Promise.all([rbacApi.getRoles(), rbacApi.getPermissions()]); setRoles(r.data); setPermissions(p.data); }
    catch { setSnack({ msg: 'Failed to load', severity: 'error' }); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => { setEditing(null); setForm({ name: '', description: '' }); setDialogOpen(true); };
  const openEdit = (role: any) => { setEditing(role); setForm({ name: role.name, description: role.description || '' }); setDialogOpen(true); };
  const closeForm = () => { setDialogOpen(false); setEditing(null); setForm({ name: '', description: '' }); };
  const handleFormChange = (updates: any) => setForm(f => ({ ...f, ...updates }));

  const handleSave = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      if (editing) { await rbacApi.updateRole(editing.id, form); setSnack({ msg: 'Role updated', severity: 'success' }); }
      else { await rbacApi.createRole(form); setSnack({ msg: 'Role created', severity: 'success' }); }
      closeForm(); load();
    } catch { setSnack({ msg: 'Save failed', severity: 'error' }); }
    finally { setSaving(false); }
  };

  const handleDelete = (id: string, name: string) => setDeleteTarget({ id, name });

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { id } = deleteTarget;
    setDeleteTarget(null);
    try { await rbacApi.deleteRole(id); setPermsDialogRole(null); setSnack({ msg: 'Role deleted', severity: 'success' }); load(); }
    catch { setSnack({ msg: 'Delete failed', severity: 'error' }); }
  };

  const openPermsDialog = (role: any) => { setPermsDialogRole(role); setSelectedPerms(role.rolePermissions?.map((rp: any) => rp.permission.id) || []); };
  const togglePerm = (permId: string) => setSelectedPerms(prev => prev.includes(permId) ? prev.filter(id => id !== permId) : [...prev, permId]);
  const savePermissions = async (roleId: string) => {
    try { await rbacApi.setPermissions(roleId, selectedPerms); setSnack({ msg: 'Permissions updated', severity: 'success' }); load(); }
    catch { setSnack({ msg: 'Failed to save permissions', severity: 'error' }); }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>;

  const allPermIds = Object.values(permissions).flat().map(p => p.id);
  const filteredRoles = roles.filter(role =>
    !search || role.name.toLowerCase().includes(search.toLowerCase()) || (role.description || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Box>
      <PageHeader
        title="Roles & Permissions"
        subtitle="Define user roles and access controls"
        action={<Button variant="contained" size="small" startIcon={<AddIcon />} onClick={openCreate} sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>Add Role</Button>}
      />
      <SearchField value={search} onChange={setSearch} placeholder="Search roles…" />
      {filteredRoles.length === 0 ? (
        <EmptyState icon={<SecurityIcon />} message="No roles found" />
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {filteredRoles.map(role => {
            const permCount = role.rolePermissions?.length || 0;
            const userCount = role._count?.userRoles || 0;
            return (
              <SettingsCard key={role.id} onClick={() => openPermsDialog(role)} accent="violet">
                <CardRow right={<SecurityIcon sx={{ fontSize: 18, color: 'text.disabled' }} />}>
                  <CardAvatar letter={role.name} accent="violet" />
                  <CardInfo
                    primary={<>{role.name}{role.isSystem && <Chip label="SYSTEM" size="small" color="info" variant="outlined" sx={{ ml: 0.75, height: 16, fontSize: '0.5rem' }} />}</>}
                    secondary={`${role.description || 'No description'} · ${userCount} users · ${permCount} permissions`}
                  />
                </CardRow>
              </SettingsCard>
            );
          })}
        </Box>
      )}
      <RolePermissionsDialog open={!!permsDialogRole} role={permsDialogRole}
        permissions={permissions} selectedPerms={selectedPerms} allPermIds={allPermIds}
        onClose={() => setPermsDialogRole(null)} onTogglePerm={togglePerm}
        onSavePerms={savePermissions} onSelectAll={(ids) => setSelectedPerms(ids)}
        onEdit={(role) => { setPermsDialogRole(null); openEdit(role); }} onDelete={handleDelete} />
      <RoleFormDialog open={dialogOpen} editing={editing} form={form} saving={saving}
        onClose={closeForm} onFormChange={handleFormChange} onSave={handleSave} />
      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete role "${deleteTarget?.name || ''}"?`}
        message="This will permanently remove the role and its permissions. This action cannot be undone."
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
      <SettingsSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  );
}
