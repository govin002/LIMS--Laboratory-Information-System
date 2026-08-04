import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';
import DeleteForeverIcon from '@mui/icons-material/DeleteForever';
import { useTheme } from '@mui/material/styles';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onClose: () => void;
  onConfirm: () => void;
}

/**
 * Generic confirmation dialog for destructive actions (deletes).
 * Replaces the native window.confirm() used across settings pages.
 */
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  onClose,
  onConfirm,
}: ConfirmDialogProps) {
  const theme = useTheme();

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      PaperProps={{ sx: { borderRadius: 3, boxShadow: theme.shadows[10] } }}
    >
      <DialogTitle sx={{ position: 'relative', textAlign: 'center', pt: 3, pb: 1 }}>
        <IconButton size="small" onClick={onClose}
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
          {title}
        </Typography>
      </DialogTitle>

      <DialogContent sx={{ textAlign: 'center', pb: 2 }}>
        <Typography variant="body2" color="text.secondary">
          {message}
        </Typography>
      </DialogContent>

      <DialogActions sx={{ justifyContent: 'center', pb: 3, px: 3, gap: 1.5 }}>
        <Button
          variant="outlined"
          size="large"
          onClick={onClose}
          sx={{ flex: 1, py: 1.2, borderRadius: 2, fontWeight: 600, color: theme.palette.text.secondary, borderColor: theme.palette.divider }}
        >
          {cancelLabel}
        </Button>
        <Button
          variant="contained"
          size="large"
          color="error"
          onClick={onConfirm}
          sx={{ flex: 1, py: 1.2, borderRadius: 2, fontWeight: 600 }}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
