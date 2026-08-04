import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import TextField from '@mui/material/TextField';
import Switch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';
import { useTheme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';
import ImageIcon from '@mui/icons-material/Image';
import UploadIcon from '@mui/icons-material/Upload';
import DeleteIcon from '@mui/icons-material/Delete';
import DeleteForeverIcon from '@mui/icons-material/DeleteForever';
import SaveIcon from '@mui/icons-material/Save';
import BusinessIcon from '@mui/icons-material/Business';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import CircularProgress from '@mui/material/CircularProgress';
import { siteApi } from '../../lib/api-settings';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

type BrandingType = 'logo' | 'letterhead' | 'footer' | 'watermark';
interface BrandingImage {
  id: string;
  type: BrandingType;
  filename: string;
  title?: string | null;
  sortOrder?: number;
  createdAt?: string;
}

export const RECOMMENDED_DIMS: Record<BrandingType, { width: number; height: number }> = {
  logo: { width: 300, height: 300 },
  letterhead: { width: 750, height: 100 },
  watermark: { width: 800, height: 800 },
  footer: { width: 750, height: 100 },
};

/** Build the 'Recommended: 750×100px …' caption from RECOMMENDED_DIMS (single source of truth). */
const sizeLabel = (type: BrandingType, note = '') =>
  `Recommended: ${RECOMMENDED_DIMS[type].width}×${RECOMMENDED_DIMS[type].height}px${note ? ` — ${note}` : ''}`;

const BRANDING_CARDS: { type: BrandingType; label: string; hint?: string; size?: string }[] = [
  { type: 'logo', label: 'Lab Logo', size: sizeLabel('logo', 'PNG with transparency') },
  { type: 'letterhead', label: 'Letterhead (Header Image)', size: sizeLabel('letterhead', 'spans the full page width') },
  { type: 'watermark', label: 'Watermark Image', hint: 'A watermark appears as a faint background image on reports & invoices. Upload a semi-transparent PNG for best results.', size: sizeLabel('watermark', 'semi-transparent PNG') },
  { type: 'footer', label: 'Footer Image', size: sizeLabel('footer', 'spans the full page width') },
];

/** Read the natural pixel dimensions of an image file. */
function getImageSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read image'));
    };
    img.src = url;
  });
}

/**
 * Live size check: warn when the image's aspect ratio is far from the
 * recommended shape, or when it is significantly smaller than recommended.
 * Larger images with the correct shape are fine (they get scaled down).
 */
export function isRecommendedSize(actual: { width: number; height: number }, rec: { width: number; height: number }): boolean {
  const recRatio = rec.width / rec.height;
  const actRatio = actual.width / actual.height;
  const ratioDeviation = Math.abs(actRatio - recRatio) / recRatio;
  const tooSmall = actual.width < rec.width * 0.7 || actual.height < rec.height * 0.7;
  return ratioDeviation <= 0.2 && !tooSmall;
}

export default function BrandingSettings() {
  const theme = useTheme();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [brandingImages, setBrandingImages] = useState<BrandingImage[]>([]);
  const [loginImages, setLoginImages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState<string | null>(null); // type currently uploading
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'branding' | 'login'; id: string; label: string } | null>(null);
  const [pendingCheck, setPendingCheck] = useState<{
    type: BrandingType;
    file: File;
    name: string;
    width: number;
    height: number;
    ok: boolean;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, b, i] = await Promise.all([
        siteApi.get(),
        siteApi.getBrandingImages(),
        siteApi.getLoginImages(),
      ]);
      setSettings(s.data);
      setBrandingImages(b.data || []);
      setLoginImages(i.data);
    } catch { setSnack({ msg: 'Failed to load settings', severity: 'error' }); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const currentBranding = (type: BrandingType) =>
    brandingImages.filter(img => img.type === type).sort((a, b) => b.createdAt?.localeCompare?.(a.createdAt) || 0)[0];

  const doUpload = async (type: BrandingType, file: File) => {
    setUploading(type);
    try {
      await siteApi.uploadBrandingImage(file, type);
      setSnack({ msg: `${type} uploaded`, severity: 'success' });
      load();
    } catch {
      setSnack({ msg: 'Upload failed', severity: 'error' });
    } finally {
      setUploading(false);
      setPendingCheck(null);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>, type: BrandingType) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file
    if (!file) return;
    try {
      const { width, height } = await getImageSize(file);
      setPendingCheck({
        type,
        file,
        name: file.name,
        width,
        height,
        ok: isRecommendedSize({ width, height }, RECOMMENDED_DIMS[type]),
      });
    } catch {
      setPendingCheck(null);
      setSnack({ msg: 'Could not read image file', severity: 'error' });
    }
  };

  const deleteBranding = (id: string, type: BrandingType) => {
    const displayLabel = BRANDING_CARDS.find(c => c.type === type)?.label || type;
    setDeleteTarget({ type: 'branding', id, label: displayLabel });
  };

  const handleLoginImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    setUploading('login');
    try { await siteApi.uploadLoginImages(Array.from(files)); setSnack({ msg: 'Images uploaded', severity: 'success' }); load(); }
    catch { setSnack({ msg: 'Upload failed', severity: 'error' }); }
    finally { setUploading(false); }
  };

  const deleteLoginImage = (id: string, label: string) => {
    setDeleteTarget({ type: 'login', id, label });
  };


  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { type, id, label } = deleteTarget;
    setDeleteTarget(null);
    try {
      if (type === 'branding') {
        await siteApi.deleteBrandingImage(id);
        setSnack({ msg: `${label} image deleted`, severity: 'success' });
      } else {
        await siteApi.deleteLoginImage(id);
        setSnack({ msg: 'Image deleted', severity: 'success' });
      }
      load();
    } catch {
      setSnack({ msg: 'Delete failed', severity: 'error' });
    }
  };

  const [orgInfo, setOrgInfo] = useState({
    orgName: '',
    orgAddress: '',
    orgEmail: '',
    orgPhone: '',
  });
  const [orgSaving, setOrgSaving] = useState(false);
  const [helpDocUrl, setHelpDocUrl] = useState('');
  const [helpDocLabel, setHelpDocLabel] = useState('Help & Docs');
  const [helpSaving, setHelpSaving] = useState(false);

  // Initialize orgInfo and help docs fields from loaded settings
  useEffect(() => {
    if (settings.help_docs_url) setHelpDocUrl(settings.help_docs_url);
    if (settings.help_label) setHelpDocLabel(settings.help_label);
  }, [settings.help_docs_url, settings.help_label]);

  useEffect(() => {
    if (settings.orgName || settings.orgAddress || settings.orgEmail || settings.orgPhone) {
      setOrgInfo({
        orgName: settings.orgName || settings.invoice_org_name || '',
        orgAddress: settings.orgAddress || settings.invoice_org_address || '',
        orgEmail: settings.orgEmail || settings.invoice_org_email || '',
        orgPhone: settings.orgPhone || settings.invoice_org_phone || '',
      });
    }
  }, [settings]);

  const handleOrgSave = async () => {
    setOrgSaving(true);
    try {
      await Promise.all([
        siteApi.update('orgName', orgInfo.orgName),
        siteApi.update('orgAddress', orgInfo.orgAddress),
        siteApi.update('orgEmail', orgInfo.orgEmail),
        siteApi.update('orgPhone', orgInfo.orgPhone),
      ]);
      setSnack({ msg: 'Organization info saved', severity: 'success' });
      load();
    } catch {
      setSnack({ msg: 'Failed to save', severity: 'error' });
    } finally {
      setOrgSaving(false);
    }
  };

  const handleHelpSave = async () => {
    setHelpSaving(true);
    try {
      await Promise.all([
        siteApi.update('help_docs_url', helpDocUrl),
        siteApi.update('help_label', helpDocLabel),
      ]);
      setSnack({ msg: 'Help & Docs settings saved', severity: 'success' });
      load();
    } catch {
      setSnack({ msg: 'Failed to save help settings', severity: 'error' });
    } finally {
      setHelpSaving(false);
    }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>Branding & Identity</Typography>

      {/* ── Organization / Client Info ──────────────────────────── */}
      <Card sx={{ mb: 2.5 }}>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <BusinessIcon sx={{ color: theme.palette.primary.main, fontSize: 20 }} />
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Organization / Client Information</Typography>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            <TextField label="Organization Name" value={orgInfo.orgName}
              onChange={(e) => setOrgInfo(prev => ({ ...prev, orgName: e.target.value }))}
              placeholder="e.g. City Diagnostic Lab" size="small"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5 } }} />
            <TextField label="Phone Number" value={orgInfo.orgPhone}
              onChange={(e) => setOrgInfo(prev => ({ ...prev, orgPhone: e.target.value }))}
              placeholder="e.g. 01-4XXXXXX" size="small"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5 } }} />
            <TextField label="Email" value={orgInfo.orgEmail}
              onChange={(e) => setOrgInfo(prev => ({ ...prev, orgEmail: e.target.value }))}
              placeholder="e.g. info@citylab.com" size="small"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5 } }} />
            <TextField label="Address / Location" value={orgInfo.orgAddress}
              onChange={(e) => setOrgInfo(prev => ({ ...prev, orgAddress: e.target.value }))}
              placeholder="e.g. Kathmandu, Nepal" size="small"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5 } }} />
          </Box>
          <Box sx={{ mt: 1.5, display: 'flex', justifyContent: 'flex-end' }}>
            <Button variant="contained" size="small" startIcon={orgSaving ? <CircularProgress size={14} sx={{ color: 'white' }} /> : <SaveIcon />}
              onClick={handleOrgSave} disabled={orgSaving}
              sx={{ textTransform: 'none', fontWeight: 600, borderRadius: 1.5, bgcolor: '#0D9488', '&:hover': { bgcolor: '#0F766E' } }}>
              {orgSaving ? 'Saving...' : 'Save'}
            </Button>
          </Box>
        </CardContent>
      </Card>

      {/* ── Branding Assets (logo / letterhead / watermark / footer) ── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
        {BRANDING_CARDS.map(({ type, label, hint, size }) => {
          const img = currentBranding(type);
          return (
            <Card key={type}>
              <CardContent>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>{label}</Typography>
                {hint && (
                  <Typography variant="caption" sx={{ color: theme.palette.text.secondary, display: 'block', mb: 0.5, fontSize: '0.75rem' }}>
                    {hint}
                  </Typography>
                )}
                {size && (
                  <Typography variant="caption" sx={{ color: theme.palette.text.disabled, display: 'block', mb: 1.5, fontSize: '0.6875rem' }}>
                    {size}
                  </Typography>
                )}
                {img ? (
                  <Box sx={{ mb: 2 }}>
                    <img
                      src={`${API_BASE}/uploads/branding/${img.filename}`}
                      alt={label}
                      style={{ maxHeight: 120, maxWidth: '100%', objectFit: 'contain', opacity: type === 'watermark' ? 0.4 : 1 }}
                    />
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 1 }}>
                      <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>{img.title || label}</Typography>
                      <IconButton size="small" color="error" onClick={() => deleteBranding(img.id, type)} title={`Delete ${label}`}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  </Box>
                ) : (
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 3, color: theme.palette.text.disabled }}>
                    <ImageIcon sx={{ fontSize: 48, mb: 1 }} />
                    <Typography variant="body2">No {label.toLowerCase()} uploaded</Typography>
                  </Box>
                )}
                <Button variant="outlined" component="label" startIcon={<UploadIcon />} disabled={!!uploading}>
                  {uploading === type ? 'Uploading...' : `Upload ${label}`}
                  <input type="file" hidden accept="image/*" onChange={(e) => handleFileSelect(e, type)} />
                </Button>
                {pendingCheck?.type === type && (
                  <Alert severity={pendingCheck.ok ? 'success' : 'warning'} sx={{ mt: 1.5 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>
                        <strong>{pendingCheck.name}</strong> — {pendingCheck.width}×{pendingCheck.height}px
                      </Typography>
                      {pendingCheck.ok ? (
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          Matches the recommended {RECOMMENDED_DIMS[type].width}×{RECOMMENDED_DIMS[type].height}px size.
                        </Typography>
                      ) : (
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          Recommended: {RECOMMENDED_DIMS[type].width}×{RECOMMENDED_DIMS[type].height}px. This size may look stretched or blurry in reports & invoices.
                        </Typography>
                      )}
                      <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
                        <Button
                          size="small"
                          variant="contained"
                          color={pendingCheck.ok ? 'primary' : 'warning'}
                          onClick={() => doUpload(type, pendingCheck.file)}
                          disabled={!!uploading}
                          sx={{ textTransform: 'none', fontWeight: 600, borderRadius: 1.5 }}
                        >
                          {uploading === type ? 'Uploading...' : 'Upload'}
                        </Button>
                        <Button size="small" onClick={() => setPendingCheck(null)} sx={{ textTransform: 'none', color: 'text.secondary' }}>
                          Cancel
                        </Button>
                      </Box>
                    </Box>
                  </Alert>
                )}
              </CardContent>
            </Card>
          );
        })}
      </Box>

      {/* Login Images */}
      <Card sx={{ mt: 3 }}>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="subtitle2">Login Page Images</Typography>
            <Button variant="outlined" component="label" size="small" startIcon={<UploadIcon />} disabled={!!uploading}>
              {uploading === 'login' ? 'Uploading...' : 'Upload Images'}
              <input type="file" hidden multiple accept="image/*" onChange={handleLoginImagesUpload} />
            </Button>
          </Box>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            {loginImages.map(img => (
              <Box key={img.id} sx={{ position: 'relative', width: 200, borderRadius: 2, overflow: 'hidden', border: '1px solid', borderColor: theme.palette.divider }}>
                <img src={`${API_BASE}/uploads/login-images/${img.filename}`} alt={img.title || 'Login image'} style={{ width: '100%', height: 120, objectFit: 'cover' }} />
                <Box sx={{ p: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="caption" sx={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: theme.palette.text.secondary }}>{img.title || 'Untitled'}</Typography>
                  <IconButton size="small" color="error" onClick={() => deleteLoginImage(img.id, img.title || 'login')} title="Delete image"><DeleteIcon fontSize="small" /></IconButton>
                </Box>
              </Box>
            ))}
            {loginImages.length === 0 && (
              <Typography variant="body2" sx={{ color: theme.palette.text.disabled, py: 2 }}>No login page images uploaded</Typography>
            )}
          </Box>
        </CardContent>
      </Card>

      {/* ── Help & Docs Section ───────────────────────────────── */}
      <Card sx={{ mt: 3 }}>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <HelpOutlineIcon sx={{ color: theme.palette.primary.main, fontSize: 20 }} />
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Help & Documentation</Typography>
          </Box>
          <Typography variant="caption" sx={{ color: theme.palette.text.secondary, display: 'block', mb: 2, fontSize: '0.75rem' }}>
            Configure the Help & Docs link shown in the sidebar. Host the static docs site separately and set the URL below.
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <FormControlLabel
              control={
                <Switch
                  checked={settings.show_help_section === 'true'}
                  onChange={async (e) => {
                    const val = e.target.checked ? 'true' : 'false';
                    try {
                      await siteApi.update('show_help_section', val);
                      setSettings(prev => ({ ...prev, show_help_section: val }));
                      setSnack({ msg: e.target.checked ? 'Help section shown' : 'Help section hidden', severity: 'success' });
                    } catch { setSnack({ msg: 'Failed to save', severity: 'error' }); }
                  }}
                />
              }
              label="Show Help & Docs link in sidebar"
              sx={{ '& .MuiFormControlLabel-label': { fontSize: '0.875rem', fontWeight: 500 } }}
            />
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
              <TextField
                size="small"
                label="Docs URL"
                placeholder="https://your-domain.com/docs/index.html"
                value={helpDocUrl}
                onChange={(e) => setHelpDocUrl(e.target.value)}
                sx={{ flex: 1, '& .MuiOutlinedInput-root': { borderRadius: 1.5 } }}
              />
              <TextField
                size="small"
                label="Link Label"
                placeholder="Help & Docs"
                value={helpDocLabel}
                onChange={(e) => setHelpDocLabel(e.target.value)}
                sx={{ width: 200, '& .MuiOutlinedInput-root': { borderRadius: 1.5 } }}
              />
              <Button
                variant="contained"
                size="small"
                startIcon={helpSaving ? <CircularProgress size={14} sx={{ color: 'white' }} /> : <SaveIcon />}
                onClick={handleHelpSave}
                disabled={helpSaving}
                sx={{
                  textTransform: 'none', fontWeight: 600, borderRadius: 1.5,
                  bgcolor: '#7C3AED', '&:hover': { bgcolor: '#6D28D9' },
                }}
              >
                {helpSaving ? 'Saving...' : 'Save'}
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* ── Delete Confirmation Dialog ─────────────────────────── */}
      <Dialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, boxShadow: theme.shadows[10] } }}
      >
        <DialogTitle sx={{ position: 'relative', textAlign: 'center', pt: 3, pb: 1 }}>
          <IconButton size="small" onClick={() => setDeleteTarget(null)}
            sx={{ position: 'absolute', top: 8, right: 8, color: theme.palette.text.secondary }}>
            <CloseIcon fontSize="small" />
          </IconButton>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1 }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 48,
                height: 48,
                borderRadius: '50%',
                bgcolor: theme.palette.error.main + '14',
              }}
            >
              <DeleteForeverIcon sx={{ color: theme.palette.error.main, fontSize: 24 }} />
            </Box>
          </Box>
          <Typography variant="h6" fontWeight={600}>
            {deleteTarget?.type === 'login' ? 'Delete Image?' : `Delete ${deleteTarget?.label}?`}
          </Typography>
        </DialogTitle>
        <DialogContent sx={{ textAlign: 'center', pb: 2 }}>
          <Typography variant="body2" color="text.secondary">
            This will permanently remove the{' '}
            <strong>{deleteTarget?.type === 'login' ? 'login page image' : deleteTarget?.label.toLowerCase()}</strong>{' '}
            and its file. This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ justifyContent: 'center', pb: 3, px: 3, gap: 1.5 }}>
          <Button
            variant="outlined"
            size="large"
            onClick={() => setDeleteTarget(null)}
            sx={{ flex: 1, py: 1.2, borderRadius: 2, fontWeight: 600, color: theme.palette.text.secondary, borderColor: theme.palette.divider }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            size="large"
            color="error"
            onClick={confirmDelete}
            sx={{ flex: 1, py: 1.2, borderRadius: 2, fontWeight: 600 }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        {snack ? <Alert severity={snack.severity} onClose={() => setSnack(null)}>{snack.msg}</Alert> : undefined}
      </Snackbar>
    </Box>
  );
}
