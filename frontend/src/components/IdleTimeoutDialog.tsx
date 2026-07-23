import { useEffect, useRef } from 'react';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import { useTheme } from '@mui/material/styles';
import TimerOffIcon from '@mui/icons-material/TimerOff';

interface IdleTimeoutDialogProps {
  open: boolean;
  remainingSeconds: number;
  onStayLoggedIn: () => void;
}

export function IdleTimeoutDialog({
  open,
  remainingSeconds,
  onStayLoggedIn,
}: IdleTimeoutDialogProps) {
  const theme = useTheme();
  const progress = remainingSeconds / 60; // 0 → 1 as seconds go from 60 → 0
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Auto-focus the "Stay Logged In" button when dialog opens
  useEffect(() => {
    if (open && buttonRef.current) {
      buttonRef.current.focus();
    }
  }, [open]);

  return (
    <Dialog
      open={open}
      maxWidth="xs"
      fullWidth
      disableEscapeKeyDown
      PaperProps={{
        sx: {
          borderRadius: 3,
          boxShadow: theme.shadows[10],
        },
      }}
    >
      <DialogTitle sx={{ textAlign: 'center', pt: 3, pb: 1 }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 1,
            color: theme.palette.warning.main,
          }}
        >
          <TimerOffIcon />
          <Typography variant="h6" fontWeight={600} color="text.primary">
            Session Expiring
          </Typography>
        </Box>
      </DialogTitle>

      <DialogContent sx={{ textAlign: 'center', pb: 2 }}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          You've been inactive. Your session will expire soon.
        </Typography>

        {/* Countdown circle */}
        <Box sx={{ position: 'relative', display: 'inline-flex', mb: 2 }}>
          <CircularProgress
            variant="determinate"
            value={progress * 100}
            size={80}
            thickness={4}
            sx={{
              color: remainingSeconds <= 10
                ? theme.palette.error.main
                : theme.palette.warning.main,
            }}
          />
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Typography
              variant="h5"
              fontWeight={700}
              color={remainingSeconds <= 10 ? 'error.main' : 'text.primary'}
            >
              {remainingSeconds}s
            </Typography>
          </Box>
        </Box>

        <Typography variant="caption" color="text.disabled" display="block">
          Click "Stay Logged In" to continue your session
        </Typography>
      </DialogContent>

      <DialogActions sx={{ justifyContent: 'center', pb: 3, px: 3 }}>
        <Button
          ref={buttonRef}
          variant="contained"
          size="large"
          fullWidth
          onClick={onStayLoggedIn}
          sx={{
            py: 1.2,
            borderRadius: 2,
            fontWeight: 600,
            boxShadow: theme.shadows[4],
          }}
        >
          Stay Logged In
        </Button>
      </DialogActions>
    </Dialog>
  );
}
