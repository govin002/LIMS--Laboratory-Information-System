import { useState, useEffect, useCallback, useMemo } from 'react';
import { useTheme, alpha } from '@mui/material/styles';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Switch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import ConfirmDialog from '../../components/ConfirmDialog';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import EditNoteIcon from '@mui/icons-material/EditNote';
import VerifiedIcon from '@mui/icons-material/Verified';
import ApprovalIcon from '@mui/icons-material/Approval';
import SendIcon from '@mui/icons-material/Send';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { workflowConfigApi, rbacApi } from '../../lib/api-settings';

const STAGE_META: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  entry: { label: 'Result Entry', icon: <EditNoteIcon sx={{ fontSize: 18 }} />, color: '#0D9488' },
  verification: { label: 'Verification', icon: <VerifiedIcon sx={{ fontSize: 18 }} />, color: '#2563EB' },
  authorization: { label: 'Authorization', icon: <ApprovalIcon sx={{ fontSize: 18 }} />, color: '#7C3AED' },
  dispatch: { label: 'Dispatch', icon: <SendIcon sx={{ fontSize: 18 }} />, color: '#DC2626' },
};

const STAGE_ORDER = ['entry', 'verification', 'authorization', 'dispatch'];

// ── Workflow presets ──────────────────────────────────────────────
// Each preset is a list of stages that will be marked "required" (active).
// The lab system (backend state machine) runs only on the stages included
// in the selected preset — everything else is skipped.
interface WorkflowPreset {
  id: string;
  label: string;
  description: string;
  stages: string[];
}

const WORKFLOW_PRESETS: WorkflowPreset[] = [
  {
    id: 'full',
    label: 'Full Workflow',
    description: 'Result Entry → Verify → Authorize → Dispatch',
    stages: ['entry', 'verification', 'authorization', 'dispatch'],
  },
  {
    id: 'no-authorization',
    label: 'Without Authorization',
    description: 'Result Entry → Verify → Dispatch',
    stages: ['entry', 'verification', 'dispatch'],
  },
  {
    id: 'no-verification',
    label: 'Without Verification',
    description: 'Result Entry → Authorize → Dispatch',
    stages: ['entry', 'authorization', 'dispatch'],
  },
  {
    id: 'direct',
    label: 'Direct Dispatch',
    description: 'Result Entry → Dispatch',
    stages: ['entry', 'dispatch'],
  },
];

export default function WorkflowConfigSettings() {
  const theme = useTheme();
  const [stages, setStages] = useState<Record<string, any>>({});
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedStage, setSelectedStage] = useState('entry');
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [isRequired, setIsRequired] = useState(true);
  const [saving, setSaving] = useState(false);
  const [applyingPreset, setApplyingPreset] = useState<string | null>(null);
  // Confirm dialog state
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTitle, setConfirmTitle] = useState('');
  const [confirmMessage, setConfirmMessage] = useState<React.ReactNode>('');
  const [confirmLabel, setConfirmLabel] = useState('Confirm');
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);
  // Remove-role confirm
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false);
  const [removeTargetId, setRemoveTargetId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, rRes] = await Promise.all([
        workflowConfigApi.getStages(),
        rbacApi.getRoles(),
      ]);
      setStages(sRes.data);
      setRoles(rRes.data);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Compute which stages are active (have at least one role with isRequired = true)
  const activeStages = useMemo(() => {
    return STAGE_ORDER.filter(stageKey => {
      const stageData = stages[stageKey];
      const stageRoles = stageData?.roles || [];
      return stageRoles.some((r: any) => r.isRequired);
    });
  }, [stages]);

  // Compute the effective workflow chain description
  const workflowChain = useMemo(() => {
    const steps: string[] = ['Sample Collected'];
    for (const stageKey of STAGE_ORDER) {
      const isActive = activeStages.includes(stageKey);
      const meta = STAGE_META[stageKey];
      steps.push(isActive ? meta.label : `${meta.label} (skipped)`);
    }
    steps.push('Report Delivered');
    return steps;
  }, [activeStages]);

  // The preset that exactly matches the current active stages (null = custom config)
  const currentPresetId = useMemo(() => {
    const active = new Set(activeStages);
    return WORKFLOW_PRESETS.find(p =>
      p.stages.length === active.size && p.stages.every(s => active.has(s)),
    )?.id ?? null;
  }, [activeStages]);

  // Renders a compact chain (Sample Collected → stages → Report Delivered)
  // for a given list of enabled stages.
  const renderChain = (enabledStages: string[]) => {
    const steps: { label: string; active: boolean }[] = [
      { label: 'Sample Collected', active: true },
      ...STAGE_ORDER.map(sk => ({ label: STAGE_META[sk].label, active: enabledStages.includes(sk) })),
      { label: 'Report Delivered', active: true },
    ];
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25, flexWrap: 'wrap' }}>
        {steps.map((s, i) => (
          <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
            <Chip
              label={s.label}
              size="small"
              variant={s.active ? 'filled' : 'outlined'}
              sx={{
                height: 18,
                fontSize: '0.55rem',
                fontWeight: 600,
                opacity: s.active ? 1 : 0.45,
                borderStyle: s.active ? 'solid' : 'dashed',
              }}
            />
            {i < steps.length - 1 && <ArrowForwardIcon sx={{ fontSize: 10, color: theme.palette.text.disabled }} />}
          </Box>
        ))}
      </Box>
    );
  };

  // Applies a preset: marks preset stages as Required, clears Required on the rest.
  // Role assignments are kept — only the Required flags change. If a stage has no
  // role yet, the first available role is auto-assigned so the stage can activate.
  const handleApplyPreset = async (preset: WorkflowPreset) => {
    if (applyingPreset || currentPresetId === preset.id) return;

    setConfirmTitle(`Apply "${preset.label}" workflow?`);
    setConfirmMessage(
      <Box>
        <Typography variant="body2" sx={{ mb: 1 }}><strong>Active chain:</strong> {preset.description}</Typography>
        <Typography variant="body2" color="text.secondary">
          Stages not in this workflow will be skipped. Role assignments are kept (only the Required flag changes). If a stage has no role yet, the first available role will be assigned automatically.
        </Typography>
      </Box>
    );
    setConfirmLabel('Apply');
    setConfirmAction(() => async () => {
      setConfirmOpen(false);
      setApplyingPreset(preset.id);
    try {
      const ops: Promise<any>[] = [];
      const notActivated: string[] = [];

      for (const stageKey of STAGE_ORDER) {
        const stageRoles = (stages[stageKey]?.roles || []) as any[];
        const shouldBeActive = preset.stages.includes(stageKey);

        if (shouldBeActive) {
          // Stage must end up with at least one Required role
          if (stageRoles.length === 0) {
            const fallbackRole = roles.find(r => !r.isSystem) || roles[0];
            if (fallbackRole) {
              ops.push(workflowConfigApi.create({ stage: stageKey, roleId: fallbackRole.id, isRequired: true }));
            } else {
              notActivated.push(STAGE_META[stageKey].label);
            }
          } else if (!stageRoles.some(r => r.isRequired)) {
            ops.push(workflowConfigApi.update(stageRoles[0].id, { isRequired: true }));
          }
        } else {
          // Stage must be skipped — clear Required on every assigned role
          for (const perm of stageRoles.filter(r => r.isRequired)) {
            ops.push(workflowConfigApi.update(perm.id, { isRequired: false }));
          }
        }
      }

      await Promise.all(ops);
      if (notActivated.length > 0) {
        alert(`Could not activate: ${notActivated.join(', ')} — no roles exist in the system yet. Add roles under Users & Access first.`);
      }
    } catch {
      alert('Failed to apply the workflow. Some stages may not have been updated.');
    } finally {
      await load();
      setApplyingPreset(null);
    }
    });
    setConfirmOpen(true);
  };

  const openAdd = (stage: string) => {
    setSelectedStage(stage);
    setSelectedRoleId('');
    setIsRequired(true);
    setDialogOpen(true);
  };

  const handleAdd = async () => {
    if (!selectedRoleId) return;
    setSaving(true);
    try {
      await workflowConfigApi.create({ stage: selectedStage, roleId: selectedRoleId, isRequired });
      setDialogOpen(false);
      load();
    } catch { /* ignore */ }
    finally { setSaving(false); }
  };

  const handleRemove = async (id: string) => {
    setRemoveTargetId(id);
    setRemoveConfirmOpen(true);
  };

  const confirmRemove = async () => {
    setRemoveConfirmOpen(false);
    try { await workflowConfigApi.remove(removeTargetId); load(); }
    catch { /* ignore */ }
    setRemoveTargetId('');
  };

  const handleToggleRequired = async (permId: string, current: boolean) => {
    try {
      await workflowConfigApi.update(permId, { isRequired: !current });
      load();
    } catch { /* ignore */ }
  };

  if (loading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={24} /></Box>;
  }

  return (
    <Box>
      <Typography sx={{ fontWeight: 700, fontSize: '0.875rem', mb: 0.5 }}>Lab Workflow Configuration</Typography>
      <Typography variant="caption" sx={{ color: theme.palette.text.secondary, display: 'block', mb: 2 }}>
        Configure which roles can perform each stage. Assign roles with <strong>Required</strong> checked to include that stage in the workflow. Remove all required roles from a stage to skip it.
      </Typography>

      {/* Workflow Presets — pick a chain and the lab runs on it */}
      <Card variant="outlined" sx={{ borderRadius: 2, mb: 2 }}>
        <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Typography sx={{ fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase', color: theme.palette.text.secondary }}>
              Workflow Presets
            </Typography>
            <Typography variant="caption" sx={{ color: theme.palette.text.disabled }}>
              Select one — the lab runs only on these stages
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {WORKFLOW_PRESETS.map(preset => {
              const isActive = currentPresetId === preset.id;
              return (
                <Box
                  key={preset.id}
                  onClick={() => handleApplyPreset(preset)}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    p: 1,
                    borderRadius: 1.5,
                    cursor: 'pointer',
                    border: '1px solid',
                    borderColor: isActive ? theme.palette.primary.main : theme.palette.divider,
                    bgcolor: isActive ? alpha(theme.palette.primary.main, 0.06) : 'transparent',
                    transition: 'all 0.15s ease',
                    '&:hover': {
                      borderColor: theme.palette.primary.main,
                      bgcolor: alpha(theme.palette.primary.main, 0.04),
                    },
                  }}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                      {isActive
                        ? <CheckCircleIcon sx={{ fontSize: 16, color: 'success.main' }} />
                        : <RadioButtonUncheckedIcon sx={{ fontSize: 16, color: theme.palette.text.disabled }} />}
                      <Typography sx={{ fontWeight: 700, fontSize: '0.75rem' }}>{preset.label}</Typography>
                    </Box>
                    <Box sx={{ mt: 0.5 }}>{renderChain(preset.stages)}</Box>
                  </Box>
                  {applyingPreset === preset.id ? (
                    <CircularProgress size={14} />
                  ) : isActive ? (
                    <Typography variant="caption" sx={{ fontWeight: 700, color: 'success.main', whiteSpace: 'nowrap' }}>Active</Typography>
                  ) : (
                    <Typography variant="caption" sx={{ fontWeight: 700, color: theme.palette.primary.main, whiteSpace: 'nowrap' }}>Apply</Typography>
                  )}
                </Box>
              );
            })}
          </Box>
        </CardContent>
      </Card>

      {/* Workflow Chain Visual */}
      <Card variant="outlined" sx={{ borderRadius: 2, mb: 2 }}>
        <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Typography sx={{ fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase', color: theme.palette.text.secondary, mb: 1 }}>
            Active Workflow
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
            {workflowChain.map((step, i) => {
              const isSkipped = step.includes('(skipped)');
              const isLast = i === workflowChain.length - 1;
              return (
                <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <Chip
                    icon={isSkipped ? <RadioButtonUncheckedIcon sx={{ fontSize: 14 }} /> : <CheckCircleIcon sx={{ fontSize: 14 }} />}
                    label={step}
                    size="small"
                    variant={isSkipped ? 'outlined' : 'filled'}
                    sx={{
                      height: 24,
                      fontSize: '0.65rem',
                      fontWeight: 600,
                      bgcolor: isSkipped ? 'transparent' : undefined,
                      borderColor: isSkipped ? theme.palette.divider : undefined,
                      opacity: isSkipped ? 0.5 : 1,
                      '& .MuiChip-icon': { ml: 0.5 },
                    }}
                  />
                  {!isLast && <ArrowForwardIcon sx={{ fontSize: 14, color: theme.palette.text.disabled }} />}
                </Box>
              );
            })}
          </Box>
        </CardContent>
      </Card>

      {/* Info alert when no stages are configured */}
      {activeStages.length === 0 && (
        <Alert severity="info" sx={{ mb: 1.5, borderRadius: 1.5, fontSize: '0.75rem' }}>
          No stages configured yet. The lab workflow defaults to the full 4-step process. Add roles to customize.
        </Alert>
      )}

      {/* Stage Cards */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {STAGE_ORDER.map(stageKey => {
          const meta = STAGE_META[stageKey];
          const stageData = stages[stageKey];
          const stageRoles = stageData?.roles || [];
          const isActive = activeStages.includes(stageKey);
          return (
            <Card key={stageKey} sx={{
              borderRadius: 2,
              opacity: isActive ? 1 : 0.6,
              transition: 'opacity 0.15s ease',
              borderColor: isActive ? meta.color : theme.palette.divider,
              borderLeft: `3px solid ${isActive ? meta.color : theme.palette.divider}`,
            }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 1.5, py: 1, borderBottom: '1px solid', borderColor: theme.palette.divider }}>
                <Box sx={{ width: 28, height: 28, borderRadius: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: meta.color, color: '#fff' }}>
                  {meta.icon}
                </Box>
                <Typography sx={{ fontWeight: 700, fontSize: '0.8125rem', flex: 1 }}>{meta.label}</Typography>
                <Chip
                  label={isActive ? 'Active' : 'Skipped'}
                  size="small"
                  color={isActive ? 'success' : 'default'}
                  sx={{ height: 18, fontSize: '0.55rem', fontWeight: 700 }}
                />
                <Button size="small" variant="outlined" startIcon={<AddIcon />} onClick={() => openAdd(stageKey)}
                  sx={{ textTransform: 'none', fontSize: '0.6875rem' }}>
                  Add Role
                </Button>
              </Box>
              <CardContent sx={{ p: 1, '&:last-child': { pb: 1 } }}>
                {stageRoles.length === 0 ? (
                  <Typography variant="body2" sx={{ color: theme.palette.text.disabled, py: 1, textAlign: 'center', fontSize: '0.75rem' }}>
                    No roles assigned — this stage will be <strong>skipped</strong> in the workflow
                  </Typography>
                ) : (
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                    {stageRoles.map((sr: any) => (
                      <Chip key={sr.id}
                        label={sr.role?.name || 'Unknown Role'}
                        onDelete={() => handleRemove(sr.id)}
                        onClick={() => handleToggleRequired(sr.id, sr.isRequired)}
                        size="small"
                        variant={sr.isRequired ? 'filled' : 'outlined'}
                        color={sr.isRequired ? 'success' : 'default'}
                        sx={{
                          fontWeight: 600,
                          fontSize: '0.6875rem',
                          cursor: 'pointer',
                          '& .MuiChip-label': {
                            display: 'flex',
                            alignItems: 'center',
                            gap: 0.5,
                          },
                        }}
                      />
                    ))}
                  </Box>
                )}
              </CardContent>
            </Card>
          );
        })}
      </Box>

      <Box sx={{ mt: 1.5 }}>
        <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
          <strong>Tip:</strong> Click a role chip to toggle <em>Required</em> on/off. Only stages with at least one required role are included in the workflow chain. Click the X to remove a role from a stage.
        </Typography>
      </Box>

      {/* Add Role Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="xs" fullWidth
        PaperProps={{ sx: { borderRadius: 3, boxShadow: theme.shadows[10] } }}>
        <DialogTitle sx={{ position: 'relative', textAlign: 'center', pt: 3, pb: 1 }}>
          <IconButton size="small" onClick={() => setDialogOpen(false)}
            sx={{ position: 'absolute', top: 8, right: 8, color: theme.palette.text.secondary }}>
            <CloseIcon fontSize="small" />
          </IconButton>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1 }}>
            <Box sx={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 48, height: 48, borderRadius: '50%',
              bgcolor: (STAGE_META[selectedStage]?.color || '#0D9488') + '14',
            }}>
              <AddIcon sx={{ color: STAGE_META[selectedStage]?.color || '#0D9488', fontSize: 24 }} />
            </Box>
          </Box>
          <Typography variant="h6" fontWeight={600}>
            Add Role to {STAGE_META[selectedStage]?.label}
          </Typography>
        </DialogTitle>
        <DialogContent sx={{ textAlign: 'center', pb: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Role</InputLabel>
              <Select value={selectedRoleId} label="Role" onChange={e => setSelectedRoleId(e.target.value)}>
                {roles.filter(r => !r.isSystem).map(r => (
                  <MenuItem key={r.id} value={r.id}>{r.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControlLabel control={<Switch checked={isRequired} onChange={e => setIsRequired(e.target.checked)} />}
              label="Required stage (stage is part of the active workflow)" />
          </Box>
        </DialogContent>
        <DialogActions sx={{ justifyContent: 'center', pb: 3, px: 3, gap: 1.5 }}>
          <Button variant="outlined" size="large" onClick={() => setDialogOpen(false)}
            sx={{ flex: 1, py: 1.2, borderRadius: 2, fontWeight: 600, color: theme.palette.text.secondary, borderColor: theme.palette.divider }}>
            Cancel
          </Button>
          <Button variant="contained" size="large" onClick={handleAdd} disabled={!selectedRoleId || saving}
            sx={{ flex: 1, py: 1.2, borderRadius: 2, fontWeight: 600 }}>
            {saving ? 'Adding...' : 'Add Role'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Confirm dialog for preset application */}
      <ConfirmDialog
        open={confirmOpen}
        title={confirmTitle}
        message={confirmMessage}
        confirmLabel={confirmLabel}
        cancelLabel="Cancel"
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => { if (confirmAction) confirmAction(); }}
      />

      {/* Confirm dialog for role removal */}
      <ConfirmDialog
        open={removeConfirmOpen}
        title="Remove Role"
        message="Remove this role from the stage?"
        confirmLabel="Remove"
        cancelLabel="Cancel"
        onClose={() => setRemoveConfirmOpen(false)}
        onConfirm={confirmRemove}
      />
    </Box>
  );
}
