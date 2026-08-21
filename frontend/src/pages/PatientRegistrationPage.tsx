import { useState, useEffect, useCallback, useRef } from 'react';
import { CameraCaptureDialog } from '../components/CameraCaptureDialog';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import MenuItem from '@mui/material/MenuItem';
import Avatar from '@mui/material/Avatar';
import InputAdornment from '@mui/material/InputAdornment';
import { useTheme } from '@mui/material/styles';
import { createPatient } from '../lib/api';
import { clientApi } from '../lib/api-settings';
import NepaliDatePicker from '../components/NepaliDatePicker';

// ─── Icons (inline SVG wrappers for icons not in MUI) ────────

function UserIcon({ sx }: { sx?: any }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', ...sx }}>
      <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
      </svg>
    </Box>
  );
}

// ─── Helper ──────────────────────────────────────────────────

function calcDobFromAge(age: string, ageUnit: string): string {
  if (!age || parseInt(age) <= 0) return '';
  const today = new Date();
  const numAge = parseInt(age);
  let dob: Date;
  if (ageUnit === 'YEAR') {
    dob = new Date(today.getFullYear() - numAge, today.getMonth(), today.getDate());
  } else if (ageUnit === 'MON') {
    dob = new Date(today.getFullYear(), today.getMonth() - numAge, today.getDate());
  } else {
    dob = new Date(today.getTime() - numAge * 86400000);
  }
  return dob.toISOString().split('T')[0];
}

// ─── Main Component ────────────────────────────────────────────

export function PatientRegistrationPage() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  // ── Patient Form ─────────────────────────────────────────────
  const [form, setForm] = useState({
    title: 'Mr.',
    firstName: '',
    middleName: '',
    lastName: '',
    gender: 'Male',
    age: '',
    ageUnit: 'YEAR',
    dobAD: '',
    dobBS: '',
    address: '',
    mobile: '',
    email: '',
    maritalStatus: '',
    permanentAddress: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // ── Referring Client ────────────────────────────────────────
  const [clients, setClients] = useState<any[]>([]);
  const [clientId, setClientId] = useState('');

  useEffect(() => {
    clientApi.list().then((res) => setClients(res.data || [])).catch(() => {});
  }, []);

  // ── Photo ────────────────────────────────────────────────────
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [photoBase64, setPhotoBase64] = useState<string>('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photoPreviewRef = useRef<string>(''); // tracks blob URL for cleanup

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Revoke previous blob URL to prevent memory leak
    if (photoPreviewRef.current) URL.revokeObjectURL(photoPreviewRef.current);
    const url = URL.createObjectURL(file);
    photoPreviewRef.current = url;
    setPhotoPreview(url);
    // Convert to base64 for API
    const reader = new FileReader();
    reader.onloadend = () => {
      setPhotoBase64(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleCameraCapture = (base64Data: string) => {
    if (photoPreviewRef.current) URL.revokeObjectURL(photoPreviewRef.current);
    photoPreviewRef.current = '';
    setPhotoPreview(base64Data);
    setPhotoBase64(base64Data);
  };

  // ── Auto-calc DOB from age ──────────────────────────────────

  useEffect(() => {
    if (form.age && parseInt(form.age) > 0) {
      const dob = calcDobFromAge(form.age, form.ageUnit);
      if (dob) {
        setForm((prev) => ({ ...prev, dobAD: dob }));
      }
    } else {
      setForm((prev) => ({ ...prev, dobAD: '' }));
    }
  }, [form.age, form.ageUnit]);

  // ── Reset ────────────────────────────────────────────────────

  const resetForm = useCallback(() => {
    setForm({
      title: 'Mr.', firstName: '', middleName: '', lastName: '',
      gender: 'Male', age: '', ageUnit: 'YEAR', dobAD: '', dobBS: '',
      address: '', mobile: '', email: '', maritalStatus: '',
      permanentAddress: '',
    });
    setClientId('');
    if (photoPreviewRef.current) URL.revokeObjectURL(photoPreviewRef.current);
    photoPreviewRef.current = '';
    setPhotoPreview('');
    setPhotoBase64('');
    setErrors({});
  }, []);

  useEffect(() => {
    resetForm();
  }, [resetForm]);

  // ── Validation ───────────────────────────────────────────────

  const validate = useCallback(() => {
    const errs: Record<string, string> = {};
    if (!form.firstName.trim()) errs.firstName = 'Required';
    if (!form.lastName.trim()) errs.lastName = 'Required';
    if (!form.age || parseInt(form.age) < 0) errs.age = 'Valid age required';
    if (!form.address.trim()) errs.address = 'Required';
    if (form.mobile.length > 0 && form.mobile.length < 10) errs.mobile = 'Mobile number must be at least 10 digits';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }, [form]);

  // ── Submit ──────────────────────────────────────────────────

  const handleSubmit = async () => {
    if (!validate()) return;
    setSubmitting(true);
    try {
      await      createPatient({
        title: form.title,
        firstName: form.firstName,
        middleName: form.middleName || undefined,
        lastName: form.lastName,
        age: parseInt(form.age),
        ageUnit: form.ageUnit,
        sex: form.gender,
        mobile: form.mobile,
        dob: form.dobAD || undefined,
        dobBS: form.dobBS || undefined,
        email: form.email || undefined,
        address: form.address || undefined,
        clientId: clientId || undefined,
        photo: photoBase64 || undefined,
      });
      setSuccessMsg(`Patient ${form.firstName} ${form.lastName} registered successfully!`);
      resetForm();
    } catch (err: any) {
      const msg = err.response?.data?.message;
      if (err.response?.status === 403 && msg === 'Missing CSRF token') {
        setErrorMsg('Session expired. Please log out and log in again.');
      } else {
        setErrorMsg(msg || 'Failed to register patient');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // ── Styles ──────────────────────────────────────────────────

  const requiredStar = (
    <Box component="span" sx={{ color: '#EF4444', ml: 0.25 }}>*</Box>
  );

  const fieldSx = {
    '& .MuiOutlinedInput-root': {
      borderRadius: 1,
      fontSize: '0.8125rem',
      bgcolor: isDark ? '#1E293B' : '#FFFFFF',
    },
    '& .MuiInputLabel-root': {
      fontSize: '0.8125rem',
    },
    '& .MuiFormHelperText-root': {
      fontSize: '0.6875rem',
      ml: 0,
    },
  };

  const preventNumberScroll = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
    }
  };

  // ── Render ──────────────────────────────────────────────────

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, height: '100%' }}>
      {/* ─── Personal Details ───────────────────────────────── */}
      <Card variant="outlined" sx={{ borderRadius: 1.5 }}>
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <Box sx={{ width: 3, height: 16, borderRadius: 1, bgcolor: theme.palette.primary.main, flexShrink: 0 }} />
            <Typography sx={{ fontSize: '0.8125rem', fontWeight: 700, color: theme.palette.text.primary }}>
              Personal Details
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', gap: 2 }}>
            {/* Avatar — click to capture / upload photo */}
            <Box
              onClick={() => fileInputRef.current?.click()}
              sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5, flexShrink: 0, cursor: 'pointer' }}
            >
              <Box sx={{ position: 'relative' }}>
                <Avatar
                  src={photoPreview || undefined}
                  sx={{
                    width: 64, height: 64,
                    bgcolor: isDark ? '#334155' : '#F1F5F9',
                    color: isDark ? '#94A3B8' : '#64748B',
                    border: photoPreview ? '2px solid' : '2px dashed',
                    borderColor: photoPreview
                      ? theme.palette.primary.main
                      : (isDark ? '#475569' : '#CBD5E1'),
                    transition: 'all 0.2s',
                    '&:hover': { opacity: 0.8, borderColor: theme.palette.primary.main },
                  }}
                >
                  {!photoPreview && <UserIcon sx={{ fontSize: 28 }} />}
                </Avatar>
                {/* Small camera icon overlay */}
                {!photoPreview && (
                  <Box sx={{
                    position: 'absolute', bottom: -2, right: -2,
                    width: 20, height: 20, borderRadius: '50%',
                    bgcolor: theme.palette.primary.main,
                    color: 'white',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '0.625rem',
                    border: '2px solid',
                    borderColor: isDark ? '#1E293B' : '#FFFFFF',
                  }}>
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                      <circle cx="12" cy="13" r="4" />
                    </svg>
                  </Box>
                )}
              </Box>
              <Typography variant="caption" sx={{ fontSize: '0.625rem', color: theme.palette.text.disabled }}>
                {photoPreview ? 'Change' : 'Photo'}
              </Typography>
              {/* Hidden file input — gallery upload only */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.gif"
                style={{ display: 'none' }}
                onChange={handlePhotoChange}
              />
              <Typography
                variant="caption"
                sx={{ fontSize: '0.5rem', color: theme.palette.text.disabled, textAlign: 'center', lineHeight: 1.2 }}
              >
                JPG &#x2022; PNG &#x2022; WEBP &#x2022; GIF
              </Typography>
              <Button
                size="small"
                variant="outlined"
                onClick={() => setCameraOpen(true)}
                sx={{
                  textTransform: 'none',
                  fontSize: '0.625rem',
                  py: 0,
                  minWidth: 'auto',
                  mt: 0.5,
                }}
              >
                Open Camera
              </Button>
            </Box>

            {/* Fields */}
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {/* Row 1: Title + First + Middle + Last Name */}
              <Box sx={{ display: 'grid', gridTemplateColumns: '80px 1fr 1fr 1fr', gap: 1 }}>
                <TextField
                  select
                  size="small"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  sx={fieldSx}
                >
                  {['Mr.', 'Mrs.', 'Ms.', 'Dr.'].map((o) => (
                    <MenuItem key={o} value={o}>{o}</MenuItem>
                  ))}
                </TextField>
                <TextField
                  size="small"
                  label={<>First Name{requiredStar}</>}
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  error={!!errors.firstName}
                  helperText={errors.firstName}
                  sx={fieldSx}
                />
                <TextField
                  size="small"
                  label="Middle Name"
                  value={form.middleName}
                  onChange={(e) => setForm({ ...form, middleName: e.target.value })}
                  sx={fieldSx}
                />
                <TextField
                  size="small"
                  label={<>Last Name{requiredStar}</>}
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  error={!!errors.lastName}
                  helperText={errors.lastName}
                  sx={fieldSx}
                />
              </Box>

              {/* Row 2: Gender + Age + DOB */}
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 1 }}>
                <TextField
                  select
                  size="small"
                  label={<>Gender{requiredStar}</>}
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  sx={fieldSx}
                >
                  {['Male', 'Female', 'Other'].map((o) => (
                    <MenuItem key={o} value={o}>{o}</MenuItem>
                  ))}
                </TextField>
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                  <TextField
                    select
                    size="small"
                    value={form.ageUnit}
                    onChange={(e) => setForm({ ...form, ageUnit: e.target.value })}
                    sx={{ minWidth: 70, ...fieldSx }}
                  >
                    {[{ v: 'YEAR', l: 'Year' }, { v: 'MON', l: 'Month' }, { v: 'DAY', l: 'Day' }].map((o) => (
                      <MenuItem key={o.v} value={o.v}>{o.l}</MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    size="small"
                    label={<>Age{requiredStar}</>}
                    type="number"
                    value={form.age}
                    onChange={(e) => setForm({ ...form, age: e.target.value })}
                    onKeyDown={preventNumberScroll}
                    error={!!errors.age}
                    helperText={errors.age}
                    sx={{ flex: 1, ...fieldSx }}
                  />
                </Box>
                <TextField
                  size="small"
                  label="DOB (AD)"
                  type="date"
                  value={form.dobAD}
                  onChange={(e) => setForm({ ...form, dobAD: e.target.value })}
                  InputLabelProps={{ shrink: true }}
                  sx={fieldSx}
                />
                <NepaliDatePicker
                  value={form.dobBS}
                  onChange={(bsDate) => setForm({ ...form, dobBS: bsDate })}
                  label="DOB (BS)"
                  size="small"
                />
              </Box>

              {/* Row 3: Address (single column) */}
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr', gap: 1 }}>
                <TextField
                  size="small"
                  label={<>Address{requiredStar}</>}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  error={!!errors.address}
                  helperText={errors.address}
                  sx={fieldSx}
                />
                <TextField
                  size="small"
                  label="Permanent Address"
                  value={form.permanentAddress}
                  onChange={(e) => setForm({ ...form, permanentAddress: e.target.value })}
                  sx={fieldSx}
                />
              </Box>

              {/* Row 4: Mobile + Email */}
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                <TextField
                  size="small"
                  label={<>Mobile No.{requiredStar}</>}
                  value={form.mobile}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setForm({ ...form, mobile: val });
                  }}
                  error={form.mobile.length > 0 && form.mobile.length < 10}
                  helperText={
                    form.mobile.length > 0 && form.mobile.length < 10
                      ? 'Mobile number must be at least 10 digits'
                      : ''
                  }
                  slotProps={{
                    htmlInput: { maxLength: 10 },
                    input: {
                      endAdornment: form.mobile.length > 0 ? (
                        <InputAdornment position="end">
                          <Typography
                            variant="caption"
                            sx={{
                              color: form.mobile.length < 10 ? '#EF4444' : '#22C55E',
                              fontWeight: 600,
                              fontSize: '0.625rem',
                            }}
                          >
                            {form.mobile.length}/10
                          </Typography>
                        </InputAdornment>
                      ) : undefined,
                    },
                  }}
                  sx={{
                    ...fieldSx,
                    '& .MuiOutlinedInput-root': {
                      ...fieldSx['& .MuiOutlinedInput-root'],
                      ...(form.mobile.length > 0 && form.mobile.length < 10 ? {
                        borderColor: '#EF4444',
                        '& fieldset': { borderColor: '#EF4444' },
                      } : {}),
                    },
                  }}
                />
                <TextField
                  size="small"
                  label="Email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  sx={fieldSx}
                />
              </Box>

              {/* Row 5: Marital Status */}
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr', gap: 1 }}>
                <TextField
                  select
                  size="small"
                  label="Marital Status"
                  value={form.maritalStatus}
                  onChange={(e) => setForm({ ...form, maritalStatus: e.target.value })}
                  sx={fieldSx}
                >
                  <MenuItem value="">Select</MenuItem>
                  <MenuItem value="Single">Single</MenuItem>
                  <MenuItem value="Married">Married</MenuItem>
                  <MenuItem value="Divorced">Divorced</MenuItem>
                  <MenuItem value="Widowed">Widowed</MenuItem>
                </TextField>
              </Box>

              {/* Row 6: Referring Client */}
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr', gap: 1 }}>
                <TextField
                  select
                  size="small"
                  label="Referring Client"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  sx={fieldSx}
                >
                  <MenuItem value="">
                    <em>None (Self / Walk-in)</em>
                  </MenuItem>
                  {clients.filter((c: any) => c.isActive !== false).map((c: any) => (
                    <MenuItem key={c.id} value={c.id}>
                      {c.name} {c.code ? `(${c.code})` : ''}
                    </MenuItem>
                  ))}
                </TextField>
              </Box>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* ─── Submit ─────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
        <Button
          variant="outlined"
          onClick={resetForm}
          disabled={submitting}
          sx={{
            textTransform: 'none', fontWeight: 600, fontSize: '0.8125rem',
            borderRadius: 1, color: theme.palette.text.secondary,
            borderColor: theme.palette.divider,
          }}
        >
          Clear
        </Button>
        <Button
          variant="contained"
          onClick={handleSubmit}
          disabled={submitting}
          sx={{
            textTransform: 'none', fontWeight: 700, fontSize: '0.8125rem',
            borderRadius: 1, px: 4, py: 1,
            bgcolor: '#0D9488', '&:hover': { bgcolor: '#0F766E' },
          }}
        >
          {submitting ? <CircularProgress size={18} sx={{ color: 'white', mr: 1 }} /> : null}
          {submitting ? 'Saving...' : 'Register Patient'}
        </Button>
      </Box>

      {/* ═══════════════════ Camera Dialog ════════════════════════ */}
      <CameraCaptureDialog
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={handleCameraCapture}
      />

      {/* ═══════════════════ NOTIFICATIONS ════════════════════════ */}
      <Snackbar
        open={!!successMsg}
        autoHideDuration={4000}
        onClose={() => setSuccessMsg('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="success" sx={{ borderRadius: 2, fontWeight: 500 }}>{successMsg}</Alert>
      </Snackbar>

      <Snackbar
        open={!!errorMsg}
        autoHideDuration={5000}
        onClose={() => setErrorMsg('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="error" sx={{ borderRadius: 2, fontWeight: 500 }}>{errorMsg}</Alert>
      </Snackbar>
    </Box>
  );
}
