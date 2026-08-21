import { useState, useEffect, useCallback, useRef } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Switch from '@mui/material/Switch';
import Button from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import Chip from '@mui/material/Chip';
import Avatar from '@mui/material/Avatar';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import IconButton from '@mui/material/IconButton';
import CreateIcon from '@mui/icons-material/Create';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import UndoIcon from '@mui/icons-material/Undo';
import CloseIcon from '@mui/icons-material/Close';
import {
  loadPrintSettings,
  loadPrintSettingsFromServer,
  savePrintSettings,
} from '../../lib/reportDataMapper';
import type { PrintSettings, SignaturePosition } from '../../lib/reportDataMapper';
import { userApi } from '../../lib/api-settings';

/* ─── Position metadata ──────────────────────────────────── */

const POSITIONS: { key: SignaturePosition; label: string; short: string; description: string }[] = [
  { key: 'left',          label: 'Left',          short: 'L',  description: 'Far left signature block' },
  { key: 'center-left',   label: 'Center Left',   short: 'CL', description: 'Left of center' },
  { key: 'center',        label: 'Center',         short: 'C',  description: 'Center signature block' },
  { key: 'center-right',  label: 'Center Right',   short: 'CR', description: 'Right of center' },
  { key: 'right',         label: 'Right',          short: 'R',  description: 'Far right signature block' },
];

/* ─── Staff user shape (from API) ───────────────────────── */

interface StaffUser {
  id: string;
  name: string;
  username: string;
  designation?: string | null;
  nmcNo?: string | null;
  qualification?: string | null;
  signatureImage?: string | null;
  isActive?: boolean;
}

/* ─── Signature Pad Dialog ───────────────────────────────── */

interface SignaturePadProps {
  open: boolean;
  onClose: () => void;
  onSave: (dataUrl: string) => void;
  positionLabel: string;
}

function SignaturePadDialog({ open, onClose, onSave, positionLabel }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawing = useRef(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  useEffect(() => {
    if (open) {
      // Initialize canvas with white background
      setTimeout(() => clearCanvas(), 50);
    }
  }, [open, clearCanvas]);

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ('touches' in e) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY,
      };
    }
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
    isDrawing.current = true;
    lastPoint.current = getPos(e);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (lastPoint.current) {
      ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
    }
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    lastPoint.current = pos;
  };

  const endDraw = () => {
    isDrawing.current = false;
    lastPoint.current = null;
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onSave(canvas.toDataURL('image/png'));
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth slotProps={{ paper: { sx: { borderRadius: 2.5 } } }}>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontWeight: 700, fontSize: '1rem' }}>
        <Box>Draw Signature — {positionLabel}</Box>
        <IconButton size="small" onClick={onClose}><CloseIcon fontSize="small" /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, pt: '16px !important' }}>
        <Typography variant="caption" sx={{ color: 'text.secondary', textAlign: 'center' }}>
          Draw your signature below using the mouse or touch screen.
        </Typography>
        <Box sx={{
          width: '100%', border: '2px solid', borderColor: 'divider', borderRadius: 1.5,
          overflow: 'hidden', bgcolor: '#fff', position: 'relative',
        }}>
          <canvas
            ref={canvasRef}
            width={500}
            height={150}
            style={{ width: '100%', height: 150, cursor: 'crosshair', touchAction: 'none' }}
            onMouseDown={startDraw}
            onMouseMove={draw}
            onMouseUp={endDraw}
            onMouseLeave={endDraw}
            onTouchStart={startDraw}
            onTouchMove={draw}
            onTouchEnd={endDraw}
          />
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={clearCanvas} startIcon={<UndoIcon />} sx={{ textTransform: 'none', color: 'text.secondary' }}>
          Clear
        </Button>
        <Box sx={{ flex: 1 }} />
        <Button onClick={onClose} sx={{ textTransform: 'none', color: 'text.secondary' }}>Cancel</Button>
        <Button onClick={handleSave} variant="contained" sx={{ textTransform: 'none', fontWeight: 700, bgcolor: '#0D9488', '&:hover': { bgcolor: '#0F766E' } }}>
          Use Signature
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/* ─── Main Component ─────────────────────────────────────── */

export default function SignatureSettings() {
  const [settings, setSettings] = useState<PrintSettings>(() => loadPrintSettings());
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [saved, setSaved] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  // Signature pad dialog state
  const [padOpen, setPadOpen] = useState(false);
  const [padSlotIndex, setPadSlotIndex] = useState<number>(0);

  // Load lab-wide settings from the backend on mount
  useEffect(() => {
    let active = true;
    Promise.all([
      loadPrintSettingsFromServer(),
      userApi.list().catch(() => ({ data: [] })),
    ]).then(([printSettings, usersRes]) => {
      if (!active) return;
      setSettings(printSettings);
      setStaff((usersRes.data || []).filter((u: StaffUser) => u.isActive !== false));
      setLoading(false);
    });    return () => { active = false; };
  }, []);

  /* ── Handlers ───────────────────────────────────────────── */

  const sigs = settings.signatures || [];

  /** Update a single signature slot and persist */
  const updateSig = (index: number, patch: Partial<typeof sigs[number]>) => {
    const next = [...sigs];
    next[index] = { ...next[index], ...patch };
    const updated = { ...settings, signatures: next };
    setSettings(updated);
  };

  /** Assign a staff user to a signature position */
  const handleAssignStaff = (index: number, userId: string) => {
    const user = staff.find((s) => s.id === userId);
    updateSig(index, {
      userId,
      role: user?.designation || sigs[index].role,
      regNo: user?.nmcNo || sigs[index].regNo,
      signatureImage: user?.signatureImage || sigs[index].signatureImage,
    });
  };

  /** Clear the assigned staff from a position */
  const handleClearStaff = (index: number) => {
    updateSig(index, { userId: '', role: '', regNo: '', signatureImage: '' });
  };

  /** Save settings to the server (and localStorage) */
  const handleSave = async () => {
    try {
      await savePrintSettings(settings);
      setSaved(true);
      setTimeout(() => setSaved(null), 3000);
    } catch {
      setSaved(false);
      setTimeout(() => setSaved(null), 3000);
    }
  };

  /* ── Render ─────────────────────────────────────────────── */

  if (loading) {
    return (
      <Box sx={{ py: 6, textAlign: 'center' }}>
        <Typography variant="body2" color="text.secondary">Loading signature settings…</Typography>
      </Box>
    );
  }

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>Signature Positions</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Assign staff members to report signature positions.
          </Typography>
        </Box>
        <Button
          variant="contained"
          onClick={handleSave}
          sx={{ textTransform: 'none', fontWeight: 700, bgcolor: '#0D9488', '&:hover': { bgcolor: '#0F766E' } }}
        >
          Save Settings
        </Button>
      </Box>

      {/* Snackbar */}
      <Snackbar open={saved !== null} autoHideDuration={3000} onClose={() => setSaved(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={saved ? 'success' : 'error'} variant="filled" sx={{ borderRadius: 1.5 }} onClose={() => setSaved(null)}>
          {saved ? 'Signature settings saved successfully.' : 'Failed to save settings.'}
        </Alert>
      </Snackbar>

      {/* Signature Position Cards */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 2 }}>
        {POSITIONS.map((pos) => {
          const sig = sigs.find((s) => s.position === pos.key);
          const sigIndex = sigs.findIndex((s) => s.position === pos.key);
          if (!sig || sigIndex === -1) return null;
          const assignedUser = sig.userId ? staff.find((s) => s.id === sig.userId) : null;
          const displayImage = sig.signatureImage || assignedUser?.signatureImage || '';

          return (
            <Card key={pos.key} variant="outlined" sx={{ borderRadius: 2 }}>
              <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
                {/* Position Title + Toggle */}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Chip
                      label={pos.short}
                      size="small"
                      sx={{ fontWeight: 700, height: 24, minWidth: 32, bgcolor: '#0D948820', color: '#0D9488' }}
                    />
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{pos.label}</Typography>
                  </Box>
                  <Switch
                    checked={sig.active}
                    onChange={(e) => updateSig(sigIndex, { active: e.target.checked })}
                    size="small"
                    color="success"
                  />
                </Box>

                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1.5 }}>
                  {pos.description}
                </Typography>

                {/* Assigned Staff */}
                <FormControl size="small" fullWidth sx={{ mb: 1.5 }}>
                  <InputLabel>Staff Member</InputLabel>
                  <Select
                    label="Staff Member"
                    value={sig.userId || ''}
                    onChange={(e) => handleAssignStaff(sigIndex, e.target.value)}
                  >
                    <MenuItem value="">
                      <em>None</em>
                    </MenuItem>
                    {staff.map((u) => (
                      <MenuItem key={u.id} value={u.id}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%' }}>
                          <Avatar sx={{ width: 24, height: 24, fontSize: '0.7rem', bgcolor: '#0D9488' }}>
                            {u.name?.charAt(0)?.toUpperCase() || '?'}
                          </Avatar>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2 }}>{u.name}</Typography>
                            {u.designation && (
                              <Typography variant="caption" sx={{ color: 'text.secondary', lineHeight: 1 }}>{u.designation}</Typography>
                            )}
                          </Box>
                        </Box>
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                {/* Role & Reg No (editable) */}
                <Box sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>Role</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                      {sig.role || '—'}
                    </Typography>
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>Reg No.</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                      {sig.regNo || '—'}
                    </Typography>
                  </Box>
                </Box>

                {/* Signature Preview */}
                <Box sx={{ mb: 1.5 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.5 }}>
                    Signature Image
                  </Typography>
                  <Box sx={{
                    width: '100%', height: 60, border: '1px solid', borderColor: 'divider',
                    borderRadius: 1, overflow: 'hidden', display: 'flex',
                    alignItems: 'center', justifyContent: 'center', bgcolor: '#FAFAFA',
                  }}>
                    {displayImage ? (
                      <img src={displayImage} alt="Signature" style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }} />
                    ) : (
                      <Typography variant="caption" sx={{ color: 'text.disabled' }}>No signature</Typography>
                    )}
                  </Box>
                </Box>

                {/* Actions */}
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button
                    size="small"
                    startIcon={<CreateIcon />}
                    onClick={() => { setPadSlotIndex(sigIndex); setPadOpen(true); }}
                    sx={{ textTransform: 'none', color: '#0D9488', fontWeight: 600, fontSize: '0.75rem' }}
                  >
                    Draw
                  </Button>
                  <Button
                    size="small"
                    component="label"
                    startIcon={<CloudUploadIcon />}
                    sx={{ textTransform: 'none', color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem' }}
                  >
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                          updateSig(sigIndex, { signatureImage: ev.target?.result as string });
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </Button>
                  {displayImage && (
                    <Button
                      size="small"
                      startIcon={<DeleteOutlineIcon />}
                      onClick={() => updateSig(sigIndex, { signatureImage: '' })}
                      sx={{ textTransform: 'none', color: 'error.main', fontWeight: 600, fontSize: '0.75rem' }}
                    >
                      Remove
                    </Button>
                  )}
                  {sig.userId && (
                    <Button
                      size="small"
                      startIcon={<UndoIcon />}
                      onClick={() => handleClearStaff(sigIndex)}
                      sx={{ textTransform: 'none', color: 'text.secondary', fontWeight: 600, fontSize: '0.75rem', ml: 'auto' }}
                    >
                      Unassign
                    </Button>
                  )}
                </Box>
              </CardContent>
            </Card>
          );
        })}
      </Box>

      {/* Signature Pad Dialog */}
      <SignaturePadDialog
        open={padOpen}
        onClose={() => setPadOpen(false)}
        onSave={(dataUrl) => {
          if (padSlotIndex >= 0 && padSlotIndex < sigs.length) {
            updateSig(padSlotIndex, { signatureImage: dataUrl });
          }
        }}
        positionLabel={POSITIONS[padSlotIndex]?.label || 'Signature'}
      />
    </Box>
  );
}
