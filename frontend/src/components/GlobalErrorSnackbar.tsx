import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ReportProblemIcon from '@mui/icons-material/ReportProblem';
import { onApiError, type ApiErrorEvent } from '../lib/api-error-events';

const STATUS_ICONS: Record<number, React.ReactNode> = {
  400: <WarningAmberIcon sx={{ fontSize: 20 }} />,
  404: <WarningAmberIcon sx={{ fontSize: 20 }} />,
  409: <WarningAmberIcon sx={{ fontSize: 20 }} />,
  422: <WarningAmberIcon sx={{ fontSize: 20 }} />,
  429: <WarningAmberIcon sx={{ fontSize: 20 }} />,
  500: <ReportProblemIcon sx={{ fontSize: 20 }} />,
  502: <ReportProblemIcon sx={{ fontSize: 20 }} />,
  503: <ReportProblemIcon sx={{ fontSize: 20 }} />,
};

const STATUS_TITLES: Record<number, string> = {
  400: 'Bad Request',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Validation Error',
  429: 'Too Many Requests',
  500: 'Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
};

export default function GlobalErrorSnackbar() {
  const theme = useTheme();
  const [queue, setQueue] = useState<ApiErrorEvent[]>([]);
  const [current, setCurrent] = useState<ApiErrorEvent | null>(null);
  const [open, setOpen] = useState(false);

  // Subscribe to API error events
  useEffect(() => {
    const unsub = onApiError((event) => {
      setQueue((prev) => [...prev, event]);
    });
    return unsub;
  }, []);

  // Process queue — show one error at a time
  useEffect(() => {
    if (queue.length === 0) return;
    if (open) return; // Already showing one, wait

    const next = queue[0];
    setQueue((prev) => prev.slice(1));
    setCurrent(next);
    setOpen(true);
  }, [queue, open]);

  const handleClose = useCallback(() => {
    setOpen(false);
    setTimeout(() => setCurrent(null), 300);
  }, []);

  if (!current) return null;

  const status = current.status;
  const icon = status !== undefined ? STATUS_ICONS[status] : null;
  const title = STATUS_TITLES[status ?? -1] || 'Error';
  const isServerError = status !== undefined && status >= 500;

  return (
    <Box
      sx={{
        position: 'fixed',
        bottom: 24,
        right: 24,
        zIndex: 10000,
        maxWidth: 420,
        width: '100%',
        transform: open ? 'translateY(0)' : 'translateY(120%)',
        opacity: open ? 1 : 0,
        transition: 'all 0.35s cubic-bezier(0.4, 0, 0.2, 1)',
        pointerEvents: open ? 'auto' : 'none',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 1.5,
          p: 1.5,
          borderRadius: 2,
          bgcolor: isServerError ? '#7F1D1D' : '#1E293B',
          color: '#FFFFFF',
          boxShadow: isServerError
            ? '0 8px 32px rgba(127,29,29,0.35)'
            : '0 8px 32px rgba(0,0,0,0.25)',
          border: '1px solid',
          borderColor: isServerError ? 'rgba(239,68,68,0.3)' : 'rgba(255,255,255,0.08)',
        }}
      >
        {/* Icon */}
        <Box sx={{
          flexShrink: 0,
          width: 32,
          height: 32,
          borderRadius: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: isServerError ? 'rgba(239,68,68,0.2)' : 'rgba(255,255,255,0.08)',
          color: isServerError ? '#FCA5A5' : '#94A3B8',
        }}>
          {icon || <WarningAmberIcon sx={{ fontSize: 20 }} />}
        </Box>

        {/* Content */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{
            fontWeight: 700,
            fontSize: '0.75rem',
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            color: isServerError ? '#FCA5A5' : '#94A3B8',
            mb: 0.25,
          }}>
            {title}
          </Typography>
          <Typography sx={{
            fontWeight: 500,
            fontSize: '0.8125rem',
            lineHeight: 1.4,
            wordBreak: 'break-word',
          }}>
            {current.message}
          </Typography>
          {current.url && (
            <Typography sx={{
              fontSize: '0.625rem',
              color: 'rgba(255,255,255,0.4)',
              mt: 0.5,
              fontFamily: 'monospace',
            }}>
              {current.method?.toUpperCase()} {current.url}
            </Typography>
          )}
        </Box>

        {/* Close */}
        <IconButton
          size="small"
          onClick={handleClose}
          sx={{
            flexShrink: 0,
            color: 'rgba(255,255,255,0.5)',
            '&:hover': { color: '#FFFFFF', bgcolor: 'rgba(255,255,255,0.1)' },
            mt: -0.25,
            mr: -0.25,
          }}
        >
          <CloseIcon sx={{ fontSize: 16 }} />
        </IconButton>
      </Box>
    </Box>
  );
}
