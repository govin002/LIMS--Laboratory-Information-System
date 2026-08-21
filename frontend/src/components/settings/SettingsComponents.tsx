import React from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Chip from '@mui/material/Chip';
import Avatar from '@mui/material/Avatar';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import Divider from '@mui/material/Divider';
import Tooltip from '@mui/material/Tooltip';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';

// ═══════════════════════════════════════════════════════════════
// Snackbar
// ═══════════════════════════════════════════════════════════════

export type SnackState = { msg: string; severity: 'success' | 'error' } | null;

/** Standardised settings snackbar — renders an Alert inside with filled variant */
export function SettingsSnackbar({
  snack,
  onClose,
}: {
  snack: SnackState;
  onClose: () => void;
}) {
  return (
    <Snackbar open={!!snack} autoHideDuration={3000} onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
      {snack ? (
        <Alert severity={snack.severity} variant="filled" sx={{ borderRadius: 1.5 }} onClose={onClose}>
          {snack.msg}
        </Alert>
      ) : undefined}
    </Snackbar>
  );
}

// ═══════════════════════════════════════════════════════════════
// Page Layout
// ═══════════════════════════════════════════════════════════════

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

/** Page header with title, optional subtitle, and action button on the right */
export function PageHeader({ title, subtitle, action }: PageHeaderProps) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
      <Box>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>{title}</Typography>
        {subtitle && (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>{subtitle}</Typography>
        )}
      </Box>
      {action}
    </Box>
  );
}

/** Standardised search text field with search icon */
export function SearchField({
  value,
  onChange,
  placeholder = 'Search…',
  sx,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  sx?: any;
}) {
  return (
    <TextField
      size="small"
      placeholder={placeholder}
      value={value}
      onChange={e => onChange(e.target.value)}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start">
            <SearchIcon fontSize="small" sx={{ color: 'text.disabled' }} />
          </InputAdornment>
        ),
      }}
      sx={{ mb: 2, maxWidth: 280, ...sx }}
    />
  );
}

// ═══════════════════════════════════════════════════════════════
// Cards
// ═══════════════════════════════════════════════════════════════

type AccentColor = 'teal' | 'indigo' | 'violet';

const ACCENT_COLORS: Record<AccentColor, { bg: string; hover: string }> = {
  teal: { bg: '#0D9488', hover: '#0D9488' },
  indigo: { bg: '#6366F1', hover: '#6366F1' },
  violet: { bg: '#7C3AED', hover: '#7C3AED' },
};

interface SettingsCardProps {
  children: React.ReactNode;
  onClick?: () => void;
  accent?: AccentColor;
  sx?: any;
}

/** Clickable card with standard hover lift + coloured border effect */
export function SettingsCard({ children, onClick, accent = 'teal', sx }: SettingsCardProps) {
  const color = ACCENT_COLORS[accent].hover;
  return (
    <Card
      variant="outlined"
      onClick={onClick}
      sx={{
        borderRadius: 2,
        cursor: onClick ? 'pointer' : 'default',
        transition: 'all 0.12s ease',
        '&:hover': onClick ? {
          borderColor: color,
          boxShadow: `0 2px 12px ${color}1F`,
          transform: 'translateY(-1px)',
        } : {},
        ...sx,
      }}
    >
      {children}
    </Card>
  );
}

interface CardAvatarProps {
  letter: string;
  accent?: AccentColor;
  size?: number;
}

/** Standard avatar for setting cards (first letter of name) */
export function CardAvatar({ letter, accent = 'teal', size = 36 }: CardAvatarProps) {
  const bg = ACCENT_COLORS[accent].bg;
  return (
    <Avatar sx={{ width: size, height: size, bgcolor: bg, fontSize: `${size * 0.375}px`, fontWeight: 700 }}>
      {letter.charAt(0).toUpperCase()}
    </Avatar>
  );
}

interface CardInfoProps {
  primary: React.ReactNode;
  secondary?: React.ReactNode;
}

/** Card text layout: primary line + secondary line */
export function CardInfo({ primary, secondary }: CardInfoProps) {
  return (
    <Box>
      <Typography sx={{ fontWeight: 600, fontSize: '0.875rem' }}>{primary}</Typography>
      {secondary && (
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>{secondary}</Typography>
      )}
    </Box>
  );
}

interface CardRowProps {
  children: React.ReactNode;
  right?: React.ReactNode;
}

/** Horizontal layout for card content: left (avatar+info) and optional right section */
export function CardRow({ children, right }: CardRowProps) {
  return (
    <CardContent sx={{ p: 2, '&:last-child': { pb: 2 }, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        {children}
      </Box>
      {right && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {right}
        </Box>
      )}
    </CardContent>
  );
}

/** Inactive chip badge in cards */
export function StatusChip({ active }: { active: boolean | undefined }) {
  return (
    <Chip
      label={active ? 'Active' : 'Inactive'}
      color={active ? 'success' : 'default'}
      size="small"
      sx={{ height: 20, fontSize: '0.6rem', fontWeight: 600 }}
    />
  );
}

// ═══════════════════════════════════════════════════════════════
// Empty State
// ═══════════════════════════════════════════════════════════════

interface EmptyStateProps {
  icon: React.ReactNode;
  message: string;
}

/** Centered empty-state card with icon and message */
export function EmptyState({ icon, message }: EmptyStateProps) {
  return (
    <Card variant="outlined" sx={{ borderRadius: 2, py: 4 }}>
      <CardContent sx={{ textAlign: 'center' }}>
        <Box sx={{ color: 'text.disabled', mb: 1, display: 'flex', justifyContent: 'center' }}>
          {React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<any>, { sx: { fontSize: 48, ...(icon.props as any)?.sx } }) : icon}
        </Box>
        <Typography variant="body1" sx={{ color: 'text.secondary' }}>{message}</Typography>
      </CardContent>
    </Card>
  );
}

// ═══════════════════════════════════════════════════════════════
// Dialogs
// ═══════════════════════════════════════════════════════════════

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
  maxWidth?: 'xs' | 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  maxHeight?: string;
  children: React.ReactNode;
}

/** Dialog wrapper with consistent styling */
export function SettingsDialog({ open, onClose, maxWidth = 'sm', fullWidth = true, maxHeight, children }: SettingsDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={maxWidth}
      fullWidth={fullWidth}
      slotProps={{ paper: { sx: { borderRadius: 2.5, ...(maxHeight ? { maxHeight } : {}) } } }}
    >
      {children}
    </Dialog>
  );
}

interface DialogHeaderProps {
  icon?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: string;
  onClose: () => void;
  action?: React.ReactNode;
}

/** Dialog header with icon, title, optional subtitle, action slot, and close button */
export function DialogHeader({ icon, title, subtitle, onClose, action }: DialogHeaderProps) {
  return (
    <DialogTitle sx={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      px: 3, py: 2, borderBottom: '1px solid', borderColor: 'divider',
    }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
        {icon && <Box sx={{ color: 'primary.main', display: 'flex', alignItems: 'center', flexShrink: 0 }}>{icon}</Box>}
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700, fontSize: '0.95rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</Typography>
          {subtitle && (
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {subtitle}
            </Typography>
          )}
        </Box>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        {action}
        <IconButton size="small" onClick={onClose}><CloseIcon fontSize="small" /></IconButton>
      </Box>
    </DialogTitle>
  );
}

/** Dialog content area with standardised padding */
export function SettingsDialogContent({ children, sx }: { children: React.ReactNode; sx?: any }) {
  return (
    <DialogContent sx={{ px: 3, py: 2.5, ...sx }}>
      {children}
    </DialogContent>
  );
}

/** Dialog footer with border top and standardised padding */
export function SettingsDialogActions({ children, sx }: { children: React.ReactNode; sx?: any }) {
  return (
    <DialogActions sx={{ px: 3, py: 2, borderTop: '1px solid', borderColor: 'divider', ...sx }}>
      {children}
    </DialogActions>
  );
}

// ═══════════════════════════════════════════════════════════════
// Detail Field (label + value pair used in detail dialogs)
// ═══════════════════════════════════════════════════════════════

interface DetailFieldProps {
  label: string;
  value: React.ReactNode;
  /** If true, renders a monospace font for the value */
  mono?: boolean;
  /** If true, renders a Chip for the value instead of Typography */
  chip?: 'status' | 'info' | 'custom';
  chipColor?: 'success' | 'default';
}

/** A labelled field section for use inside detail dialogs (with Divider) */
export function DetailField({ label, value, mono, chip }: DetailFieldProps) {
  return (
    <>
      <Box>
        <Typography variant="caption" sx={{
          fontWeight: 600, color: 'text.secondary',
          textTransform: 'uppercase', letterSpacing: 0.5,
        }}>
          {label}
        </Typography>
        {chip === 'status' ? (
          <Box sx={{ mt: 0.25 }}>
            <Chip
              label={String(value)}
              color={(value === 'Active' || value === true) ? 'success' : 'default'}
              size="small"
            />
          </Box>
        ) : (
          <Typography variant="body2" sx={{
            fontWeight: 600, mt: 0.25,
            ...(mono ? { fontFamily: 'monospace' } : {}),
          }}>
            {value}
          </Typography>
        )}
      </Box>
      <Divider />
    </>
  );
}

/** Delete icon button with tooltip, for use inside detail dialogs */
export function DeleteButton({ onClick, label = 'Delete' }: { onClick: () => void; label?: string }) {
  return (
    <Tooltip title={label}>
      <IconButton size="small" onClick={onClick} color="error">
        <DeleteIcon />
      </IconButton>
    </Tooltip>
  );
}

// ═══════════════════════════════════════════════════════════════
// Small inline action buttons for items inside dialogs
// ═══════════════════════════════════════════════════════════════

import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';

export function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <Tooltip title="Edit">
      <IconButton size="small" onClick={onClick} sx={{ color: 'text.secondary' }}>
        <EditIcon sx={{ fontSize: 14 }} />
      </IconButton>
    </Tooltip>
  );
}

export function DeleteSmallButton({ onClick }: { onClick: () => void }) {
  return (
    <Tooltip title="Delete">
      <IconButton size="small" onClick={onClick} color="error">
        <DeleteIcon sx={{ fontSize: 14 }} />
      </IconButton>
    </Tooltip>
  );
}
