import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme, alpha, lighten, darken } from '@mui/material/styles';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Avatar from '@mui/material/Avatar';
import Tooltip from '@mui/material/Tooltip';
import IconButton from '@mui/material/IconButton';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import LinearProgress from '@mui/material/LinearProgress';

// Icons
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import SaveIcon from '@mui/icons-material/Save';
import SearchIcon from '@mui/icons-material/Search';
import GroupIcon from '@mui/icons-material/Group';
import PointOfSaleIcon from '@mui/icons-material/PointOfSale';
import BiotechIcon from '@mui/icons-material/Biotech';
import ScienceIcon from '@mui/icons-material/Science';
import DashboardIcon from '@mui/icons-material/Dashboard';
import SettingsIcon from '@mui/icons-material/Settings';
import SecurityIcon from '@mui/icons-material/Security';
import LockIcon from '@mui/icons-material/Lock';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CategoryIcon from '@mui/icons-material/Category';

import { rbacApi } from '../lib/api-settings';
import { useAuthStore } from '../stores/auth-store';
import ConfirmDialog from '../components/ConfirmDialog';

// ─── Permission matrix catalog ─────────────────────────────────
// Columns = modules (as seen in the app), rows = roles.
// Each module holds sub-modules/components with their own actions.

interface CatalogSection {
  label: string;
  resource: string;
  actions: string[];
}

interface MatrixColumn {
  id: string;
  label: string;
  icon: React.ReactNode;
  color: string;
  caption: string;
  sections: CatalogSection[];
}

const ACTION_LABELS: Record<string, string> = {
  create: 'Create',
  read: 'View',
  update: 'Edit',
  delete: 'Delete',
  export: 'Export',
  process: 'Process',
  apply_discount: 'Apply Discount',
  assign_roles: 'Assign Roles',
  assign_permissions: 'Assign Permissions',
  entry: 'Enter Results',
  verify: 'Verify',
  authorize: 'Authorize',
  dispatch: 'Dispatch',
  reopen: 'Reopen',
  edit_locked: 'Edit Locked Reports',
  sign: 'Sign Reports',
};

const MATRIX_COLUMNS: MatrixColumn[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: <DashboardIcon sx={{ fontSize: 18 }} />,
    color: '#0D9488',
    caption: 'Overview & monitoring',
    sections: [{ label: 'Dashboard', resource: 'dashboard', actions: ['read', 'export'] }],
  },
  {
    id: 'patients',
    label: 'Patient List',
    icon: <GroupIcon sx={{ fontSize: 18 }} />,
    color: '#0D9488',
    caption: 'Registration & records',
    sections: [
      { label: 'Patient Registration & Records', resource: 'patients', actions: ['create', 'read', 'update', 'delete', 'export'] },
    ],
  },
  {
    id: 'billing',
    label: 'Billing',
    icon: <PointOfSaleIcon sx={{ fontSize: 18 }} />,
    color: '#2563EB',
    caption: 'Orders & payments',
    sections: [
      { label: 'Billing Orders & Payments', resource: 'billing', actions: ['create', 'read', 'update', 'delete', 'export', 'apply_discount'] },
    ],
  },
  {
    id: 'samples',
    label: 'Sample Collection',
    icon: <BiotechIcon sx={{ fontSize: 18 }} />,
    color: '#7C3AED',
    caption: 'Collection & processing',
    sections: [
      { label: 'Sample Collection', resource: 'samples', actions: ['create', 'read', 'update', 'delete', 'process', 'export'] },
    ],
  },
  {
    id: 'results',
    label: 'Result Entry',
    icon: <ScienceIcon sx={{ fontSize: 18 }} />,
    color: '#7C3AED',
    caption: 'Entry · verification · reports',
    sections: [
      { label: 'Results & Verification', resource: 'results', actions: ['entry', 'verify', 'authorize', 'dispatch', 'reopen', 'edit_locked'] },
      { label: 'Reports & Dispatch', resource: 'reports', actions: ['create', 'read', 'update', 'delete', 'export', 'sign'] },
      { label: 'Test Catalog', resource: 'tests', actions: ['create', 'read', 'update', 'delete'] },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: <SettingsIcon sx={{ fontSize: 18 }} />,
    color: '#64748B',
    caption: 'Users · roles · audit',
    sections: [
      { label: 'Staff / User Accounts', resource: 'users', actions: ['create', 'read', 'update', 'delete', 'assign_roles'] },
      { label: 'Roles & Permissions', resource: 'roles', actions: ['create', 'read', 'update', 'delete', 'assign_permissions'] },
      { label: 'Audit Logs', resource: 'audit_logs', actions: ['read', 'export'] },
    ],
  },
];

// ─── Role form dialog ────────────────────────────────────────────

function RoleFormDialog({ open, editing, form, saving, onClose, onFormChange, onSave }: {
  open: boolean; editing: any | null; form: { name: string; description: string }; saving: boolean;
  onClose: () => void; onFormChange: (updates: any) => void; onSave: () => void;
}) {
  const theme = useTheme();
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth
      slotProps={{ paper: { sx: { borderRadius: 3 } } }}>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 700, fontSize: '0.9375rem' }}>
        <SecurityIcon sx={{ color: '#0D9488', fontSize: 20 }} />
        {editing ? 'Edit Role' : 'Add Role'}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 0.5 }}>
          <TextField label="Role Name" value={form.name} onChange={(e) => onFormChange({ name: e.target.value })}
            required fullWidth size="small" autoFocus />
          <TextField label="Description" value={form.description} onChange={(e) => onFormChange({ description: e.target.value })}
            fullWidth multiline rows={2} size="small" />
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button size="small" onClick={onClose} sx={{ color: theme.palette.text.secondary, textTransform: 'none', fontWeight: 600 }}>Cancel</Button>
        <Button size="small" variant="contained" onClick={onSave} disabled={!form.name.trim() || saving}
          sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
          {saving ? <CircularProgress size={14} sx={{ mr: 0.5 }} /> : null}
          {editing ? 'Update' : 'Create'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Main page ───────────────────────────────────────────────────

export default function PermissionsPage() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const perms = user?.permissions || [];

  const canCreate = perms.includes('roles:create');
  const canUpdate = perms.includes('roles:update');
  const canDelete = perms.includes('roles:delete');
  const canAssign = perms.includes('roles:assign_permissions');

  const [roles, setRoles] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<Record<string, any[]>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [selectedPerms, setSelectedPerms] = useState<Set<string>>(new Set());
  const [dirty, setDirty] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [savingPerms, setSavingPerms] = useState(false);
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null);
  const [switchTarget, setSwitchTarget] = useState<any | null>(null);


  const load = useCallback(async (): Promise<any[] | null> => {
    setLoading(true);
    try {
      const [r, p] = await Promise.all([rbacApi.getRoles(), rbacApi.getPermissions()]);
      const rolesData = r.data || [];
      setRoles(rolesData);
      setPermissions(p.data || {});
      return rolesData;
    } catch {
      setSnack({ msg: 'Failed to load roles & permissions', severity: 'error' });
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const selectedRole = roles.find(r => r.id === selectedRoleId) || null;

  /** Select a role and load its current permission set (discarding unsaved changes). */
  const selectRole = (role: any) => {
    // Re-clicking the already-selected row must NOT reset the in-progress edits
    if (role.id === selectedRoleId) return;
    if (dirty) {
      setSwitchTarget(role);
      return;
    }
    setSelectedRoleId(role.id);
    setSelectedPerms(new Set(role.rolePermissions?.map((rp: any) => rp.permission.id) || []));
    setDirty(false);
  };

  /** Confirm switching to another role, discarding unsaved changes. */
  const confirmSwitchRole = () => {
    if (!switchTarget) return;
    setSelectedRoleId(switchTarget.id);
    setSelectedPerms(new Set(switchTarget.rolePermissions?.map((rp: any) => rp.permission.id) || []));
    setDirty(false);
    setSwitchTarget(null);
  };

  /** resource::action → permission object */
  const permIndex = useMemo(() => {
    const idx = new Map<string, any>();
    for (const [resource, list] of Object.entries(permissions)) {
      for (const p of list) idx.set(`${resource}::${p.action}`, p);
    }
    return idx;
  }, [permissions]);

  const catalogKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const m of MATRIX_COLUMNS) for (const s of m.sections) for (const a of s.actions) keys.add(`${s.resource}::${a}`);
    return keys;
  }, []);

  const allPerms = useMemo(() => Object.values(permissions).flat(), [permissions]);
  const uncategorized = useMemo(
    () => allPerms.filter(p => !catalogKeys.has(`${p.resource}::${p.action}`)),
    [allPerms, catalogKeys],
  );

  const togglePerm = (permId: string) => {
    setSelectedPerms(prev => {
      const next = new Set(prev);
      if (next.has(permId)) next.delete(permId); else next.add(permId);
      return next;
    });
    setDirty(true);
  };

  const toggleIds = (ids: string[], select: boolean) => {
    setSelectedPerms(prev => {
      const next = new Set(prev);
      for (const id of ids) {
        if (select) next.add(id); else next.delete(id);
      }
      return next;
    });
    setDirty(true);
  };

  const permsOf = (resource: string, actions: string[]) =>
    actions.map(a => permIndex.get(`${resource}::${a}`)).filter(Boolean);

  const sectionState = (resource: string, actions: string[]) => {
    const list = permsOf(resource, actions);
    const sel = list.filter(p => selectedPerms.has(p.id));
    return { list, sel, all: list.length > 0 && sel.length === list.length };
  };

  const savePermissions = async () => {
    if (!selectedRole) return;
    setSavingPerms(true);
    try {
      await rbacApi.setPermissions(selectedRole.id, Array.from(selectedPerms));
      setSnack({ msg: `Permissions updated for "${selectedRole.name}"`, severity: 'success' });
      setDirty(false);
      await load();
    } catch {
      setSnack({ msg: 'Failed to save permissions', severity: 'error' });
    } finally {
      setSavingPerms(false);
    }
  };

  // ── Role CRUD ─────────────────────────────────────────────
  const openCreate = () => { setEditing(null); setForm({ name: '', description: '' }); setDialogOpen(true); };
  const openEdit = (role: any) => { setEditing(role); setForm({ name: role.name, description: role.description || '' }); setDialogOpen(true); };
  const closeForm = () => { setDialogOpen(false); setEditing(null); setForm({ name: '', description: '' }); };
  const handleFormChange = (updates: any) => setForm(f => ({ ...f, ...updates }));

  const handleSaveRole = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      let createdId: string | null = null;
      if (editing) {
        await rbacApi.updateRole(editing.id, form);
        setSnack({ msg: 'Role updated', severity: 'success' });
      } else {
        const res = await rbacApi.createRole(form);
        createdId = res?.data?.id || null;
        setSnack({ msg: 'Role created', severity: 'success' });
      }
      closeForm();
      const rolesData = await load();
      if (createdId && rolesData) {
        const created = rolesData.find((x: any) => x.id === createdId);
        if (created) selectRole(created);
      }
    } catch {
      setSnack({ msg: 'Save failed', severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { id } = deleteTarget;
    setDeleteTarget(null);
    try {
      await rbacApi.deleteRole(id);
      if (selectedRoleId === id) {
        setSelectedRoleId(null);
        setSelectedPerms(new Set());
        setDirty(false);
      }
      setSnack({ msg: 'Role deleted', severity: 'success' });
      await load();
    } catch {
      setSnack({ msg: 'Delete failed — role may have users assigned', severity: 'error' });
    }
  };

  const sortRoles = (a: any, b: any) => {
    const aSuper = a.name === 'Superadmin' ? 0 : 1;
    const bSuper = b.name === 'Superadmin' ? 0 : 1;
    if (aSuper !== bSuper) return aSuper - bSuper;
    if (!!a.isSystem !== !!b.isSystem) return a.isSystem ? -1 : 1;
    return (a.name || '').localeCompare(b.name || '');
  };

  const filteredRoles = roles
    .filter(role =>
      !search || role.name.toLowerCase().includes(search.toLowerCase()) || (role.description || '').toLowerCase().includes(search.toLowerCase())
    )
    .sort(sortRoles);

  // Auto-select the first (top-most) role once roles are loaded
  useEffect(() => {
    if (!loading && roles.length > 0 && !selectedRoleId) {
      const first = [...roles].sort(sortRoles)[0];
      setSelectedRoleId(first.id);
      setSelectedPerms(new Set(first.rolePermissions?.map((rp: any) => rp.permission.id) || []));
      setDirty(false);
    }
  }, [loading, roles, selectedRoleId]);

  if (loading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>;
  }

  /** Permission id set of a role (read-only rows). */
  const rolePermIds = (role: any) =>
    new Set(role.rolePermissions?.map((rp: any) => rp.permission.id) || []);

  /** Interactive chips for the selected role inside a module cell. */
  const renderSectionChips = (section: CatalogSection) => {
    const { list, sel, all } = sectionState(section.resource, section.actions);
    if (list.length === 0) return null;
    return (
      <Box sx={{ mb: 0.75, '&:last-child': { mb: 0 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.4 }}>
          <Typography sx={{
            fontSize: '0.5625rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.03em',
            color: theme.palette.text.secondary, flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>
            {section.label}
          </Typography>
          <Chip
            label={all ? 'All' : `${sel.length}/${list.length}`}
            size="small"
            onClick={(e) => { e.stopPropagation(); toggleIds(list.map(p => p.id), !all); }}
            disabled={!canAssign}
            sx={{
              height: 16, fontSize: '0.5rem', fontWeight: 700, cursor: canAssign ? 'pointer' : 'not-allowed', flexShrink: 0,
              bgcolor: all ? theme.palette.primary.main + '20' : 'transparent',
              color: all ? theme.palette.primary.main : theme.palette.text.secondary,
              border: `1px solid ${all ? theme.palette.primary.main + '66' : theme.palette.divider}`,
            }}
          />
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.4 }}>
          {list.map(p => {
            const checked = selectedPerms.has(p.id);
            return (
              <Chip
                key={p.id}
                size="small"
                icon={checked ? <CheckCircleIcon sx={{ fontSize: 12, color: 'inherit' }} /> : undefined}
                label={ACTION_LABELS[p.action] || p.action}
                onClick={(e) => { e.stopPropagation(); togglePerm(p.id); }}
                disabled={!canAssign}
                title={p.description || `${section.resource}:${p.action}`}
                sx={{
                  cursor: canAssign ? 'pointer' : 'not-allowed',
                  fontWeight: 600, fontSize: '0.5625rem', height: 21, borderRadius: 1.25,
                  bgcolor: checked ? (isDark ? 'rgba(255,255,255,0.12)' : theme.palette.primary.main + '12') : 'transparent',
                  border: `1px solid ${checked ? theme.palette.primary.main + '88' : theme.palette.divider}`,
                  color: checked ? theme.palette.primary.main : theme.palette.text.secondary,
                  '&:hover': { bgcolor: checked ? theme.palette.primary.main + '1C' : (isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9') },
                }}
              />
            );
          })}
        </Box>
      </Box>
    );
  };

  /** Compact read-only summary badge for non-selected role cells. */
  const renderSummary = (role: any, column: MatrixColumn) => {
    const ids = rolePermIds(role);
    let granted = 0;
    let total = 0;
    for (const s of column.sections) {
      for (const a of s.actions) {
        const p = permIndex.get(`${s.resource}::${a}`);
        if (p) { total++; if (ids.has(p.id)) granted++; }
      }
    }
    if (total === 0) {
      return <Typography variant="caption" sx={{ color: theme.palette.text.disabled }}>—</Typography>;
    }
    const all = granted === total;
    const grantedLabels: string[] = [];
    for (const s of column.sections) {
      for (const a of s.actions) {
        const p = permIndex.get(`${s.resource}::${a}`);
        if (p && ids.has(p.id)) grantedLabels.push(ACTION_LABELS[a] || a);
      }
    }
    return (
      <Tooltip title={grantedLabels.length ? `Granted: ${grantedLabels.join(', ')}` : 'No permissions'} placement="top" arrow>
        <Chip
          size="small"
          label={all ? 'All' : granted === 0 ? '—' : `${granted}/${total}`}
          sx={{
            height: 20, fontSize: '0.5625rem', fontWeight: 700, borderRadius: 1.25,
            bgcolor: granted === 0 ? 'transparent' : (all ? '#16A34A' + '18' : '#F59E0B' + '18'),
            color: granted === 0 ? theme.palette.text.disabled : (all ? '#15803D' : '#B45309'),
            border: `1px solid ${granted === 0 ? theme.palette.divider : (all ? '#16A34A' + '55' : '#F59E0B' + '55')}`,
          }}
        />
      </Tooltip>
    );
  };

  const rowBg = (isSel: boolean) =>
    isSel ? alpha(theme.palette.primary.main, isDark ? 0.16 : 0.08) : 'transparent';
  const stickyBg = (isSel: boolean) =>
    isSel
      ? (isDark ? darken(theme.palette.primary.main, 0.55) : lighten(theme.palette.primary.main, 0.86))
      : theme.palette.background.paper;
  const headerBg = theme.palette.background.default;

  return (
    <Box>
      {/* ── Header ─────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 2, flexWrap: 'wrap' }}>
        <Tooltip title="Back to Settings" placement="bottom" arrow>
          <IconButton size="small" onClick={() => navigate('/settings')}
            sx={{ border: '1px solid', borderColor: theme.palette.divider, borderRadius: 1.5, color: theme.palette.text.secondary }}>
            <ArrowBackIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h5" sx={{ fontWeight: 700, lineHeight: 1.2 }}>Roles & Permissions</Typography>
          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
            Role × Module matrix · create roles and allocate permissions per module and sub-module
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, px: 1, borderRadius: 1.5, border: '1px solid', borderColor: theme.palette.divider, bgcolor: theme.palette.background.paper }}>
            <SearchIcon sx={{ fontSize: 15, color: theme.palette.text.disabled }} />
            <TextField size="small" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search roles…" variant="standard"
              slotProps={{ input: { disableUnderline: true, sx: { fontSize: '0.75rem' } } }}
              sx={{ width: 130 }} />
          </Box>
          {canCreate && (
            <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={openCreate}
              sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
              Add Role
            </Button>
          )}
        </Box>
      </Box>

      {!canAssign && (
        <Box sx={{ px: 2, py: 1, mb: 1.5, bgcolor: '#FEF3C7' + '40', borderRadius: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
          <LockIcon sx={{ fontSize: 14, color: '#D97706' }} />
          <Typography variant="caption" sx={{ color: '#D97706', fontWeight: 600 }}>
            Read-only — you need the "roles:assign_permissions" permission to change permissions.
          </Typography>
        </Box>
      )}

      {selectedRole && filteredRoles.length > 0 && !filteredRoles.some(r => r.id === selectedRole.id) && (
        <Box sx={{ px: 2, py: 1, mb: 1.5, bgcolor: '#DBEAFE' + '40', borderRadius: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
          <SearchIcon sx={{ fontSize: 14, color: '#2563EB' }} />
          <Typography variant="caption" sx={{ color: '#1D4ED8', fontWeight: 600 }}>
            "{selectedRole.name}" is hidden by the current search — clear it to edit its permissions.
          </Typography>
        </Box>
      )}

      {/* ── Role × Module permission matrix ─────────────────── */}
      <Card variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
        <Box sx={{ overflowX: 'auto' }}>
          <Box component="table" sx={{ borderCollapse: 'collapse', minWidth: 1480, width: '100%' }}>
            <Box component="thead">
              <Box component="tr">                  <Box component="th"
                    sx={{
                      position: 'sticky', left: 0, zIndex: 3, textAlign: 'left', minWidth: 230,
                      px: 1.5, py: 1.25, bgcolor: headerBg,
                      borderBottom: '1px solid', borderColor: theme.palette.divider,
                    }}>
                  <Typography sx={{ fontWeight: 700, fontSize: '0.6875rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: theme.palette.text.primary }}>
                    Role
                  </Typography>
                  <Typography variant="caption" sx={{ color: theme.palette.text.disabled }}>{filteredRoles.length} roles</Typography>
                </Box>
                {MATRIX_COLUMNS.map(col => (
                  <Box component="th" key={col.id}
                    sx={{ textAlign: 'left', minWidth: 210, px: 1.5, py: 1.25, verticalAlign: 'top', bgcolor: headerBg, borderBottom: '1px solid', borderColor: theme.palette.divider, borderLeft: '1px solid', borderLeftColor: theme.palette.divider }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                      <Avatar sx={{ width: 24, height: 24, borderRadius: 0.75, bgcolor: col.color + '18', color: col.color, fontSize: '0.8125rem' }}>
                        {col.icon}
                      </Avatar>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.75rem', color: theme.palette.text.primary }}>{col.label}</Typography>
                    </Box>
                    <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.5625rem' }}>{col.caption}</Typography>
                  </Box>
                ))}
              </Box>
            </Box>

            <Box component="tbody">
              {filteredRoles.length === 0 && (
                <Box component="tr">
                  <Box component="td" colSpan={MATRIX_COLUMNS.length + 1} sx={{ py: 5, textAlign: 'center', color: theme.palette.text.disabled }}>
                    No roles found
                  </Box>
                </Box>
              )}
              {filteredRoles.map(role => {
                const isSel = role.id === selectedRoleId;
                const userCount = role._count?.userRoles || 0;
                return (
                  <Box component="tr" key={role.id} onClick={() => selectRole(role)}
                    sx={{ bgcolor: rowBg(isSel), cursor: 'pointer', transition: 'background-color 0.1s ease', '&:hover': { bgcolor: isSel ? rowBg(true) : (isDark ? 'rgba(255,255,255,0.04)' : '#F8FAFC') } }}>
                    {/* Role cell (sticky) */}
                    <Box component="td"
                      sx={{
                        position: 'sticky', left: 0, zIndex: 2, px: 1.5, py: 1, verticalAlign: 'top',
                        bgcolor: stickyBg(isSel), borderTop: '1px solid', borderColor: theme.palette.divider,
                        borderRight: '1px solid', borderRightColor: isSel ? theme.palette.primary.main + '55' : theme.palette.divider,
                      }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Avatar sx={{ width: 30, height: 30, borderRadius: 1.25, bgcolor: isSel ? '#0D9488' : (isDark ? 'rgba(13,148,136,0.35)' : '#99D8D2'), fontSize: '0.75rem', fontWeight: 700, color: isSel ? '#fff' : '#0D5C55' }}>
                          {role.name.charAt(0).toUpperCase()}
                        </Avatar>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: theme.palette.text.primary, display: 'flex', alignItems: 'center', gap: 0.5, whiteSpace: 'nowrap' }}>
                            {role.name}
                            {role.isSystem && <Chip label="SYS" size="small" color="info" variant="outlined" sx={{ height: 13, fontSize: '0.4375rem' }} />}
                          </Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontSize: '0.625rem', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 150 }}>
                            {userCount} user{userCount === 1 ? '' : 's'}
                          </Typography>
                        </Box>
                        {isSel && <CheckCircleIcon sx={{ fontSize: 15, color: theme.palette.primary.main, flexShrink: 0 }} />}
                      </Box>
                      <Box sx={{ display: 'flex', gap: 0.25, mt: 0.5 }}>
                        {canUpdate && (
                          <Tooltip title="Edit role" arrow><IconButton size="small" onClick={(e) => { e.stopPropagation(); openEdit(role); }} sx={{ width: 24, height: 24, color: theme.palette.text.secondary }}><EditIcon sx={{ fontSize: 14 }} /></IconButton></Tooltip>
                        )}
                        {canDelete && !role.isSystem && (
                          <Tooltip title="Delete role" arrow><IconButton size="small" onClick={(e) => { e.stopPropagation(); setDeleteTarget({ id: role.id, name: role.name }); }} sx={{ width: 24, height: 24, color: '#DC2626' }}><DeleteOutlineIcon sx={{ fontSize: 14 }} /></IconButton></Tooltip>
                        )}
                      </Box>
                    </Box>

                    {/* Module cells */}
                    {MATRIX_COLUMNS.map(col => (
                      <Box component="td" key={col.id}
                        sx={{ px: 1.5, py: 1, verticalAlign: 'top', borderTop: '1px solid', borderColor: theme.palette.divider, borderLeft: '1px solid', borderLeftColor: theme.palette.divider }}>
                        {isSel ? (
                          <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                            {col.sections.map(section => renderSectionChips(section))}
                            {col.sections.every(s => permsOf(s.resource, s.actions).length === 0) && (
                              <Typography variant="caption" sx={{ color: theme.palette.text.disabled }}>No permissions available</Typography>
                            )}
                          </Box>
                        ) : (
                          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, alignItems: 'flex-start' }}>
                            {col.sections.map(section => (
                              <Box key={section.resource} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
                                <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.5625rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 96 }}>{section.label}</Typography>
                                {renderSummary(role, { ...col, sections: [section] })}
                              </Box>
                            ))}
                          </Box>
                        )}
                      </Box>
                    ))}
                  </Box>
                );
              })}
            </Box>
          </Box>
        </Box>

        {/* Footer bar: selected role + save */}
        <Box sx={{
          px: 2, py: 1.25, borderTop: '1px solid', borderColor: theme.palette.divider,
          display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap',
          bgcolor: isDark ? 'rgba(255,255,255,0.02)' : '#FAFBFC',
        }}>
          {selectedRole ? (
            <>
              <Avatar sx={{ width: 30, height: 30, borderRadius: 1.25, bgcolor: '#0D9488', fontSize: '0.75rem', fontWeight: 700 }}>{selectedRole.name.charAt(0).toUpperCase()}</Avatar>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography sx={{ fontWeight: 700, fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: 0.75 }}>
                  Editing: {selectedRole.name}
                  {selectedRole.isSystem && <Chip label="SYSTEM" size="small" color="info" variant="outlined" sx={{ height: 15, fontSize: '0.46875rem' }} />}
                  {dirty && <Chip label="unsaved" size="small" sx={{ height: 15, fontSize: '0.46875rem', bgcolor: '#F59E0B' + '20', color: '#B45309' }} />}
                </Typography>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {selectedRole.description || 'No description'} · {selectedPerms.size} permissions selected · click a row to switch roles
                </Typography>
              </Box>
              {canAssign && (
                <Button size="small" variant="contained" startIcon={savingPerms ? <CircularProgress size={12} sx={{ color: 'white' }} /> : <SaveIcon sx={{ fontSize: 15 }} />}
                  onClick={savePermissions} disabled={!dirty || savingPerms}
                  sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.6875rem' }}>
                  Save Permissions
                </Button>
              )}
            </>
          ) : (
            <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
              {filteredRoles.length === 0 ? 'No roles match your search' : 'Click a role row to view and edit its permissions'}
            </Typography>
          )}
        </Box>
      </Card>

      {uncategorized.length > 0 && (
        <Card variant="outlined" sx={{ borderRadius: 1.75, overflow: 'hidden', mt: 1.5 }}>
          <Box sx={{ px: 1.5, py: 1, display: 'flex', alignItems: 'center', gap: 1, bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC', borderBottom: '1px solid', borderColor: theme.palette.divider }}>
            <CategoryIcon sx={{ fontSize: 17, color: '#94A3B8' }} />
            <Typography sx={{ fontWeight: 700, fontSize: '0.75rem', flex: 1, textTransform: 'uppercase', letterSpacing: '0.03em' }}>Other permissions</Typography>
          </Box>
          <Box sx={{ px: 1.5, py: 1.25, display: 'flex', flexDirection: 'column', gap: 1 }}>
            {Array.from(new Set(uncategorized.map(p => p.resource))).map(resource => (
              <Box key={resource} sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.4, alignItems: 'center' }}>
                <Typography sx={{ fontSize: '0.625rem', fontWeight: 700, textTransform: 'uppercase', color: theme.palette.text.secondary, minWidth: 110 }}>{resource}</Typography>
                {uncategorized.filter(p => p.resource === resource).map(p => {
                  const checked = selectedPerms.has(p.id);
                  return (
                    <Chip
                      key={p.id}
                      size="small"
                      icon={checked ? <CheckCircleIcon sx={{ fontSize: 12, color: 'inherit' }} /> : undefined}
                      label={ACTION_LABELS[p.action] || p.action}
                      onClick={() => togglePerm(p.id)}
                      disabled={!canAssign}
                      sx={{
                        cursor: canAssign ? 'pointer' : 'not-allowed',
                        fontWeight: 600, fontSize: '0.5625rem', height: 21, borderRadius: 1.25,
                        bgcolor: checked ? (isDark ? 'rgba(255,255,255,0.12)' : theme.palette.primary.main + '12') : 'transparent',
                        border: `1px solid ${checked ? theme.palette.primary.main + '88' : theme.palette.divider}`,
                        color: checked ? theme.palette.primary.main : theme.palette.text.secondary,
                      }}
                    />
                  );
                })}
              </Box>
            ))}
          </Box>
        </Card>
      )}

      <RoleFormDialog open={dialogOpen} editing={editing} form={form} saving={saving}
        onClose={closeForm} onFormChange={handleFormChange} onSave={handleSaveRole} />
      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete role "${deleteTarget?.name || ''}"?`}
        message="This will permanently remove the role and its permissions. This action cannot be undone."
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
      <ConfirmDialog
        open={!!switchTarget}
        title="Discard unsaved changes?"
        message={`You have unsaved permission changes for "${selectedRole?.name || ''}". Switching to "${switchTarget?.name || ''}" will discard them.`}
        confirmLabel="Discard & Switch"
        cancelLabel="Keep Editing"
        onClose={() => setSwitchTarget(null)}
        onConfirm={confirmSwitchRole}
      />
      <Snackbar open={!!snack} autoHideDuration={3500} onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={snack?.severity || 'info'} variant="filled" sx={{ borderRadius: 2 }}>
          {snack?.msg}
        </Alert>
      </Snackbar>
      {savingPerms && <LinearProgress sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 2000 }} />}
    </Box>
  );
}
