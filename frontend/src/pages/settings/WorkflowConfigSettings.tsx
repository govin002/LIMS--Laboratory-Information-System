import { useState, useEffect, useCallback, useMemo } from 'react';
import { useTheme } from '@mui/material/styles';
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
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import CircularProgress from '@mui/material/CircularProgress';
import Tooltip from '@mui/material/Tooltip';
import Alert from '@mui/material/Alert';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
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
    if (!confirm('Remove this role from the stage?')) return;
    try { await workflowConfigApi.remove(id); load(); }
    catch { /* ignore */ }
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
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '0.875rem' }}>
          Add Role to {STAGE_META[selectedStage]?.label}
          <IconButton size="small" onClick={() => setDialogOpen(false)} sx={{ float: 'right' }}><CloseIcon fontSize="small" /></IconButton>
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pt: 1 }}>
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
        <DialogActions>
          <Button size="small" onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button size="small" variant="contained" onClick={handleAdd} disabled={!selectedRoleId || saving}>
            {saving ? 'Adding...' : 'Add'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
