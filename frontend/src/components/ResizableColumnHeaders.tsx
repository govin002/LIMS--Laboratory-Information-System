import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';

export interface ColumnHeader {
  key: string;
  label: string;
}

interface ResizableColumnHeadersProps {
  /** Ordered list of visible column headers */
  headers: ColumnHeader[];
  /** CSS grid-template-columns string (e.g. "200px 110px 160px…") */
  colWidthsCss: string;
  /** Called when the user starts dragging a column resize handle */
  onStartResize: (col: string, e: React.MouseEvent) => void;
  /** Gap between grid columns (MUI spacing unit, default 1 = 8px) */
  gap?: number;
  /** Horizontal padding of the header row (MUI spacing unit). Match the data
      row padding so header and body columns line up exactly. */
  px?: number;
  /** Horizontal padding inside each header cell (MUI spacing unit). Match the
      data cell padding so the label sits at the same offset as the value. */
  cellPx?: number;
  /** Keep the header pinned to the top of the scroll container. */
  sticky?: boolean;
}

/**
 * Renders a single row of column headers with draggable resize handles
 * between each column. The handles are visible vertical bars that respond
 * to hover and drag interactions.
 *
 * Should be followed by a <Divider /> and the parameter data rows.
 */
export function ResizableColumnHeaders({
  headers,
  colWidthsCss,
  onStartResize,
  gap = 1,
  px = 0,
  cellPx = 0,
  sticky = false,
}: ResizableColumnHeadersProps) {
  const theme = useTheme();

  return (
    <Box sx={{
      display: 'grid', gridTemplateColumns: colWidthsCss, gap, px,
      mb: sticky ? 0 : 0.5,
      position: sticky ? 'sticky' : 'relative',
      top: sticky ? 0 : undefined,
      zIndex: sticky ? 2 : undefined,
      bgcolor: sticky ? theme.palette.background.paper : undefined,
      borderBottom: sticky ? '1.5px solid' : undefined,
      borderBottomColor: sticky ? theme.palette.primary.main : undefined,
    }}>
      {headers.map((h, hi) => (
        <Box key={h.key} sx={{ position: 'relative', display: 'flex', alignItems: 'center', px: cellPx, minWidth: 0 }}>
          <Typography variant="caption" sx={{
            fontWeight: 600, color: theme.palette.text.secondary, fontSize: '0.625rem',
            textTransform: 'uppercase', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden',
            minWidth: 0,
          }}>
            {h.label}
          </Typography>
          {hi < headers.length - 1 && (
            <Box
              onMouseDown={(e) => onStartResize(h.key, e)}
              sx={{
                position: 'absolute', right: -4, top: 0, bottom: 0,
                width: 4, cursor: 'col-resize', zIndex: 2,
                bgcolor: theme.palette.divider, borderRadius: 0.75,
                transition: 'background-color 0.15s ease, width 0.15s ease',
                '&:hover': { bgcolor: theme.palette.primary.main, width: 7 },
                '&:active': { bgcolor: theme.palette.primary.dark, width: 7 },
                userSelect: 'none',
              }}
            />
          )}
        </Box>
      ))}
    </Box>
  );
}
