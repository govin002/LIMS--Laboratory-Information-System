import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import InputLabel from '@mui/material/InputLabel';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Table from '@mui/material/Table';
import TableHead from '@mui/material/TableHead';
import TableBody from '@mui/material/TableBody';
import TableRow from '@mui/material/TableRow';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import Avatar from '@mui/material/Avatar';
import { useTheme } from '@mui/material/styles';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import ScienceIcon from '@mui/icons-material/Science';
import TuneIcon from '@mui/icons-material/Tune';
import SearchIcon from '@mui/icons-material/Search';
import InputAdornment from '@mui/material/InputAdornment';
import {
  StatusChip, SettingsDialog, DialogHeader,
  SettingsDialogContent, SettingsDialogActions,
  SettingsSnackbar, DeleteButton, EditButton, DeleteSmallButton, type SnackState,
} from '../../components/settings/SettingsComponents';
import { testApi, paramApi, deptApi, methodApi, sourceApi, unitApi, antibioticApi, organismApi } from '../../lib/api-settings';
import type { LaboratoryTest, TestParameter } from '../../types';
import ConfirmDialog from '../../components/ConfirmDialog';

// ═══════════════════════════════════════════════════════════════
// Test Form Dialog
// ═══════════════════════════════════════════════════════════════

interface TestForm {
  code: string; name: string; departmentId: string; methodId: string; sourceId: string;
  prefix: string; sufix: string; category: string; price: number; sortOrder: number; isActive: boolean;
}

const emptyTest: TestForm = {
  code: '', name: '', departmentId: '', methodId: '', sourceId: '',
  prefix: '', sufix: '', category: '', price: 0, sortOrder: 0, isActive: true,
};

function TestFormDialog({ open, editing, form, saving, depts, methods, sources, onClose, onFormChange, onSave }: {
  open: boolean; editing: LaboratoryTest | null; form: TestForm; saving: boolean;
  depts: any[]; methods: any[]; sources: any[]; onClose: () => void;
  onFormChange: (updates: any) => void; onSave: () => void;
}) {
  return (
    <SettingsDialog open={open} onClose={onClose} maxWidth="md">
      <DialogHeader icon={<ScienceIcon />} title={editing ? 'Edit Test' : 'Add Test'} onClose={onClose} />
      <SettingsDialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField label="Code" value={form.code} onChange={(e) => onFormChange({ code: e.target.value })} required fullWidth size="small" />
            <TextField label="Name" value={form.name} onChange={(e) => onFormChange({ name: e.target.value })} required fullWidth size="small" />
          </Box>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Department</InputLabel>
              <Select value={form.departmentId} onChange={(e) => onFormChange({ departmentId: e.target.value })} label="Department">
                <MenuItem value="">— None —</MenuItem>
                {depts.map(d => <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>)}
              </Select>
            </FormControl>
            <TextField label="Category" value={form.category} onChange={(e) => onFormChange({ category: e.target.value })} fullWidth size="small" />
          </Box>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Method</InputLabel>
              <Select value={form.methodId} onChange={(e) => onFormChange({ methodId: e.target.value })} label="Method">
                <MenuItem value="">— None —</MenuItem>
                {methods.map(m => <MenuItem key={m.id} value={m.id}>{m.name}</MenuItem>)}
              </Select>
            </FormControl>
            <FormControl fullWidth size="small">
              <InputLabel>Source</InputLabel>
              <Select value={form.sourceId} onChange={(e) => onFormChange({ sourceId: e.target.value })} label="Source">
                <MenuItem value="">— None —</MenuItem>
                {sources.map(s => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
              </Select>
            </FormControl>
          </Box>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField label="Prefix" value={form.prefix} onChange={(e) => onFormChange({ prefix: e.target.value })} fullWidth size="small" placeholder="e.g. HEM" />
            <TextField label="Suffix" value={form.sufix} onChange={(e) => onFormChange({ sufix: e.target.value })} fullWidth size="small" />
          </Box>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <TextField label="Price (NPR)" type="number" value={form.price} onChange={(e) => onFormChange({ price: Number(e.target.value) })} fullWidth size="small"
              onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }} />
            <TextField label="Display Order" type="number" value={form.sortOrder} onChange={(e) => onFormChange({ sortOrder: Number(e.target.value) })} fullWidth size="small"
              placeholder="Lower = first" onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }} />
          </Box>
          <FormControlLabel control={<Switch size="small" checked={form.isActive} onChange={(e) => onFormChange({ isActive: e.target.checked })} />} label="Active" />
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

// ═══════════════════════════════════════════════════════════════
// Test Detail + Parameters Dialog (unchanged, already well-designed)
// ═══════════════════════════════════════════════════════════════

function TestDetailDialog({ open, test, units, onClose, onEdit, onDelete }: {
  open: boolean; test: LaboratoryTest | null; units: any[];
  onClose: () => void; onEdit: (t: LaboratoryTest) => void; onDelete: (id: string, name: string) => void;
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const [params, setParams] = useState<TestParameter[]>([]);
  const [paramsLoading, setParamsLoading] = useState(false);

  const [editingP, setEditingP] = useState<TestParameter | null>(null);
  const [pForm, setPForm] = useState({
    name: '', inputType: 'text', unitId: '', referenceRange: '',
    defaultValue: '', options: '', gender: 'General', sortOrder: 0, isHeading: false,
    decimalPlaces: 2, growthOptions: '', antibioticIds: '', trackGrowth: true, organismIds: '',
    ageMinMonths: '' as string | number, ageMaxMonths: '' as string | number,
  });
  const [paramSnack, setParamSnack] = useState<SnackState>(null);
  const [antibiotics, setAntibiotics] = useState<any[]>([]);
  const [organisms, setOrganisms] = useState<any[]>([]);
  const [paramDeleteTarget, setParamDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    if (open && test) {
      loadParams(test.id);
      loadAntibiotics();
      loadOrganisms();
    }
  }, [open, test]);

  const loadAntibiotics = async () => {
    try {
      const { data } = await antibioticApi.list();
      setAntibiotics(data || []);
    } catch { /* silent */ }
  };

  const loadOrganisms = async () => {
    try {
      const { data } = await organismApi.list();
      setOrganisms(data || []);
    } catch { /* silent */ }
  };

  const loadParams = async (testId: string) => {
    setParamsLoading(true);
    try { const { data } = await paramApi.list(testId); setParams(data); }
    catch { setParamSnack({ msg: 'Failed to load parameters', severity: 'error' }); }
    finally { setParamsLoading(false); }
  };

  const addParam = async () => {
    if (!pForm.name.trim() || !test) return;
    try {
      const payload = {
        ...pForm,
        unitId: pForm.unitId || undefined,
        growthOptions: pForm.growthOptions || undefined,
        antibioticIds: pForm.antibioticIds || undefined,
        organismIds: pForm.organismIds || undefined,
        // Empty age fields = unbounded (omit from payload)
        ageMinMonths: pForm.ageMinMonths === '' ? undefined : Number(pForm.ageMinMonths),
        ageMaxMonths: pForm.ageMaxMonths === '' ? undefined : Number(pForm.ageMaxMonths),
      };
      if (editingP) { await paramApi.update(editingP.id, payload); }
      else { await paramApi.create(test.id, payload); }
      resetPForm(); loadParams(test.id);
      setParamSnack({ msg: editingP ? 'Parameter updated' : 'Parameter added', severity: 'success' });
    } catch { setParamSnack({ msg: 'Failed to save parameter', severity: 'error' }); }
  };

  const editParam = (p: TestParameter) => {
    setEditingP(p);
    setPForm({
      name: p.name, inputType: p.inputType, unitId: p.unitId || '',
      referenceRange: p.referenceRange || '', defaultValue: p.defaultValue || '',
      options: p.options || '', gender: p.gender || 'General', sortOrder: p.sortOrder, isHeading: p.isHeading,
      decimalPlaces: p.decimalPlaces ?? 2, growthOptions: p.growthOptions || '', antibioticIds: p.antibioticIds || '',
      trackGrowth: p.trackGrowth ?? true, organismIds: p.organismIds || '',
      ageMinMonths: p.ageMinMonths ?? '', ageMaxMonths: p.ageMaxMonths ?? '',
    });
  };

  const delParam = (id: string, name: string) => setParamDeleteTarget({ id, name });

  const confirmDelParam = async () => {
    if (!paramDeleteTarget) return;
    const { id } = paramDeleteTarget;
    setParamDeleteTarget(null);
    try { await paramApi.remove(id); if (test) loadParams(test.id); setParamSnack({ msg: 'Parameter deleted', severity: 'success' }); }
    catch { setParamSnack({ msg: 'Failed to delete parameter', severity: 'error' }); }
  };

  const resetPForm = () => {
    setEditingP(null);
    setPForm({ name: '', inputType: 'text', unitId: '', referenceRange: '', defaultValue: '', options: '', gender: 'Both', sortOrder: 0, isHeading: false, decimalPlaces: 2, growthOptions: '', antibioticIds: '', trackGrowth: true, organismIds: '', ageMinMonths: '' as string | number, ageMaxMonths: '' as string | number });

  };

  if (!test) return null;

  return (
    <SettingsDialog open={open} onClose={onClose} maxWidth="md" maxHeight="85vh">
      <DialogHeader icon={<ScienceIcon />} title={test.name} subtitle={test.code} onClose={onClose}
        action={
          <Button size="small" variant="outlined" startIcon={<EditIcon />}
            onClick={() => onEdit(test)}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.65rem' }}>
            Edit Test
          </Button>
        }
      />
      <SettingsDialogContent sx={{ px: 2, py: 2 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mb: 2, px: 1 }}>
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5 }}>Department</Typography>
            <Typography variant="body2" sx={{ fontWeight: 500 }}>{test.department || '—'}</Typography>
          </Box>
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5 }}>Price</Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>रू {test.price?.toLocaleString()}</Typography>
          </Box>
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5 }}>Category</Typography>
            <Typography variant="body2">{test.category || '—'}</Typography>
          </Box>
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5 }}>Display Order</Typography>
            <Typography variant="body2">{test.sortOrder ?? 0}</Typography>
          </Box>
          <StatusChip active={test.isActive} />
        </Box>

        <Typography variant="subtitle2" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 0.5, mb: 1.5, px: 1 }}>
          <TuneIcon sx={{ fontSize: 16 }} /> Parameters ({params.length})
        </Typography>

        {paramsLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}><CircularProgress size={20} /></Box>
        ) : (
          <>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, mb: 2 }}>
              {params.map(p => (
                <Box key={p.id} sx={{
                  display: 'flex', alignItems: 'center', gap: 1, py: 0.5, px: 1,
                  borderRadius: 1, bgcolor: isDark ? 'rgba(255,255,255,0.02)' : '#FAFBFC',
                  border: '1px solid', borderColor: 'divider',
                }}>
                  <Chip label={p.isHeading ? 'HEADING' : p.inputType} size="small"
                    color={p.isHeading ? 'info' : 'default'} variant="outlined"
                    sx={{ minWidth: 55, height: 18, fontSize: '0.55rem', fontWeight: 600 }} />
                  <Typography variant="body2" sx={{ flex: 1, fontWeight: p.isHeading ? 700 : 400, fontSize: '0.8rem' }}>
                    {p.name}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', width: 70, fontSize: '0.65rem' }}>
                    {p.referenceRange || '—'}
                  </Typography>
                  {p.gender && p.gender !== 'General' && p.gender !== 'Both' && (
                    <Chip size="small" variant="outlined" sx={{ minWidth: 46, height: 16, fontSize: '0.5rem', fontWeight: 700 }}
                      color={p.gender === 'Male' ? 'primary' : p.gender === 'Female' ? 'secondary' : 'warning'}
                      label={p.gender === 'Children' && p.ageMinMonths != null
                        ? `KID ${p.ageMinMonths}-${p.ageMaxMonths ?? '∞'}m`
                        : p.gender.charAt(0)} />
                  )}
                  <Typography variant="caption" sx={{ color: 'text.secondary', width: 50, fontSize: '0.65rem' }}>
                    {units.find(u => u.id === p.unitId)?.name || p.unitId || '—'}
                  </Typography>
                  <EditButton onClick={() => editParam(p)} />
                  <DeleteSmallButton onClick={() => delParam(p.id, p.name)} />
                </Box>
              ))}
              {params.length === 0 && (
                <Typography variant="body2" sx={{ color: 'text.disabled', textAlign: 'center', py: 1 }}>
                  No parameters — add one below
                </Typography>
              )}
            </Box>

            <Box sx={{
              p: 1.5, borderRadius: 1.5,
              bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#FAFBFC',
              border: '1px solid', borderColor: 'divider',
            }}>
              <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', mb: 1, display: 'block' }}>
                {editingP ? 'Edit Parameter' : 'Add New Parameter'}
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                  <TextField size="small" label="Name" value={pForm.name}
                    onChange={e => setPForm(f => ({ ...f, name: e.target.value }))} sx={{ minWidth: 140 }} />
                  <FormControl size="small" sx={{ minWidth: 90 }}>
                    <InputLabel>Input Type</InputLabel>
                    <Select value={pForm.inputType}
                      onChange={e => setPForm(f => ({ ...f, inputType: e.target.value }))} label="Input Type">
                      <MenuItem value="text">Text</MenuItem>
                      <MenuItem value="numeric">Numeric</MenuItem>
                      <MenuItem value="select">Select (Dropdown)</MenuItem>
                      <MenuItem value="textarea">Multiline Text</MenuItem>
                      <MenuItem value="organism">🧫 Organism</MenuItem>
                    </Select>
                  </FormControl>
                  {pForm.inputType === 'numeric' && (
                    <TextField size="small" label="Decimal Places" type="number" value={pForm.decimalPlaces}
                      onChange={e => setPForm(f => ({ ...f, decimalPlaces: Math.max(0, Number(e.target.value)) }))}
                      sx={{ width: 100 }} slotProps={{ htmlInput: { min: 0, max: 6 } }}
                      helperText="0 = whole numbers, 2 = 0.00" />
                  )}
                  <FormControl size="small" sx={{ minWidth: 90 }}>
                    <InputLabel>Unit</InputLabel>
                    <Select value={pForm.unitId}
                      onChange={e => setPForm(f => ({ ...f, unitId: e.target.value }))} label="Unit">
                      <MenuItem value="">—</MenuItem>
                      {units.map(u => <MenuItem key={u.id} value={u.id}>{u.name}</MenuItem>)}
                    </Select>
                  </FormControl>
                  <TextField size="small" label="Ref Range" value={pForm.referenceRange}
                    onChange={e => setPForm(f => ({ ...f, referenceRange: e.target.value }))} sx={{ minWidth: 85 }} />
                  <FormControl size="small" sx={{ minWidth: 96 }}>
                    <InputLabel>Applies To</InputLabel>
                    <Select value={pForm.gender}
                      onChange={e => setPForm(f => ({ ...f, gender: e.target.value }))} label="Applies To">
                      <MenuItem value="General">General</MenuItem>
                      <MenuItem value="Male">Male</MenuItem>
                      <MenuItem value="Female">Female</MenuItem>
                      <MenuItem value="Children">Children</MenuItem>
                      <MenuItem value="Both">Both (legacy)</MenuItem>
                    </Select>
                  </FormControl>
                  {(pForm.gender === 'Children' || pForm.gender !== 'General' || pForm.ageMinMonths !== '' || pForm.ageMaxMonths !== '') && (
                    <>
                      <TextField size="small" label="Age ≥" type="number" value={pForm.ageMinMonths}
                        onChange={e => setPForm(f => ({ ...f, ageMinMonths: e.target.value }))}
                        sx={{ width: 92 }} placeholder="—" slotProps={{ htmlInput: { min: 0 } }}
                        helperText="months" />
                      <TextField size="small" label="Age ≤" type="number" value={pForm.ageMaxMonths}
                        onChange={e => setPForm(f => ({ ...f, ageMaxMonths: e.target.value }))}
                        sx={{ width: 92 }} placeholder="—" slotProps={{ htmlInput: { min: 0 } }}
                        helperText="months" />
                    </>
                  )}
                  <TextField size="small" label="Sort" type="number" value={pForm.sortOrder}
                    onChange={e => setPForm(f => ({ ...f, sortOrder: Number(e.target.value) }))}
                    sx={{ width: 60 }} placeholder="0"
                    onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault(); }} />
                  <FormControlLabel control={<Switch size="small" checked={pForm.isHeading}
                    onChange={e => setPForm(f => ({ ...f, isHeading: e.target.checked }))} />}
                    label="Heading" sx={{ m: 0 }} />
                  <Button size="small" variant="contained" onClick={addParam}
                    sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.7rem' }}>
                    {editingP ? 'Update' : 'Add'}
                  </Button>
                  {editingP && (
                    <Button size="small" onClick={resetPForm}
                      sx={{ textTransform: 'none', fontSize: '0.7rem', color: 'text.secondary' }}>
                      Cancel
                    </Button>
                  )}
                </Box>

                {pForm.inputType === 'select' && (
                  <Box>
                    <TextField size="small" label="Options (comma-separated)" value={pForm.options} fullWidth
                      onChange={e => setPForm(f => ({ ...f, options: e.target.value }))}
                      placeholder="e.g. Positive, Negative, Equivocal" />
                    <Typography variant="caption" sx={{ color: 'text.disabled', mt: 0.25, display: 'block' }}>
                      Separate each option with a comma.
                    </Typography>
                  </Box>
                )}

                {pForm.inputType === 'organism' && (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    {/* Track Growth toggle */}
                    <FormControlLabel control={
                      <Switch size="small" checked={pForm.trackGrowth}
                        onChange={e => setPForm(f => ({ ...f, trackGrowth: e.target.checked }))} />
                    } label={
                      <Box component="span" sx={{ fontSize: '0.75rem' }}>Track Growth <Typography variant="caption" sx={{ color: 'text.disabled' }}>(show growth/colony fields)</Typography></Box>
                    } sx={{ m: 0 }} />

                    {/* Growth Options (only when trackGrowth is on) */}
                    {pForm.trackGrowth && (
                      <>
                        <TextField size="small" label="Growth Options (comma-separated)" value={pForm.growthOptions} fullWidth
                          onChange={e => setPForm(f => ({ ...f, growthOptions: e.target.value }))}
                          placeholder="e.g. Scanty, Moderate, Heavy, No Growth" />
                        <Typography variant="caption" sx={{ color: 'text.disabled', display: 'block' }}>
                          Define the possible growth levels for this organism parameter.
                        </Typography>
                      </>
                    )}

                    {/* Pre-configured Organisms */}
                    <FormControl size="small" fullWidth>
                      <InputLabel>Pre-configured Organisms</InputLabel>
                      <Select
                        multiple
                        value={pForm.organismIds ? pForm.organismIds.split(',').filter(Boolean) : []}
                        onChange={e => setPForm(f => ({ ...f, organismIds: (e.target.value as string[]).join(',') }))}
                        label="Pre-configured Organisms"
                        renderValue={(selected: string[]) =>
                          selected.map(id => organisms.find(o => o.id === id)?.name || id).join(', ')
                        }
                      >
                        {organisms.length === 0 && (
                          <MenuItem disabled value=""><em>No organisms configured — add them in Metadata Settings</em></MenuItem>
                        )}
                        {organisms.map(o => (
                          <MenuItem key={o.id} value={o.id}>
                            {o.name}{o.prefix ? ` (${o.prefix})` : ''}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                    <Typography variant="caption" sx={{ color: 'text.disabled', display: 'block' }}>
                      Select which organisms are relevant for this test. These will appear as pre-filled rows in result entry. Leave empty to allow free-form organism selection.
                    </Typography>

                    {/* Antibiotics for AST */}
                    <FormControl size="small" fullWidth>
                      <InputLabel>Antibiotics for AST</InputLabel>
                      <Select
                        multiple
                        value={pForm.antibioticIds ? pForm.antibioticIds.split(',').filter(Boolean) : []}
                        onChange={e => setPForm(f => ({ ...f, antibioticIds: (e.target.value as string[]).join(',') }))}
                        label="Antibiotics for AST"
                        renderValue={(selected: string[]) =>
                          selected.map(id => antibiotics.find(ab => ab.id === id)?.name || id).join(', ')
                        }
                      >
                        {antibiotics.length === 0 && (
                          <MenuItem disabled value=""><em>No antibiotics configured — add them in Metadata Settings</em></MenuItem>
                        )}
                        {antibiotics.map(ab => (
                          <MenuItem key={ab.id} value={ab.id}>
                            {ab.name} ({ab.code})
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                    <Typography variant="caption" sx={{ color: 'text.disabled', display: 'block' }}>
                      Select the antibiotics to test susceptibility against this organism. Add more antibiotics in Settings → Metadata.
                    </Typography>
                  </Box>
                )}
              </Box>
            </Box>
          </>
        )}
      </SettingsDialogContent>
      <SettingsDialogActions>
        <Box sx={{ flex: 1 }}>
          <DeleteButton onClick={() => onDelete(test.id, test.name)} label="Delete test" />
        </Box>
        <Button size="small" onClick={onClose} sx={{ color: 'text.secondary', textTransform: 'none' }}>Close</Button>
      </SettingsDialogActions>
      <ConfirmDialog
        open={!!paramDeleteTarget}
        title={`Delete parameter "${paramDeleteTarget?.name || ''}"?`}
        message="This action cannot be undone."
        onClose={() => setParamDeleteTarget(null)}
        onConfirm={confirmDelParam}
      />
      <SettingsSnackbar snack={paramSnack} onClose={() => setParamSnack(null)} />
    </SettingsDialog>
  );
}

// ═══════════════════════════════════════════════════════════════
// Main Component
// ═══════════════════════════════════════════════════════════════

export default function CatalogSettings() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [tests, setTests] = useState<LaboratoryTest[]>([]);
  const [depts, setDepts] = useState<any[]>([]);
  const [methods, setMethods] = useState<any[]>([]);
  const [sources, setSources] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [detailTest, setDetailTest] = useState<LaboratoryTest | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LaboratoryTest | null>(null);
  const [form, setForm] = useState<TestForm>(emptyTest);
  const [saving, setSaving] = useState(false);
  const [snack, setSnack] = useState<SnackState>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [t, d, m, s, u] = await Promise.all([testApi.list(), deptApi.list(), methodApi.list(), sourceApi.list(), unitApi.list()]);
      setTests(t.data); setDepts(d.data); setMethods(m.data); setSources(s.data); setUnits(u.data);
    } catch { setSnack({ msg: 'Failed to load', severity: 'error' }); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => { setEditing(null); setForm(emptyTest); setDialogOpen(true); };
  const openEdit = (t: LaboratoryTest) => {
    setEditing(t);
    setForm({
      code: t.code, name: t.name, departmentId: t.departmentId || '',
      methodId: (t as any).methodId || '', sourceId: (t as any).sourceId || '',
      prefix: (t as any).prefix || '', sufix: (t as any).sufix || '',
      category: t.category || '', price: t.price, sortOrder: (t as any).sortOrder ?? 0, isActive: t.isActive,
    });
    setDialogOpen(true);
  };
  const closeForm = () => { setDialogOpen(false); setEditing(null); setForm(emptyTest); };
  const handleFormChange = (updates: any) => setForm(f => ({ ...f, ...updates }));

  const handleSave = async () => {
    if (!form.name.trim() || !form.code.trim()) return;
    setSaving(true);
    try {
      const { prefix, sufix, sortOrder, ...rest } = form;
      const payload = { ...rest, prefix: prefix || undefined, sufix: sufix || undefined, sortOrder: sortOrder || 0 };
      if (editing) {
        await testApi.update(editing.id, payload);
        setSnack({ msg: 'Test updated', severity: 'success' });
        closeForm();
      } else {
        const { data: newTest } = await testApi.create(payload);
        setSnack({ msg: 'Test created', severity: 'success' });
        closeForm();
        setDetailTest(newTest);
      }
      load();
    } catch { setSnack({ msg: 'Save failed', severity: 'error' }); }
    finally { setSaving(false); }
  };

  const handleDelete = (id: string, name: string) => setDeleteTarget({ id, name });

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { id } = deleteTarget;
    setDeleteTarget(null);
    try { await testApi.remove(id); setDetailTest(null); setSnack({ msg: 'Test deleted', severity: 'success' }); load(); }
    catch { setSnack({ msg: 'Delete failed — may have bills', severity: 'error' }); }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>;

  const deptNames = [...new Set(tests.map(t => t.department).filter(Boolean))].sort() as string[];

  const filteredTests = tests.filter(t =>
    (!search || t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.code.toLowerCase().includes(search.toLowerCase()) || (t.department || '').toLowerCase().includes(search.toLowerCase())) &&
    (!deptFilter || t.department === deptFilter)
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
          <Typography variant="h6" sx={{ fontWeight: 600, fontSize: '1rem' }}>Test Catalog</Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary, fontSize: '0.75rem' }}>
            {tests.length} test{tests.length !== 1 ? 's' : ''} — {depts.length} departments
          </Typography>
        </Box>
        <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={openCreate}
          sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
          Add Test
        </Button>
      </Box>

      {/* Filters bar */}
      <Box sx={{
        display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap',
        mb: 1.5,
      }}>
        <TextField
          size="small"
          placeholder="Search tests by name, code, or dept..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          slotProps={{
            input: {
              startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 16, color: theme.palette.text.disabled }} /></InputAdornment>,
            },
          }}
          sx={{ minWidth: 240, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.75rem' } }}
        />
        {/* Department filter (matching HMIS) */}
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <Select
            value={deptFilter}
            onChange={e => setDeptFilter(e.target.value)}
            displayEmpty
            sx={{ fontSize: '0.75rem', borderRadius: 1.5, bgcolor: theme.palette.background.paper }}
          >
            <MenuItem value="" sx={{ fontSize: '0.75rem' }}>All Departments</MenuItem>
            {deptNames.map(d => (
              <MenuItem key={d} value={d} sx={{ fontSize: '0.75rem' }}>{d}</MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      {/* HMIS-style Table */}
      {filteredTests.length === 0 ? (
        <Card variant="outlined" sx={{ borderRadius: 2, bgcolor: isDark ? 'transparent' : '#FAFBFC' }}>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <ScienceIcon sx={{ fontSize: 40, color: theme.palette.text.disabled, opacity: 0.4, mb: 1 }} />
            <Typography variant="body1" sx={{ fontWeight: 600, color: theme.palette.text.secondary }}>
              {search || deptFilter ? 'No matching tests' : 'No tests found'}
            </Typography>
            <Typography variant="body2" sx={{ color: theme.palette.text.disabled, mt: 0.5 }}>
              {search || deptFilter ? 'Try adjusting your search or filter' : 'Click "Add Test" to create the first test'}
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Card variant="outlined" sx={{ borderRadius: 1.5, overflow: 'hidden' }}>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={headerSx}>Code</TableCell>
                  <TableCell sx={headerSx}>Test Name</TableCell>
                  <TableCell sx={headerSx}>Department</TableCell>
                  <TableCell sx={headerSx}>Method</TableCell>
                  <TableCell sx={headerSx} align="right">Price</TableCell>
                  <TableCell sx={headerSx} align="center">Display Order</TableCell>
                  <TableCell sx={headerSx} align="center">Status</TableCell>
                  <TableCell sx={headerSx} align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredTests.map((t) => {
                  const methodName = methods.find(m => m.id === (t as any).methodId)?.name;
                  return (
                    <TableRow key={t.id} hover
                      sx={{
                        cursor: 'pointer',
                        '&:hover': { bgcolor: isDark ? 'rgba(30,58,95,0.08)' : '#F8FAFC' },
                        transition: 'background-color 0.1s ease',
                      }}
                      onClick={() => setDetailTest(t)}>
                      <TableCell sx={cellSx}>
                        <Typography sx={{
                          fontSize: '0.6875rem', fontWeight: 600, fontFamily: 'monospace',
                          color: isDark ? '#60A5FA' : '#1E40AF',
                        }}>
                          {t.code}
                        </Typography>
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Avatar sx={{
                            width: 24, height: 24, borderRadius: 0.75,
                            bgcolor: '#0D9488', fontSize: '0.5rem', fontWeight: 700, flexShrink: 0,
                          }}>
                            {t.name.charAt(0)}
                          </Avatar>
                          <Typography sx={{ fontWeight: 600, fontSize: '0.8125rem', color: theme.palette.text.primary }}>
                            {t.name}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <Typography sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary }}>
                          {t.department || '—'}
                        </Typography>
                      </TableCell>
                      <TableCell sx={cellSx}>
                        <Typography sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary }}>
                          {methodName || '—'}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ ...cellSx, textAlign: 'right' }}>
                        <Typography sx={{ fontSize: '0.6875rem', fontWeight: 600, color: theme.palette.text.primary }}>
                          रू {t.price?.toLocaleString() || '0'}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ ...cellSx, textAlign: 'center' }}>
                        <Typography sx={{ fontSize: '0.6875rem', color: theme.palette.text.secondary }}>
                          {(t as any).sortOrder ?? 0}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ ...cellSx, textAlign: 'center' }}>
                        <Chip label={t.isActive ? 'Active' : 'Inactive'} size="small"
                          color={t.isActive ? 'success' : 'default'}
                          variant="outlined"
                          sx={{ height: 18, fontSize: '0.5625rem', fontWeight: 600 }} />
                      </TableCell>
                      <TableCell sx={{ ...cellSx, textAlign: 'right' }} onClick={e => e.stopPropagation()}>
                        <Tooltip title="Edit test">
                          <IconButton size="small" onClick={() => openEdit(t)}
                            sx={{ color: theme.palette.text.secondary, '&:hover': { color: theme.palette.primary.main } }}>
                            <EditIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Manage parameters">
                          <IconButton size="small" onClick={() => setDetailTest(t)}
                            sx={{ color: theme.palette.text.secondary, '&:hover': { color: '#0D9488' } }}>
                            <TuneIcon sx={{ fontSize: 14 }} />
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

      <TestDetailDialog open={!!detailTest} test={detailTest} units={units}
        onClose={() => setDetailTest(null)} onEdit={openEdit} onDelete={handleDelete} />
      <TestFormDialog open={dialogOpen} editing={editing} form={form} saving={saving}
        depts={depts} methods={methods} sources={sources}
        onClose={closeForm} onFormChange={handleFormChange} onSave={handleSave} />
      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete test "${deleteTarget?.name || ''}"?`}
        message="This action cannot be undone. Tests with existing bills cannot be deleted."
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
      <SettingsSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  );
}
