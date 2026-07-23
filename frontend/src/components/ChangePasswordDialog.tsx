import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import IconButton from '@mui/material/IconButton';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import CloseIcon from '@mui/icons-material/Close';
import LockResetIcon from '@mui/icons-material/LockReset';
import { useTheme } from '@mui/material/styles';
import { changePasswordApi } from '../lib/api';

interface ChangePasswordDialogProps {
  open: boolean;
  onClose: () => void;
}

export default function ChangePasswordDialog({ open, onClose }: ChangePasswordDialogProps) {
  const theme = useTheme();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);

  const handleClose = () => {
    if (!loading) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setError('');
      setSuccess(false);
      onClose();
    }
  };

  const handleSubmit = async () => {
    setError('');
    setSuccess(false);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('All fields are required');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match');
      return;
    }
    if (newPassword === currentPassword) {
      setError('New password must be different from current password');
      return;
    }

    setLoading(true);
    try {
      await changePasswordApi(currentPassword, newPassword);
      setSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="xs" fullWidth
      slotProps={{ paper: { sx: { borderRadius: 2.5 } } }}>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2.5, py: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <LockResetIcon sx={{ color: theme.palette.primary.main, fontSize: 20 }} />
          <Typography sx={{ fontWeight: 700, fontSize: '0.95rem' }}>Change Password</Typography>
        </Box>
        <IconButton size="small" onClick={handleClose} sx={{ color: theme.palette.text.secondary }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ px: 2.5, py: 2.5, minHeight: success ? 'auto' : 280 }}>
        {success ? (
          <Box sx={{ textAlign: 'center', py: 3 }}>
            <Alert severity="success" sx={{ borderRadius: 2, mb: 2 }}>Password changed successfully!</Alert>
            <Button variant="outlined" onClick={handleClose}
              sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '0.8125rem' }}>
              Done
            </Button>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, mt: 0.5 }}>
            <TextField
              label="Current Password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              fullWidth
              size="small"
              autoComplete="current-password"
              autoFocus
            />
            <TextField
              label="New Password"
              type={showNewPwd ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              fullWidth
              size="small"
              autoComplete="new-password"
              slotProps={{
                input: {
                  endAdornment: (
                    <IconButton size="small" onClick={() => setShowNewPwd(!showNewPwd)} sx={{ mr: -0.5 }}>
                      {showNewPwd ? (
                        <Box component="span" sx={{ fontSize: '0.75rem', color: theme.palette.text.disabled }}>Hide</Box>
                      ) : (
                        <Box component="span" sx={{ fontSize: '0.75rem', color: theme.palette.primary.main, fontWeight: 600 }}>Show</Box>
                      )}
                    </IconButton>
                  ),
                },
              }}
            />
            <TextField
              label="Confirm New Password"
              type={showConfirmPwd ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              fullWidth
              size="small"
              autoComplete="new-password"
              slotProps={{
                input: {
                  endAdornment: (
                    <IconButton size="small" onClick={() => setShowConfirmPwd(!showConfirmPwd)} sx={{ mr: -0.5 }}>
                      {showConfirmPwd ? (
                        <Box component="span" sx={{ fontSize: '0.75rem', color: theme.palette.text.disabled }}>Hide</Box>
                      ) : (
                        <Box component="span" sx={{ fontSize: '0.75rem', color: theme.palette.primary.main, fontWeight: 600 }}>Show</Box>
                      )}
                    </IconButton>
                  ),
                },
              }}
            />
            {error && <Alert severity="error" sx={{ borderRadius: 1.5 }}>{error}</Alert>}
          </Box>
        )}
      </DialogContent>
      {!success && (
        <DialogActions sx={{ px: 2.5, pb: 2, gap: 1 }}>
          <Button size="small" onClick={handleClose} sx={{ color: theme.palette.text.secondary, textTransform: 'none', fontWeight: 500 }}>
            Cancel
          </Button>
          <Button
            size="small"
            variant="contained"
            onClick={handleSubmit}
            disabled={loading || !currentPassword || !newPassword || !confirmPassword}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, px: 3 }}
          >
            {loading ? <CircularProgress size={16} sx={{ color: '#fff' }} /> : 'Change Password'}
          </Button>
        </DialogActions>
      )}
    </Dialog>
  );
}
