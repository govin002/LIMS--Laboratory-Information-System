import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import LockResetIcon from '@mui/icons-material/LockReset';
import { userApi } from '../lib/api-settings';
import {
  SettingsDialog, DialogHeader,
  SettingsDialogContent, SettingsDialogActions,
} from '../components/settings/SettingsComponents';

interface ResetPasswordDialogProps {
  open: boolean;
  user: { id: string; name: string } | null;
  onClose: () => void;
  onDone: () => void;
}

export default function ResetPasswordDialog({ open, user, onClose, onDone }: ResetPasswordDialogProps) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [showPwd, setShowPwd] = useState(false);

  if (!user) return null;

  const handleClose = () => {
    if (!saving) {
      setNewPassword('');
      setConfirmPassword('');
      setError('');
      setSuccess(false);
      onClose();
    }
  };

  const handleReset = async () => {
    setError('');
    setSuccess(false);

    if (!newPassword || !confirmPassword) {
      setError('Both fields are required');
      return;
    }
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setSaving(true);
    try {
      await userApi.update(user.id, { password: newPassword });
      setSuccess(true);
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => { handleClose(); onDone(); }, 1200);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to reset password');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsDialog open={open} onClose={handleClose} maxWidth="xs">
      <DialogHeader
        icon={<LockResetIcon />}
        title={`Reset Password`}
        subtitle={`for ${user.name}`}
        onClose={handleClose}
      />
      <SettingsDialogContent>
        {success ? (
          <Alert severity="success" sx={{ borderRadius: 2 }}>
            Password reset successfully!
          </Alert>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <TextField
              label="New Password"
              type={showPwd ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              fullWidth
              size="small"
              autoFocus
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end" sx={{ ml: 0.5 }}>
                      <Box
                        component="span"
                        onClick={() => setShowPwd(!showPwd)}
                        sx={{ fontSize: '0.75rem', color: showPwd ? 'text.disabled' : 'primary.main', fontWeight: 600, cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap' }}
                      >
                        {showPwd ? 'Hide' : 'Show'}
                      </Box>
                    </InputAdornment>
                  ),
                },
              }}
            />
            <TextField
              label="Confirm Password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              fullWidth
              size="small"
            />
            {error && <Alert severity="error" sx={{ borderRadius: 1.5 }}>{error}</Alert>}
          </Box>
        )}
      </SettingsDialogContent>
      {!success && (
        <SettingsDialogActions>
          <Button size="small" onClick={handleClose} sx={{ color: 'text.secondary', textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            size="small"
            variant="contained"
            onClick={handleReset}
            disabled={saving || !newPassword || !confirmPassword}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}
          >
            {saving ? <CircularProgress size={14} /> : 'Reset Password'}
          </Button>
        </SettingsDialogActions>
      )}
    </SettingsDialog>
  );
}
