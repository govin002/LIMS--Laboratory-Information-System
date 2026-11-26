import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Table from '@mui/material/Table';
import TableHead from '@mui/material/TableHead';
import TableBody from '@mui/material/TableBody';
import TableRow from '@mui/material/TableRow';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import Avatar from '@mui/material/Avatar';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Divider from '@mui/material/Divider';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import { useTheme } from '@mui/material/styles';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import PeopleIcon from '@mui/icons-material/People';
import SearchIcon from '@mui/icons-material/Search';
import InputAdornment from '@mui/material/InputAdornment';
import LockResetIcon from '@mui/icons-material/LockReset';
import CloseIcon from '@mui/icons-material/Close';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import { userApi, rbacApi } from '../../lib/api-settings';
import { getErrorMessage } from '../../lib/api-error-events';
import ResetPasswordDialog from '../../components/ResetPasswordDialog';
import ConfirmDialog from '../../components/ConfirmDialog';

// ─── Role Category Groups (matching HMIS-style organized tabs) ──

interface RoleCategory {
  key: string;
  label: string;
  description: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ROLE_CATEGORIES: RoleCategory[] = [
  { key: 'diagnostic',  label: 'Diagnostic',  description: 'Lab & diagnostic roles' },
  { key: 'clinical',    label: 'Clinical',    description: 'Medical & clinical roles' },
  { key: 'hr',          label: 'HR & Admin',  description: 'HR, finance & admin roles' },
  { key: 'other',       label: 'Other',       description: 'All other roles' },
];

/** Guess a category key for a role name */
function guessRoleCategory(roleName: string): string {
  const n = roleName.toLowerCase();
  if (n.includes('technologist') || n.includes('technician') || n.includes('microbiologist') ||
      n.includes('pathologist') || n.includes('lab') || n.includes('scientist') ||
      n.includes('biochemist') || n.includes('serologist') || n.includes('immunologist')) return 'diagnostic';
  if (n.includes('doctor') || n.includes('physician') || n.includes('consultant') ||
      n.includes('nurse') || n.includes('clinician') || n.includes('surgeon') ||
      n.includes('radiologist') || n.includes('cardiologist')) return 'clinical';
  if (n.includes('admin') || n.includes('hr') || n.includes('manager') ||
      n.includes('finance') || n.includes('account') || n.includes('reception') ||
      n.includes('billing') || n.includes('cashier') || n.includes('supervisor')) return 'hr';
  return 'other';
}

// ─── Detail Dialog ─────────────────────────────────────────────

function StaffDetailDialog({
  open, user, onClose, onEdit, onDelete, onResetPwd,
}: {
  open: boolean; user: any | null;
  onClose: () => void; onEdit: (u: any) => void; onDelete: (id: string, name: string) => void;
  onResetPwd: (u: any) => void;
}) {
  if (!user) return null;

  const userRoles = user.userRoles?.map((ur: any) => ur.role?.name || '—') || [];

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth
      slotProps={{ paper: { sx: { borderRadius: 2.5 } } }}>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 3, py: 2 }}>
        <Avatar sx={{ bgcolor: '#6366F1', width: 40, height: 40 }}>
          <PeopleIcon sx={{ fontSize: 20 }} />
        </Avatar>
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ fontWeight: 700, fontSize: '1rem' }}>{user.name}</Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontFamily: 'monospace' }}>@{user.username}</Typography>
        </Box>
        <IconButton size="small" onClick={onClose} sx={{ color: 'text.secondary' }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ px: 3, py: 1 }}>
        <Divider sx={{ mb: 1.5 }} />
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
          <Box><Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.625rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Email</Typography><Typography variant="body2">{user.email || '—'}</Typography></Box>
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.625rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Profile (for signatures)</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>
              {[user.designation, user.qualification, user.nmcNo].filter(Boolean).join(' · ') || 'No profile details'}
            </Typography>
            {user.signatureImage && (
              <Box sx={{ mt: 0.5, width: 80, height: 32, bgcolor: '#fff', borderRadius: 1, border: '1px solid', borderColor: 'divider', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <img src={user.signatureImage} alt="sig" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
              </Box>
            )}
          </Box>
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.625rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Roles ({userRoles.length})</Typography>
            <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mt: 0.5 }}>
              {userRoles.map((role: string, idx: number) => (
                <Chip key={idx} label={role} size="small"
                  sx={{ height: 20, fontSize: '0.65rem', fontWeight: 600, bgcolor: '#6366F110', color: '#6366F1' }} />
              ))}
              {userRoles.length === 0 && (
                <Typography variant="caption" sx={{ color: 'text.disabled' }}>No roles assigned</Typography>
              )}
            </Box>
          </Box>
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.625rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Status</Typography>
            <Chip label={user.isActive !== false ? 'Active' : 'Inactive'} size="small"
              color={user.isActive !== false ? 'success' : 'default'}
              sx={{ mt: 0.25, height: 20, fontSize: '0.625rem', fontWeight: 600 }} />
          </Box>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, justifyContent: 'space-between' }}>
        <Button size="small" color="error" startIcon={<DeleteIcon />}
          onClick={() => { onDelete(user.id, user.name); onClose(); }}
          sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>
          Delete
        </Button>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button size="small" variant="outlined" startIcon={<LockResetIcon />}
            onClick={() => { onResetPwd(user); onClose(); }}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem', color: '#D97706', borderColor: '#D9770630' }}>
            Reset Password
          </Button>
          <Button size="small" variant="outlined" startIcon={<EditIcon />}
            onClick={() => { onEdit(user); onClose(); }}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>
            Edit
          </Button>
          <Button size="small" onClick={onClose} sx={{ color: 'text.secondary', textTransform: 'none' }}>Close</Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
}

// ─── Form Dialog (HMIS-style with role category tabs) ───────────

function StaffFormDialog({ open, editing, form, saving, roles, onClose, onFormChange, onToggleRole, onSave, dialogKey }: {
  dialogKey?: number;
  open: boolean; editing: any | null;
  form: { username: string; name: string; email: string; password: string; roleIds: string[]; designation?: string; nmcNo?: string; qualification?: string; signatureImage?: string }; saving: boolean;
  roles: any[]; onClose: () => void; onFormChange: (updates: any) => void;
  onToggleRole: (roleId: string) => void; onSave: () => void;
}) {
  const [roleTab, setRoleTab] = useState(0);

  // Group roles by category
  const groupedRoles = ROLE_CATEGORIES.map(cat => ({
    ...cat,
    roles: roles.filter(r => guessRoleCategory(r.name) === cat.key),
  }));

  const hasRoles = roles.length > 0;
  const emailValid = !form.email.trim() || EMAIL_RE.test(form.email.trim());
  const currentGroup = groupedRoles[roleTab] || { key: 'empty', label: '', description: '', roles: [] };
  const selectedCount = form.roleIds.length;

  return (
    <Dialog key={dialogKey} open={open} onClose={onClose} maxWidth="md" fullWidth keepMounted={false}
      slotProps={{ paper: { sx: { borderRadius: 2.5, maxHeight: '92vh' } } }}>
      <DialogTitle sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, px: 3.5, py: 2, pb: 1 }}>
        <Avatar sx={{ bgcolor: '#6366F1', width: 42, height: 42, flexShrink: 0 }}>
          <PeopleIcon sx={{ fontSize: 22 }} />
        </Avatar>
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ fontWeight: 700, fontSize: '1.125rem' }}>{editing ? 'Edit User' : 'Add User'}</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>{selectedCount} role{selectedCount !== 1 ? 's' : ''} selected</Typography>
        </Box>
        <IconButton size="small" onClick={onClose} sx={{ color: 'text.secondary' }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ px: 3.5, pt: 1.5, pb: 2.5 }}>
        {/* User Fields */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mb: 2.5 }}>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField label="Username" autoFocus value={form.username} onChange={(e) => onFormChange({ username: e.target.value })} required fullWidth />
            <TextField label="Name" value={form.name} onChange={(e) => onFormChange({ name: e.target.value })} required fullWidth />
          </Box>
          <TextField label="Email" value={form.email} onChange={(e) => onFormChange({ email: e.target.value })}
            error={form.email.trim() !== '' && !emailValid}
            helperText={form.email.trim() !== '' && !emailValid ? 'Enter a valid email address, e.g. name@example.com' : undefined}
            fullWidth />
          <TextField label={editing ? 'New Password (leave blank to keep)' : 'Password'} type="password"
            value={form.password} onChange={(e) => onFormChange({ password: e.target.value })} fullWidth />

          <Divider sx={{ my: 0.5 }} />
          <Typography variant="caption" sx={{
            fontWeight: 700, color: 'text.secondary', fontSize: '0.75rem',
            textTransform: 'uppercase', letterSpacing: 0.5, mb: 1, display: 'block',
          }}>
            Staff Profile (for report signatures)
          </Typography>

          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField label="Designation" value={form.designation || ''} onChange={(e) => onFormChange({ designation: e.target.value })}
              placeholder="e.g. MD Pathologist, B/O, Technician, MLT" fullWidth />
            <TextField label="NMC No." value={form.nmcNo || ''} onChange={(e) => onFormChange({ nmcNo: e.target.value })}
              placeholder="e.g. NMC-4521" fullWidth />
          </Box>
          <TextField label="Qualification" value={form.qualification || ''} onChange={(e) => onFormChange({ qualification: e.target.value })}
            placeholder="e.g. MBBS, MD Pathology" fullWidth />

          {/* Digital Signature Upload */}
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.8125rem', mb: 0.5, display: 'block' }}>
              Digital Signature Image
            </Typography>
            {form.signatureImage ? (
              <Box sx={{
                display: 'flex', alignItems: 'center', gap: 1.5, p: 1, borderRadius: 1.5,
                bgcolor: '#FAFBFC', border: '1px solid', borderColor: 'divider',
              }}>
                <Box sx={{ width: 120, height: 72, bgcolor: '#fff', borderRadius: 1, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid', borderColor: 'divider' }}>
                  <img src={form.signatureImage} alt="Signature preview" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                </Box>
                <Box>
                  <Button variant="outlined" component="label" sx={{ textTransform: 'none', fontSize: '0.8125rem' }}>
                    Change
                    <input type="file" hidden accept="image/*" onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) { const reader = new FileReader(); reader.onload = (ev) => onFormChange({ signatureImage: ev.target?.result as string }); reader.readAsDataURL(file); }
                    }} />
                  </Button>
                  <Button color="error" onClick={() => onFormChange({ signatureImage: '' })}
                    sx={{ textTransform: 'none', fontSize: '0.8125rem', ml: 1 }}>
                    Remove
                  </Button>
                </Box>
              </Box>
            ) : (
              <Button variant="outlined" component="label" startIcon={<CloudUploadIcon />}
                sx={{ textTransform: 'none', borderRadius: 1.5, fontSize: '0.875rem', p: 2, width: '100%', borderStyle: 'dashed' }}>
                Upload Signature Image
                <input type="file" hidden accept="image/*" onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) { const reader = new FileReader(); reader.onload = (ev) => onFormChange({ signatureImage: ev.target?.result as string }); reader.readAsDataURL(file); }
                }} />
              </Button>
            )}
          </Box>
        </Box>

        {/* Role Category Tabs (HMIS-style) */}
        {hasRoles ? (<>
        <Typography variant="caption" sx={{
          fontWeight: 700, color: 'text.secondary', fontSize: '0.75rem',
          textTransform: 'uppercase', letterSpacing: 0.5, mb: 1.5, display: 'block',
        }}>
          Role Assignment
        </Typography>

        <Tabs value={roleTab} onChange={(_, v) => setRoleTab(v)}
          variant="scrollable" scrollButtons="auto"
          sx={{
            minHeight: 44, mb: 1.5,
            '& .MuiTab-root': { minHeight: 44, py: 0.5, fontSize: '0.8125rem', fontWeight: 600, textTransform: 'none' },
            '& .MuiTabs-indicator': { height: 3, borderRadius: 1 },
          }}>
          {groupedRoles.map((g, i) => (
            <Tab key={g.key} label={
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                {g.label}
                <Chip label={g.roles.length} size="small"
                  sx={{ height: 20, fontSize: '0.625rem', fontWeight: 700, bgcolor: roleTab === i ? 'primary.main' : 'action.hover', color: roleTab === i ? 'white' : 'text.secondary' }} />
              </Box>
            } />
          ))}
        </Tabs>

        {/* Role checkboxes in a grid */}
        <Box sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))',
          gap: 1,
          p: 1.75,
          borderRadius: 1.5,
          bgcolor: 'action.hover',
          minHeight: 120,
        }}>
          {currentGroup.roles.length === 0 ? (
            <Typography variant="caption" sx={{ color: 'text.disabled', gridColumn: '1 / -1', textAlign: 'center', py: 3 }}>
              No roles in this category
            </Typography>
          ) : currentGroup.roles.map((role: any) => {
            const isSelected = form.roleIds.includes(role.id);
            return (
              <Box key={role.id} onClick={() => onToggleRole(role.id)}
                sx={{
                  display: 'flex', alignItems: 'center', gap: 1,
                  px: 1.25, py: 0.75, borderRadius: 1.25,
                  cursor: 'pointer',
                  bgcolor: isSelected ? '#6366F115' : 'transparent',
                  border: '1px solid',
                  borderColor: isSelected ? '#6366F140' : 'transparent',
                  '&:hover': { bgcolor: isSelected ? '#6366F120' : 'rgba(0,0,0,0.04)' },
                  transition: 'all 0.1s ease',
                }}>
                <Box sx={{
                  width: 18, height: 18, borderRadius: 0.5,
                  border: '2px solid',
                  borderColor: isSelected ? '#6366F1' : '#CBD5E1',
                  bgcolor: isSelected ? '#6366F1' : 'transparent',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0,
                  transition: 'all 0.1s ease',
                }}>
                  {isSelected && <Box component="span" sx={{ color: 'white', fontSize: '0.625rem', lineHeight: 1 }}>✓</Box>}
                </Box>
                <Typography variant="caption" sx={{
                  fontWeight: isSelected ? 700 : 500,
                  fontSize: '0.8125rem',
                  color: isSelected ? '#6366F1' : 'text.primary',
                  lineHeight: 1.2,
                }}>
                  {role.name}
                </Typography>
              </Box>
            );
          })}
        </Box>
        </>) : (
          <Typography variant="caption" sx={{ color: 'text.disabled', display: 'block', textAlign: 'center', py: 3 }}>
            No roles available — create roles first in Settings → Roles &amp; Permissions
          </Typography>
        )}
        {/* end Role Category Tabs */}
      </DialogContent>
      <DialogActions sx={{ px: 3.5, pb: 2.5, pt: 1.5 }}>
        <Button onClick={onClose} sx={{ color: 'text.secondary', textTransform: 'none', fontWeight: 600 }}>Cancel</Button>
        <Button variant="contained" onClick={onSave}
          disabled={!form.name.trim() || !form.username.trim() || !emailValid || saving}
          sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 700, px: 3 }}>
          {saving ? <CircularProgress size={16} sx={{ mr: 0.75 }} /> : null}
          {editing ? 'Update User' : 'Create User'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Main Component ───────────────────────────────────────────

export default function StaffSettings() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [detailUser, setDetailUser] = useState<any | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogKey, setDialogKey] = useState(0);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({ username: '', name: '', email: '', password: '', designation: '', nmcNo: '', qualification: '', signatureImage: '', roleIds: [] as string[] });
  const [saving, setSaving] = useState(false);
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null);
  const [resetPwdUser, setResetPwdUser] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { const [u, r] = await Promise.all([userApi.list(), rbacApi.getRoles()]); setUsers(u.data); setRoles(r.data); }
    catch (e: any) { setSnack({ msg: getErrorMessage(e), severity: 'error' }); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => { setEditing(null); setForm({ username: '', name: '', email: '', password: '', designation: '', nmcNo: '', qualification: '', signatureImage: '', roleIds: [] }); setDialogKey(k => k + 1); setDialogOpen(true); };
  const openEdit = (u: any) => { setEditing(u); setForm({ username: u.username, name: u.name, email: u.email, password: '', designation: u.designation || '', nmcNo: u.nmcNo || '', qualification: u.qualification || '', signatureImage: u.signatureImage || '', roleIds: u.userRoles?.map((r: any) => r.role?.id || r.roleId) || [] }); setDialogOpen(true); };
  const closeForm = () => { setDialogOpen(false); setEditing(null); setForm({ username: '', name: '', email: '', password: '', designation: '', nmcNo: '', qualification: '', signatureImage: '', roleIds: [] }); setDialogKey(k => k + 1); };
  const handleFormChange = (updates: any) => setForm(f => ({ ...f, ...updates }));
  const dismissSnack = () => setSnack(null);

  // Auto-dismiss snackbar after 3 seconds
  useEffect(() => {
    if (!snack) return;
    const t = setTimeout(() => setSnack(null), 3000);
    return () => clearTimeout(t);
  }, [snack]);
  const toggleRole = (roleId: string) => setForm(f => ({ ...f, roleIds: f.roleIds.includes(roleId) ? f.roleIds.filter(id => id !== roleId) : [...f.roleIds, roleId] }));

  const handleSave = async () => {
    const name = form.name.trim();
    const username = form.username.trim();
    const email = form.email.trim();
    if (!name || !username) return;
    if (email && !EMAIL_RE.test(email)) return;
    setSaving(true);
    try {
      const profileFields = {
        designation: form.designation || null,
        nmcNo: form.nmcNo || null,
        qualification: form.qualification || null,
        signatureImage: form.signatureImage || null,
      };
      if (editing) {
        const payload: any = { name, email, ...profileFields };
        if (form.password) payload.password = form.password;
        // Update user info via user API
        await userApi.update(editing.id, payload);
        // Assign roles via dedicated RBAC endpoint (separate permission)
        await rbacApi.assignUserRoles(editing.id, form.roleIds);
        setSnack({ msg: 'User updated', severity: 'success' });
      } else {
        await userApi.create({ username, name, email, roleIds: form.roleIds, ...profileFields, password: form.password || 'Staff@123' });
        setSnack({ msg: 'User created', severity: 'success' });
      }
      closeForm(); load();
    } catch (e: any) { setSnack({ msg: getErrorMessage(e), severity: 'error' }); }
    finally { setSaving(false); }
  };

  const handleDelete = (id: string, name: string) => setDeleteTarget({ id, name });

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { id } = deleteTarget;
    setDeleteTarget(null);
    try { await userApi.remove(id); setDetailUser(null); setSnack({ msg: 'User deleted', severity: 'success' }); load(); }
    catch (e: any) { setSnack({ msg: getErrorMessage(e), severity: 'error' }); }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>;

  const filteredUsers = users.filter(u =>
    !search || u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.username.toLowerCase().includes(search.toLowerCase()) || (u.email || '').toLowerCase().includes(search.toLowerCase())
  );

  // ── Table Styles ──────────────────────────────────────────────
  const headerSx = {
    fontWeight: 700, fontSize: '0.625rem', textTransform: 'uppercase' as const,
    letterSpacing: '0.04em', color: theme.palette.text.secondary,
    bgcolor: isDark ? theme.palette.background.default : '#F8FAFC',
    borderBottom: '2px solid', borderBottomColor: theme.palette.primary.main,
    py: 0.75, px: 1, whiteSpace: 'nowrap' as const,
  };
  const cellSx = {
    py: 0.75, px: 1, fontSize: '0.75rem',
    borderBottom: '1px solid', borderColor: isDark ? theme.palette.divider : '#F1F5F9',
  };

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 600, fontSize: '1rem' }}>Staff Management</Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary, fontSize: '0.75rem' }}>
            {users.length} user{users.length !== 1 ? 's' : ''} · {roles.length} roles
          </Typography>
        </Box>
        <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={openCreate}
          sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
          Add User
        </Button>
      </Box>

      {/* Search */}
      <TextField
        size="small"
        placeholder="Search by name, username, or email..."
        value={search}
        onChange={e => setSearch(e.target.value)}
        slotProps={{
          input: {
            startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 16, color: theme.palette.text.disabled }} /></InputAdornment>,
          },
        }}
        sx={{ mb: 1.5, maxWidth: 320, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.75rem' } }}
      />

      {/* HMIS-style Table */}
      {filteredUsers.length === 0 ? (
        <Card variant="outlined" sx={{ borderRadius: 2, bgcolor: isDark ? 'transparent' : '#FAFBFC' }}>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <PeopleIcon sx={{ fontSize: 40, color: theme.palette.text.disabled, opacity: 0.4, mb: 1 }} />
            <Typography variant="body1" sx={{ fontWeight: 600, color: theme.palette.text.secondary }}>
              {search ? 'No matching users' : 'No users found'}
            </Typography>
            <Typography variant="body2" sx={{ color: theme.palette.text.disabled, mt: 0.5 }}>
              {search ? 'Try adjusting your search query' : 'Click "Add User" to create the first user'}
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Card variant="outlined" sx={{ borderRadius: 1.5, overflow: 'hidden' }}>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={headerSx}>User</TableCell>
                  <TableCell sx={headerSx}>Username</TableCell>
                  <TableCell sx={headerSx}>Email</TableCell>
                  <TableCell sx={headerSx}>Roles</TableCell>
                  <TableCell sx={headerSx} align="center">Status</TableCell>
                  <TableCell sx={headerSx} align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredUsers.map((u) => {
                  const roleNames = u.userRoles?.map((ur: any) => ur.role?.name).filter(Boolean) || [];
                  const initials = (u.name || 'U').split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase();
                  return (
                    <TableRow key={u.id} hover
                      sx={{
                        cursor: 'pointer',
                        '&:hover': { bgcolor: isDark ? 'rgba(30,58,95,0.08)' : '#F8FAFC' },
                        transition: 'background-color 0.1s ease',
                      }}
                      onClick={() => setDetailUser(u)}>
                      <TableCell sx={cellSx}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Avatar sx={{
                            width: 28, height: 28, borderRadius: 1,
                            bgcolor: u.isActive !== false ? '#6366F1' : '#CBD5E1',
                            fontSize: '0.625rem', fontWeight: 700, flexShrink: 0,
                          }}>{initials}</Avatar>
                          <Typography sx={{ fontWeight: 600, fontSize: '0.8125rem', color: theme.palette.text.primary }}>
                            {u.name}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <Typography sx={{ fontSize: '0.6875rem', fontFamily: 'monospace', color: theme.palette.text.secondary, fontWeight: 500 }}>
                          @{u.username}
                        </Typography>
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <Typography sx={{ fontSize: '0.6875rem', color: u.email ? theme.palette.text.secondary : theme.palette.text.disabled }}>
                          {u.email || '—'}
                        </Typography>
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <Box sx={{ display: 'flex', gap: 0.3, flexWrap: 'wrap' }}>
                          {roleNames.slice(0, 2).map((role: string, idx: number) => (
                            <Chip key={idx} label={role} size="small"
                              sx={{ height: 18, fontSize: '0.55rem', fontWeight: 600, bgcolor: '#6366F110', color: '#6366F1' }} />
                          ))}
                          {roleNames.length > 2 && (
                            <Chip label={`+${roleNames.length - 2}`} size="small"
                              sx={{ height: 18, fontSize: '0.55rem', fontWeight: 600 }} variant="outlined" />
                          )}
                          {roleNames.length === 0 && (
                            <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.625rem' }}>—</Typography>
                          )}
                        </Box>
                      </TableCell>
                      <TableCell sx={{ ...cellSx, textAlign: 'center' }}>
                        <Chip label={u.isActive !== false ? 'Active' : 'Inactive'} size="small"
                          color={u.isActive !== false ? 'success' : 'default'}
                          variant="outlined"
                          sx={{ height: 18, fontSize: '0.5625rem', fontWeight: 600 }} />
                      </TableCell>
                      <TableCell sx={{ ...cellSx, textAlign: 'right' }} onClick={e => e.stopPropagation()}>
                        <Tooltip title="Edit user">
                          <IconButton size="small" onClick={() => openEdit(u)} sx={{ color: theme.palette.text.secondary, '&:hover': { color: theme.palette.primary.main } }}>
                            <EditIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Reset password">
                          <IconButton size="small" onClick={() => setResetPwdUser(u)} sx={{ color: theme.palette.text.secondary, '&:hover': { color: '#D97706' } }}>
                            <LockResetIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete user">
                          <IconButton size="small" onClick={() => handleDelete(u.id, u.name)} sx={{ color: theme.palette.text.secondary, '&:hover': { color: '#DC2626' } }}>
                            <DeleteIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}

      {/* Dialogs */}
      <StaffDetailDialog open={!!detailUser} user={detailUser}
        onClose={() => setDetailUser(null)} onEdit={openEdit} onDelete={handleDelete} onResetPwd={(u) => setResetPwdUser(u)} />
      <StaffFormDialog open={dialogOpen} dialogKey={dialogKey} editing={editing} form={form} saving={saving} roles={roles}
        onClose={closeForm} onFormChange={handleFormChange} onToggleRole={toggleRole} onSave={handleSave} />
      <ResetPasswordDialog open={!!resetPwdUser} user={resetPwdUser}
        onClose={() => setResetPwdUser(null)} onDone={() => setSnack({ msg: 'Password reset successfully', severity: 'success' })} />
      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete user "${deleteTarget?.name || ''}"?`}
        message="This will permanently remove the user account and its role assignments. This action cannot be undone."
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />

      {/* Snackbar with auto-dismiss */}
      {snack && (
        <Box onClick={dismissSnack} sx={{
          position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', zIndex: 1400,
          px: 2.5, py: 1.5, borderRadius: 2, cursor: 'pointer',
          bgcolor: snack.severity === 'success' ? '#065F46' : '#991B1B',
          color: 'white', fontWeight: 500, fontSize: '0.8125rem',
          display: 'flex', alignItems: 'center', gap: 1,
          boxShadow: snack.severity === 'success'
            ? '0 8px 24px rgba(5,150,105,0.25)'
            : '0 8px 24px rgba(220,38,38,0.25)',
        }}>
          <span>{snack.severity === 'success' ? '✓' : '⚠'}</span> {snack.msg}
        </Box>
      )}
    </Box>
  );
}
