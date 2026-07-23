import Box from '@mui/material/Box';

import type { TemplateElementType } from '../../lib/templateTypes';
import { SIDEBAR_ITEMS } from './constants';

/* ─── Props ──────────────────────────────────────────────────── */

export interface DragPreviewProps {
  type: TemplateElementType;
}

/* ─── Component ──────────────────────────────────────────────── */

export function DragPreview({ type }: DragPreviewProps) {
  const item = SIDEBAR_ITEMS.find(s => s.type === type);

  return (
    <Box
      sx={{
        px: 2,
        py: 1,
        bgcolor: 'primary.main',
        color: '#fff',
        borderRadius: 1,
        boxShadow: 3,
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        fontSize: '0.75rem',
        fontWeight: 600,
        opacity: 0.9,
      }}
    >
      {item?.icon}
      {item?.label}
    </Box>
  );
}
