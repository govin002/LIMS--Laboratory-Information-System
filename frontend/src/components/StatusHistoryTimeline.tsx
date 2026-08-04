import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import { formatShortDate } from '../lib/utils';

/**
 * Status-to-display config copied inline (no dependency on ResultVerificationPage's STATUS_CONFIG)
 * so this component is self-contained and reusable anywhere.
 */
const STATUS_DISPLAY: Record<string, { label: string; dot: string }> = {
  pending:        { label: 'Pending',           dot: '#F59E0B' },
  collected:      { label: 'Sample Collected',   dot: '#3B82F6' },
  result_entered: { label: 'Findings Entered',   dot: '#22C55E' },
  completed:      { label: 'Findings Entered',   dot: '#22C55E' },
  verified:       { label: 'Verified',           dot: '#14B8A6' },
  authorized:     { label: 'Authorized',         dot: '#8B5CF6' },
  dispatched:     { label: 'Dispatched',         dot: '#64748B' },
  cancelled:      { label: 'Cancelled',          dot: '#8B5CF6' },
};

export interface StatusHistoryItem {
  fromStatus?: string | null;
  toStatus: string;
  changedBy?: string | null;
  createdAt?: string | null;
  reason?: string | null;
}

interface StatusHistoryTimelineProps {
  /** The ordered list of status transitions (newest last). */
  history: StatusHistoryItem[];
  /**
   * Visual variant:
   * - 'floating' — hardcoded light colors, smaller sizing (for the preview overlay panel)
   * - 'inline'   — theme-aware colors, slightly larger (for the edit dialog sidebar)
   */
  variant?: 'floating' | 'inline';
}

/**
 * A self-contained vertical timeline showing status transitions.
 * Each entry displays: a colored dot, the user who performed the action,
 * the date, and the transition label (e.g. "Pending → Verified").
 */
export default function StatusHistoryTimeline({
  history,
  variant = 'inline',
}: StatusHistoryTimelineProps) {
  const theme = useTheme();
  const isInline = variant === 'inline';

  return (
    <Box sx={{ position: 'relative', pl: isInline ? 2.5 : 2 }}>
      {/* Vertical connecting line */}
      <Box sx={{
        position: 'absolute',
        left: isInline ? 6 : 4,
        top: isInline ? 8 : 6,
        bottom: isInline ? 8 : 6,
        width: 2,
        bgcolor: isInline ? theme.palette.divider : '#E2E8F0',
      }} />

      {history.map((h: StatusHistoryItem, i: number) => {
        const toCfg = STATUS_DISPLAY[h.toStatus] || { dot: '#64748B', label: h.toStatus };
        const fromLabel = h.fromStatus
          ? (STATUS_DISPLAY[h.fromStatus]?.label || h.fromStatus)
          : null;
        const dotSize = isInline ? 12 : 10;
        const fontSize = isInline ? '0.6875rem' : '0.625rem';
        const secFontSize = isInline ? '0.6875rem' : '0.625rem';

        return (
          <Box
            key={i}
            sx={{
              position: 'relative',
              pb: isInline ? 1.5 : 1,
              '&:last-child': { pb: 0 },
            }}
          >
            {/* Timeline dot */}
            <Box sx={{
              position: 'absolute',
              left: isInline ? -22 : -17,
              top: 4,
              width: dotSize,
              height: dotSize,
              borderRadius: '50%',
              bgcolor: toCfg.dot,
              border: '2px solid',
              borderColor: isInline ? theme.palette.background.paper : '#FFFFFF',
              zIndex: 1,
            }} />

            {/* User + date */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <Typography sx={{
                fontSize, fontWeight: 600,
                color: isInline ? theme.palette.text.primary : '#1E293B',
              }}>
                {h.changedBy || 'System'}
              </Typography>
              <Typography sx={{
                fontSize: secFontSize,
                color: isInline ? theme.palette.text.disabled : '#94A3B8',
              }}>
                {h.createdAt ? formatShortDate(h.createdAt) : ''}
              </Typography>
            </Box>

            {/* Transition label */}
            <Typography sx={{
              fontSize: secFontSize,
              color: isInline ? theme.palette.text.secondary : '#64748B',
            }}>
              {fromLabel ? `${fromLabel} → ${toCfg.label}` : toCfg.label}
              {h.reason ? ` — ${h.reason}` : ''}
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
}
