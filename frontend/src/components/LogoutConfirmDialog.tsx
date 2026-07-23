import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';
import { useTheme } from '@mui/material/styles';
import LogoutIcon from '@mui/icons-material/Logout';

interface LogoutConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function LogoutConfirmDialog({ open, onClose, onConfirm }: LogoutConfirmDialogProps) {
  const theme = useTheme();

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      PaperProps={{
        sx: { borderRadius: 3, boxShadow: theme.shadows[10] },
      }}
    >
      <DialogTitle sx={{ position: 'relative', textAlign: 'center', pt: 3, pb: 1 }}>
        <IconButton size="small" onClick={onClose}
          sx={{ position: 'absolute', top: 8, right: 8, color: theme.palette.text.secondary }}>
          <CloseIcon fontSize="small" />
        </IconButton>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 1,
            mb: 1,
          }}
        >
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
            <LogoutIcon sx={{ color: theme.palette.error.main, fontSize: 24 }} />
          </Box>
        </Box>
        <Typography variant="h6" fontWeight={600}>
          Log Out?
        </Typography>
      </DialogTitle>

      <DialogContent sx={{ textAlign: 'center', pb: 2 }}>
        <Typography variant="body2" color="text.secondary">
          You are about to log out of your session. Any unsaved work may be lost.
        </Typography>
      </DialogContent>

      <DialogActions sx={{ justifyContent: 'center', pb: 3, px: 3, gap: 1.5 }}>
        <Button
          variant="outlined"
          size="large"
          onClick={onClose}
          sx={{
            flex: 1,
            py: 1.2,
            borderRadius: 2,
            fontWeight: 600,
            color: theme.palette.text.secondary,
            borderColor: theme.palette.divider,
          }}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          size="large"
          color="error"
          onClick={onConfirm}
          sx={{
            flex: 1,
            py: 1.2,
            borderRadius: 2,
            fontWeight: 600,
          }}
        >
          Log Out
        </Button>
      </DialogActions>
    </Dialog>
  );
}
