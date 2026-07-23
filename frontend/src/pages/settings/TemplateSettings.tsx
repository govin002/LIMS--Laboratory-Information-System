import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import InputLabel from '@mui/material/InputLabel';
import FormControl from '@mui/material/FormControl';
import Switch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import Chip from '@mui/material/Chip';
import { useTheme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import Tooltip from '@mui/material/Tooltip';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import InputAdornment from '@mui/material/InputAdornment';
import CircularProgress from '@mui/material/CircularProgress';
import DescriptionIcon from '@mui/icons-material/Description';
import ReceiptIcon from '@mui/icons-material/Receipt';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import TemplateBuilder, { createDefaultTemplate } from '../../components/TemplateBuilder';
import type { TemplateContent } from '../../lib/templateTypes';
import { PAGE_SIZES } from '../../lib/templateTypes';
import { templateApi, deptApi } from '../../lib/api-settings';

// ─── Type Config ───────────────────────────────────────────────

const TYPE_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string; bg: string }> = {
  report:  { label: 'Report',  icon: <DescriptionIcon />,  color: '#0D9488', bg: '#F0FDFA' },
  bill:    { label: 'Bill',    icon: <ReceiptIcon />,      color: '#2E5A8A', bg: '#EFF4F8' },
  sticker: { label: 'Sticker', icon: <LocalOfferIcon />,   color: '#7C3AED', bg: '#F5F3FF' },
};

const TYPE_TABS = [
  { value: '',    label: 'All',       icon: null },
  { value: 'report',  label: 'Reports',   icon: <DescriptionIcon /> },
  { value: 'bill',    label: 'Bills',     icon: <ReceiptIcon /> },
  { value: 'sticker', label: 'Stickers',  icon: <LocalOfferIcon /> },
];

const PAGE_SIZE_OPTIONS = Object.keys(PAGE_SIZES);

/** Helper: slugify a department name into a template category value */
function slugify(name: string): string {
  return name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
}

/** Hardcoded categories for non-report types */
const BILL_CATEGORIES = [
  { value: 'invoice', label: 'Invoice' },
  { value: 'receipt', label: 'Receipt' },
  { value: 'advance', label: 'Advance' },
  { value: 'proforma', label: 'Proforma' },
];

const STICKER_CATEGORIES = [
  { value: 'default', label: 'Default' },
  { value: 'large', label: 'Large' },
  { value: 'small_vial', label: 'Small Vial' },
];

// ─── Mini Preview Thumbnail ────────────────────────────────────

function MiniPreview({ type, pageSize, elementCount }: { type: string; pageSize: string; elementCount: number }) {
  const cfg = TYPE_CONFIG[type] || TYPE_CONFIG.report;
  const size = PAGE_SIZES[pageSize as keyof typeof PAGE_SIZES];
  const ps = size || PAGE_SIZES.A4;
  const ratio = ps.height / ps.width;
  const thumbW = 80;
  const thumbH = Math.round(thumbW * ratio);
  const isLandscape = ratio < 1;

  return (
    <Box sx={{
      position: 'relative', flexShrink: 0,
      width: isLandscape ? thumbH : thumbW,
      height: isLandscape ? thumbW : thumbH,
      borderRadius: 0.75,
      bgcolor: cfg.bg,
      border: '1.5px solid', borderColor: cfg.color + '40',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      overflow: 'hidden',
    }}>
      {/* Element count dots */}
      <Box sx={{
        display: 'flex', gap: 0.15, flexWrap: 'wrap',
        justifyContent: 'center', px: 0.5,
        maxWidth: '80%',
      }}>
        {Array.from({ length: Math.min(elementCount, 12) }).map((_, i) => (
          <Box key={i} sx={{
            width: 3, height: 3, borderRadius: '50%',
            bgcolor: i % 3 === 0 ? cfg.color : i % 3 === 1 ? cfg.color + '80' : cfg.color + '40',
            opacity: 0.8,
          }} />
        ))}
      </Box>
      {elementCount > 12 && (
        <Typography sx={{ fontSize: '0.4rem', color: cfg.color, fontWeight: 700, mt: 0.25 }}>
          +{elementCount - 12}
        </Typography>
      )}
      {/* Corner label */}
      <Typography sx={{
        position: 'absolute', bottom: 1, right: 2,
        fontSize: '0.35rem', color: cfg.color + '80', fontWeight: 600,
        textTransform: 'uppercase', letterSpacing: '0.02em',
      }}>
        {pageSize || 'A4'}
      </Typography>
    </Box>
  );
}

// ─── Template Card ──────────────────────────────────────────────

function TemplateCard({ template, onEdit, onDelete }: {
  template: any; onEdit: (t: any) => void; onDelete: (id: string, name: string) => void;
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const cfg = TYPE_CONFIG[template.type] || TYPE_CONFIG.report;
  const elementCount = (() => {
    try {
      const c = typeof template.content === 'string' ? JSON.parse(template.content) : (template.content || {});
      return c.elements?.length || 0;
    } catch { return 0; }
  })();

  return (
    <Card variant="outlined" sx={{
      borderRadius: 2,
      bgcolor: isDark ? 'rgba(30,41,59,0.6)' : '#FFFFFF',
      border: '1px solid', borderColor: isDark ? 'rgba(255,255,255,0.06)' : theme.palette.divider,
      transition: 'all 0.15s ease',
      cursor: 'pointer',
      '&:hover': {
        borderColor: cfg.color + '60',
        boxShadow: `0 4px 16px ${cfg.color}15`,
        transform: 'translateY(-1px)',
      },
    }} onClick={() => onEdit(template)}>
      <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
        {/* Top row: mini preview + info */}
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <MiniPreview type={template.type} pageSize={template.pageSize || 'A4'} elementCount={elementCount} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            {/* Name + actions row */}
            <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <Box sx={{ minWidth: 0, mr: 1 }}>
                <Typography sx={{
                  fontWeight: 700, fontSize: '0.8125rem',
                  color: theme.palette.text.primary,
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}>
                  {template.name}
                </Typography>
                <Typography variant="caption" sx={{
                  fontSize: '0.5625rem', color: cfg.color, fontWeight: 600,
                  textTransform: 'uppercase', letterSpacing: '0.04em',
                }}>
                  {cfg.label}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', gap: 0.25, flexShrink: 0 }} onClick={e => e.stopPropagation()}>
                <Tooltip title="Edit">
                  <IconButton size="small" onClick={() => onEdit(template)}
                    sx={{ width: 24, height: 24, color: theme.palette.text.secondary, '&:hover': { color: cfg.color } }}>
                    <EditIcon sx={{ fontSize: 13 }} />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Delete">
                  <IconButton size="small" onClick={() => onDelete(template.id, template.name)}
                    sx={{ width: 24, height: 24, color: theme.palette.text.secondary, '&:hover': { color: '#DC2626' } }}>
                    <DeleteIcon sx={{ fontSize: 13 }} />
                  </IconButton>
                </Tooltip>
              </Box>
            </Box>

            {/* Tags row */}
            <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mt: 0.75 }}>
              {/* Category badge */}
              <Chip label={template.category} size="small"
                sx={{
                  height: 16, fontSize: '0.5rem', fontWeight: 600,
                  bgcolor: cfg.bg, color: cfg.color,
                }} />
              {/* Page size badge */}
              <Chip label={template.pageSize || 'A4'} size="small"
                sx={{ height: 16, fontSize: '0.5rem', fontWeight: 600, bgcolor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9', color: theme.palette.text.secondary }} />
              {/* Elements count */}
              <Chip label={`${elementCount} el`} size="small"
                variant="outlined"
                sx={{ height: 16, fontSize: '0.5rem', fontWeight: 600, borderColor: theme.palette.divider }} />
              {/* Default badge */}
              {template.isDefault && (
                <Chip label="Default" size="small" color="success"
                  sx={{ height: 16, fontSize: '0.5rem', fontWeight: 700 }} />
              )}
            </Box>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

// ─── Main Component ────────────────────────────────────────────

export default function TemplateSettings() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [templates, setTemplates] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({
    type: 'report' as string,
    category: 'default',
    name: '',
    pageSize: 'A4',
    isDefault: false,
  });
  const [templateContent, setTemplateContent] = useState<TemplateContent>(() => createDefaultTemplate('report'));
  const [saving, setSaving] = useState(false);
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loadingDepts, setLoadingDepts] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { const { data } = await templateApi.list(); setTemplates(data); }
    catch { setSnack({ msg: 'Failed to load', severity: 'error' }); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Auto-dismiss snackbar
  useEffect(() => {
    if (!snack) return;
    const t = setTimeout(() => setSnack(null), 3000);
    return () => clearTimeout(t);
  }, [snack]);

  /** Fetch departments when the dialog opens for report type */
  useEffect(() => {
    if (dialogOpen && form.type === 'report' && departments.length === 0) {
      fetchDepartments();
    }
  }, [dialogOpen, form.type]);

  const fetchDepartments = async () => {
    setLoadingDepts(true);
    try {
      const { data } = await deptApi.list();
      setDepartments(data);
    } catch {
      // Silently fail
    } finally {
      setLoadingDepts(false);
    }
  };

  /** Build category options based on selected type */
  const getCategoryOptions = (): Array<{ value: string; label: string }> => {
    if (form.type === 'report') {
      const opts: Array<{ value: string; label: string }> = [
        { value: 'default', label: 'Default' },
      ];
      for (const dept of departments) {
        const slug = slugify(dept.name);
        opts.push({ value: slug, label: dept.name });
      }
      return opts;
    }
    if (form.type === 'bill') return BILL_CATEGORIES;
    if (form.type === 'sticker') return STICKER_CATEGORIES;
    return [];
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ type: 'report', category: 'default', name: '', pageSize: 'A4', isDefault: false });
    setTemplateContent(createDefaultTemplate('report'));
    setDialogOpen(true);
  };

  const openEdit = (t: any) => {
    setEditing(t);
    setForm({
      type: t.type, category: t.category, name: t.name,
      pageSize: t.pageSize || 'A4', isDefault: t.isDefault || false,
    });
    let parsed: TemplateContent;
    try {
      parsed = typeof t.content === 'string' ? JSON.parse(t.content) : (t.content || {});
    } catch {
      parsed = createDefaultTemplate(t.type);
    }
    if (!parsed.elements) {
      parsed = { ...parsed, elements: parsed.elements || [], pageSize: parsed.pageSize || createDefaultTemplate(t.type).pageSize };
    }
    setTemplateContent(parsed);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        content: templateContent,
      };
      await templateApi.upsert(payload);
      setSnack({ msg: editing ? 'Template updated' : 'Template created', severity: 'success' });
      setDialogOpen(false); load();
    } catch { setSnack({ msg: 'Save failed', severity: 'error' }); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Delete template "${name}"?`)) return;
    try { await templateApi.remove(id); setSnack({ msg: 'Template deleted', severity: 'success' }); load(); }
    catch { setSnack({ msg: 'Delete failed', severity: 'error' }); }
  };

  /** Sync category when type changes */
  const handleTypeChange = (newType: string) => {
    if (!editing) {
      setTemplateContent(createDefaultTemplate(newType));
    }
    const categoryOptions = newType === 'report'
      ? [{ value: 'default', label: 'Default' }]
      : newType === 'bill'
        ? BILL_CATEGORIES
        : STICKER_CATEGORIES;
    setForm(f => ({ ...f, type: newType, category: categoryOptions[0]?.value || 'default' }));
  };

  const categoryOptions = getCategoryOptions();

  // ── Filtering ──────────────────────────────────────────────

  // Unique categories for the department filter
  const allCategories = [...new Set(templates.map(t => t.category).filter(Boolean))].sort();

  const filteredTemplates = templates.filter(t =>
    (!search ||
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.type.toLowerCase().includes(search.toLowerCase()) ||
      t.category.toLowerCase().includes(search.toLowerCase())) &&
    (!typeFilter || t.type === typeFilter) &&
    (!deptFilter || t.category === deptFilter)
  );

  const dismissSnack = () => setSnack(null);

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>;

  // Counts for each type
  const counts = {
    all: templates.length,
    report: templates.filter(t => t.type === 'report').length,
    bill: templates.filter(t => t.type === 'bill').length,
    sticker: templates.filter(t => t.type === 'sticker').length,
  };

  return (
    <Box>
      {/* ═══════════════ HEADER ════════════════════════════════ */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 600, fontSize: '1rem' }}>Templates</Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary, fontSize: '0.75rem' }}>
            {templates.length} template{templates.length !== 1 ? 's' : ''}
          </Typography>
        </Box>
        <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={openCreate}
          sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}>
          Add Template
        </Button>
      </Box>

      {/* ═══════════════ FILTERS ════════════════════════════════ */}
      <Box sx={{
        display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap',
        mb: 1.5,
      }}>
        <TextField
          size="small"
          placeholder="Search templates..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          slotProps={{
            input: {
              startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 16, color: theme.palette.text.disabled }} /></InputAdornment>,
            },
          }}
          sx={{ minWidth: 240, '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.75rem' } }}
        />
        {/* Department/Category filter (matching HMIS) */}
        <FormControl size="small" sx={{ minWidth: 150 }}>
          <Select
            value={deptFilter}
            onChange={e => setDeptFilter(e.target.value)}
            displayEmpty
            sx={{ fontSize: '0.75rem', borderRadius: 1.5, bgcolor: theme.palette.background.paper }}
          >
            <MenuItem value="" sx={{ fontSize: '0.75rem' }}>All Departments</MenuItem>
            {allCategories.map(cat => (
              <MenuItem key={cat} value={cat} sx={{ fontSize: '0.75rem', textTransform: 'capitalize' }}>{cat}</MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      {/* Type filter tabs */}
      <Tabs value={typeFilter} onChange={(_, v) => setTypeFilter(v)}
        variant="scrollable" scrollButtons="auto"
        sx={{
          mb: 1.5, minHeight: 36,
          '& .MuiTab-root': { minHeight: 36, py: 0.25, fontSize: '0.75rem', fontWeight: 600, textTransform: 'none' },
          '& .MuiTabs-indicator': { height: 2.5, borderRadius: 1 },
        }}>
        {TYPE_TABS.map(tab => (
          <Tab key={tab.value} value={tab.value} label={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              {tab.icon && <Box sx={{ fontSize: '0.875rem', display: 'flex' }}>{tab.icon}</Box>}
              {tab.label}
              <Chip label={
                tab.value === '' ? counts.all :
                tab.value === 'report' ? counts.report :
                tab.value === 'bill' ? counts.bill : counts.sticker
              } size="small" sx={{
                height: 16, fontSize: '0.5rem', fontWeight: 700,
                bgcolor: typeFilter === tab.value ? 'primary.main' : 'action.hover',
                color: typeFilter === tab.value ? 'white' : 'text.secondary',
              }} />
            </Box>
          } />
        ))}
      </Tabs>

      {/* ═══════════════ TEMPLATE CARDS GRID ════════════════════ */}
      {filteredTemplates.length === 0 ? (
        <Card variant="outlined" sx={{ borderRadius: 2, bgcolor: isDark ? 'transparent' : '#FAFBFC' }}>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <PictureAsPdfIcon sx={{ fontSize: 40, color: theme.palette.text.disabled, opacity: 0.4, mb: 1 }} />
            <Typography variant="body1" sx={{ fontWeight: 600, color: theme.palette.text.secondary }}>
              {search || typeFilter ? 'No matching templates' : 'No templates yet'}
            </Typography>
            <Typography variant="body2" sx={{ color: theme.palette.text.disabled, mt: 0.5 }}>
              {search || typeFilter
                ? 'Try adjusting your search or filter'
                : 'Click "Add Template" to create your first template'}
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Box sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
          gap: 1.5,
        }}>
          {filteredTemplates.map(t => (
            <TemplateCard key={t.id} template={t} onEdit={openEdit} onDelete={handleDelete} />
          ))}
        </Box>
      )}

      {/* ═══════════════ DIALOG ════════════════════════════════ */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="lg" fullWidth
        slotProps={{ paper: { sx: { borderRadius: 2.5 } } }}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 0 }}>
          <Typography sx={{ fontWeight: 700, fontSize: '1rem' }}>{editing ? `Edit Template: ${editing.name}` : 'Add Template'}</Typography>
          <IconButton size="small" onClick={() => setDialogOpen(false)} sx={{ color: theme.palette.text.secondary }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important', minHeight: '70vh' }}>
          {/* Meta fields row */}
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField
              label="Name"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              required
              size="small"
              sx={{ minWidth: 200 }}
            />
            <FormControl size="small" sx={{ minWidth: 130 }}>
              <InputLabel>Type</InputLabel>
              <Select
                value={form.type}
                onChange={e => handleTypeChange(e.target.value)}
                label="Type"
              >
                <MenuItem value="report">Report</MenuItem>
                <MenuItem value="bill">Bill</MenuItem>
                <MenuItem value="sticker">Sticker</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <InputLabel>Category</InputLabel>
              <Select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} label="Category">
                {loadingDepts && form.type === 'report' ? (
                  <MenuItem disabled value=""><em>Loading departments…</em></MenuItem>
                ) : (
                  categoryOptions.map(opt => (
                    <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                  ))
                )}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 100 }}>
              <InputLabel>Page Size</InputLabel>
              <Select value={form.pageSize} onChange={e => setForm(f => ({ ...f, pageSize: e.target.value }))} label="Page Size">
                {PAGE_SIZE_OPTIONS.map(key => (
                  <MenuItem key={key} value={key}>{PAGE_SIZES[key as keyof typeof PAGE_SIZES].label}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControlLabel
              control={<Switch checked={form.isDefault} onChange={e => setForm(f => ({ ...f, isDefault: e.target.checked }))} />}
              label="Default"
            />
          </Box>

          {/* Visual Template Builder */}
          <Box sx={{ flex: 1, minHeight: 400 }}>
            <TemplateBuilder
              value={templateContent}
              onChange={setTemplateContent}
              templateType={form.type as 'bill' | 'sticker' | 'report'}
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={!form.name.trim() || saving}
            sx={{ bgcolor: '#0D9488', '&:hover': { bgcolor: '#0F766E' } }}>
            {saving ? 'Saving...' : editing ? 'Update Template' : 'Create Template'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar open={!!snack} autoHideDuration={3000} onClose={dismissSnack} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        {snack ? <Alert severity={snack.severity} onClose={dismissSnack} sx={{ borderRadius: 1.5 }}>{snack.msg}</Alert> : undefined}
      </Snackbar>
    </Box>
  );
}
