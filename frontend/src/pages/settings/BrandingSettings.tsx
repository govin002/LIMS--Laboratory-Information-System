import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import TextField from '@mui/material/TextField';
import { useTheme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import ImageIcon from '@mui/icons-material/Image';
import UploadIcon from '@mui/icons-material/Upload';
import DeleteIcon from '@mui/icons-material/Delete';
import SaveIcon from '@mui/icons-material/Save';
import BusinessIcon from '@mui/icons-material/Business';
import CircularProgress from '@mui/material/CircularProgress';
import { siteApi } from '../../lib/api-settings';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export default function BrandingSettings() {
  const theme = useTheme();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loginImages, setLoginImages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, i] = await Promise.all([siteApi.get(), siteApi.getLoginImages()]);
      setSettings(s.data);
      setLoginImages(i.data);
    } catch { setSnack({ msg: 'Failed to load settings', severity: 'error' }); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try { await siteApi.uploadLogo(file); setSnack({ msg: 'Logo uploaded', severity: 'success' }); load(); }
    catch { setSnack({ msg: 'Upload failed', severity: 'error' }); }
    finally { setUploading(false); }
  };

  const handleLetterheadUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try { await siteApi.uploadLetterhead(file); setSnack({ msg: 'Letterhead uploaded', severity: 'success' }); load(); }
    catch { setSnack({ msg: 'Upload failed', severity: 'error' }); }
    finally { setUploading(false); }
  };

  const handleLoginImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    setUploading(true);
    try { await siteApi.uploadLoginImages(Array.from(files)); setSnack({ msg: 'Images uploaded', severity: 'success' }); load(); }
    catch { setSnack({ msg: 'Upload failed', severity: 'error' }); }
    finally { setUploading(false); }
  };

  const deleteLoginImage = async (id: string) => {
    if (!window.confirm('Delete this login image?')) return;
    try { await siteApi.deleteLoginImage(id); setSnack({ msg: 'Image deleted', severity: 'success' }); load(); }
    catch { setSnack({ msg: 'Delete failed', severity: 'error' }); }
  };

  const [orgInfo, setOrgInfo] = useState({
    orgName: '',
    orgAddress: '',
    orgEmail: '',
    orgPhone: '',
  });
  const [orgSaving, setOrgSaving] = useState(false);

  // Initialize orgInfo from loaded settings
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

      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
        {/* Logo */}
        <Card>
          <CardContent>
            <Typography variant="subtitle2" sx={{ mb: 2 }}>Lab Logo</Typography>
            {settings.lab_logo ? (
              <Box sx={{ mb: 2 }}>
                <img
                  src={`${API_BASE}/uploads/branding/${settings.lab_logo}`}
                  alt="Lab Logo"
                  style={{ maxHeight: 120, maxWidth: '100%', objectFit: 'contain' }}
                />
              </Box>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 3, color: theme.palette.text.disabled }}>
                <ImageIcon sx={{ fontSize: 48, mb: 1 }} />
                <Typography variant="body2">No logo uploaded</Typography>
              </Box>
            )}
            <Button variant="outlined" component="label" startIcon={<UploadIcon />} disabled={uploading}>
              {uploading ? 'Uploading...' : 'Upload Logo'}
              <input type="file" hidden accept="image/*" onChange={handleLogoUpload} />
            </Button>
          </CardContent>
        </Card>

        {/* Letterhead */}
        <Card>
          <CardContent>
            <Typography variant="subtitle2" sx={{ mb: 2 }}>Letterhead</Typography>
            {settings.lab_letterhead ? (
              <Box sx={{ mb: 2 }}>
                <img
                  src={`${API_BASE}/uploads/branding/${settings.lab_letterhead}`}
                  alt="Letterhead"
                  style={{ maxHeight: 120, maxWidth: '100%', objectFit: 'contain' }}
                />
              </Box>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 3, color: theme.palette.text.disabled }}>
                <ImageIcon sx={{ fontSize: 48, mb: 1 }} />
                <Typography variant="body2">No letterhead uploaded</Typography>
              </Box>
            )}
            <Button variant="outlined" component="label" startIcon={<UploadIcon />} disabled={uploading}>
              {uploading ? 'Uploading...' : 'Upload Letterhead'}
              <input type="file" hidden accept="image/*" onChange={handleLetterheadUpload} />
            </Button>
          </CardContent>
        </Card>
      </Box>

      {/* Login Images */}
      <Card sx={{ mt: 3 }}>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="subtitle2">Login Page Images</Typography>
            <Button variant="outlined" component="label" size="small" startIcon={<UploadIcon />} disabled={uploading}>
              {uploading ? 'Uploading...' : 'Upload Images'}
              <input type="file" hidden multiple accept="image/*" onChange={handleLoginImagesUpload} />
            </Button>
          </Box>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            {loginImages.map(img => (
              <Box key={img.id} sx={{ position: 'relative', width: 200, borderRadius: 2, overflow: 'hidden', border: '1px solid', borderColor: theme.palette.divider }}>
                <img src={`${API_BASE}/uploads/login-images/${img.filename}`} alt={img.title || 'Login image'} style={{ width: '100%', height: 120, objectFit: 'cover' }} />
                <Box sx={{ p: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="caption" sx={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: theme.palette.text.secondary }}>{img.title || 'Untitled'}</Typography>
                  <Button size="small" color="error" onClick={() => deleteLoginImage(img.id)}><DeleteIcon fontSize="small" /></Button>
                </Box>
              </Box>
            ))}
            {loginImages.length === 0 && (
              <Typography variant="body2" sx={{ color: theme.palette.text.disabled, py: 2 }}>No login page images uploaded</Typography>
            )}
          </Box>
        </CardContent>
      </Card>

      <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        {snack ? <Alert severity={snack.severity} onClose={() => setSnack(null)}>{snack.msg}</Alert> : undefined}
      </Snackbar>
    </Box>
  );
}
