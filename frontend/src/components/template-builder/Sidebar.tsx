import { useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Collapse from '@mui/material/Collapse';
import TextIcon from '@mui/icons-material/TextFields';
import TableIcon from '@mui/icons-material/TableChart';
import BarcodeIcon from '@mui/icons-material/QrCodeScanner';
import QrIcon from '@mui/icons-material/QrCode2';
import ImageIcon from '@mui/icons-material/Image';
import LineIcon from '@mui/icons-material/HorizontalRule';
import RectangleIcon from '@mui/icons-material/CropSquare';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

import type { TemplateElement, TemplateElementType } from '../../lib/templateTypes';

/* ─── Props ──────────────────────────────────────────────────── */

export interface SidebarDraggableItemProps {
  type: TemplateElementType;
  label: string;
  icon: React.ReactNode;
}

export interface SidebarProps {
  /** Draggable items shown at the top */
  sidebarItems: SidebarDraggableItemProps[];
  /** Elements currently on the canvas (for the layers view) */
  canvasElements: TemplateElement[];
  /** Currently selected element id */
  selectedId: string | null;
  /** Called when user clicks an element in the layers list */
  onSelectElement: (id: string) => void;
  /** Whether to show section grouping (false for sticker) */
  showSections: boolean;
}

/* ─── Helpers ────────────────────────────────────────────────── */

const ELEMENT_ICONS: Record<TemplateElementType, React.ReactNode> = {
  text: <TextIcon sx={{ fontSize: 14 }} />,
  table: <TableIcon sx={{ fontSize: 14 }} />,
  barcode: <BarcodeIcon sx={{ fontSize: 14 }} />,
  qr: <QrIcon sx={{ fontSize: 14 }} />,
  image: <ImageIcon sx={{ fontSize: 14 }} />,
  line: <LineIcon sx={{ fontSize: 14 }} />,
  rectangle: <RectangleIcon sx={{ fontSize: 14 }} />,
};

const SECTION_ORDER = ['header', 'content', 'footer'] as const;
const SECTION_LABELS: Record<string, string> = {
  header: 'Header',
  content: 'Content',
  footer: 'Footer',
};

function getElementLabel(el: TemplateElement): string {
  return el.content || el.dynamicField || el.type;
}

function groupBySection(elements: TemplateElement[]): Map<string, TemplateElement[]> {
  const grouped = new Map<string, TemplateElement[]>();

  // Ordered sections
  for (const s of SECTION_ORDER) {
    const els = elements.filter(e => e.section === s);
    if (els.length) grouped.set(s, els);
  }

  // Unassigned
  const unassigned = elements.filter(e => !e.section || !SECTION_ORDER.includes(e.section as any));
  if (unassigned.length) grouped.set('unassigned', unassigned);

  return grouped;
}

/* ─── Section Group Component ────────────────────────────────── */

function SectionGroup({
  sectionKey,
  label,
  elements,
  selectedId,
  onSelectElement,
}: {
  sectionKey: string;
  label: string;
  elements: TemplateElement[];
  selectedId: string | null;
  onSelectElement: (id: string) => void;
}) {
  const [open, setOpen] = useState(true);

  return (
    <Box sx={{ mb: 0.5 }}>
      {/* Collapse toggle header */}
      <Box
        onClick={() => setOpen(prev => !prev)}
        sx={{
          display: 'flex', alignItems: 'center', gap: 0.25, cursor: 'pointer',
          px: 0.5, py: 0.25, borderRadius: 0.5,
          '&:hover': { bgcolor: 'action.hover' },
          userSelect: 'none',
        }}
      >
        {open ? (
          <ExpandMoreIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
        ) : (
          <ChevronRightIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
        )}
        <Typography variant="caption" sx={{
          fontWeight: 600, fontSize: '0.6rem', textTransform: 'uppercase',
          color: sectionKey === 'unassigned' ? 'text.disabled' : 'primary.main',
          letterSpacing: 0.5,
        }}>
          {label}
        </Typography>
        <Typography variant="caption" sx={{
          fontSize: '0.55rem', color: 'text.disabled', ml: 0.5,
        }}>
          ({elements.length})
        </Typography>
      </Box>

      {/* Element list */}
      <Collapse in={open}>
        {elements.map(el => (
          <Box
            key={el.id}
            onClick={() => onSelectElement(el.id)}
            sx={{
              display: 'flex', alignItems: 'center', gap: 0.75,
              px: 1.25, py: 0.4, ml: 0.5, borderRadius: 0.5,
              cursor: 'pointer',
              bgcolor: selectedId === el.id ? 'action.selected' : 'transparent',
              '&:hover': { bgcolor: selectedId === el.id ? 'action.selected' : 'action.hover' },
              transition: 'background-color 0.12s',
              borderLeft: '2px solid',
              borderColor: selectedId === el.id ? 'primary.main' : 'transparent',
            }}
          >
            <Box sx={{
              color: selectedId === el.id ? 'primary.main' : 'text.secondary',
              display: 'flex', alignItems: 'center', flexShrink: 0,
            }}>
              {ELEMENT_ICONS[el.type] || <TextIcon sx={{ fontSize: 14 }} />}
            </Box>
            <Typography variant="caption" sx={{
              fontSize: '0.65rem', fontWeight: selectedId === el.id ? 600 : 400,
              color: selectedId === el.id ? 'text.primary' : 'text.secondary',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {getElementLabel(el)}
            </Typography>
          </Box>
        ))}
      </Collapse>
    </Box>
  );
}

/* ─── Draggable Item Component ───────────────────────────────── */

export function SidebarDraggableItem({ type, label, icon }: SidebarDraggableItemProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `sidebar-${type}`,
    data: { origin: 'sidebar', elementType: type },
  });

  return (
    <Box
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        px: 1.5,
        py: 1,
        borderRadius: 1,
        cursor: 'grab',
        bgcolor: isDragging ? 'action.selected' : 'transparent',
        '&:hover': { bgcolor: 'action.hover' },
        transition: 'background-color 0.15s',
        userSelect: 'none',
        border: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Box sx={{ color: 'primary.main', display: 'flex', alignItems: 'center' }}>{icon}</Box>
      <Typography variant="body2" sx={{ fontSize: '0.75rem', fontWeight: 500 }}>{label}</Typography>
    </Box>
  );
}

/* ─── Main Sidebar Component ─────────────────────────────────── */

export default function Sidebar({
  sidebarItems,
  canvasElements,
  selectedId,
  onSelectElement,
  showSections,
}: SidebarProps) {
  const grouped = groupBySection(canvasElements);

  return (
    <Box sx={{
      width: 160, flexShrink: 0, borderRight: '1px solid', borderColor: 'divider',
      p: 1, display: 'flex', flexDirection: 'column', gap: 0.5,
      overflow: 'auto',
    }}>
      {/* ── Element Toolbox ─────────────────────────────────── */}
      <Typography variant="caption" sx={{
        fontWeight: 700, textTransform: 'uppercase', color: 'text.secondary',
        fontSize: '0.6rem', mb: 0.25,
      }}>
        Elements
      </Typography>
      {sidebarItems.map(item => (
        <SidebarDraggableItem key={item.type} {...item} />
      ))}

      {/* ── Canvas Layers ───────────────────────────────────── */}
      {canvasElements.length > 0 && (
        <>
          <Box sx={{ height: 1, bgcolor: 'divider', my: 0.75 }} />

          <Typography variant="caption" sx={{
            fontWeight: 700, textTransform: 'uppercase', color: 'text.secondary',
            fontSize: '0.6rem', mb: 0.25,
          }}>
            Canvas Layers
          </Typography>

          {showSections ? (
            <>
              {SECTION_ORDER.map(s => {
                const els = grouped.get(s);
                if (!els) return null;
                return (
                  <SectionGroup
                    key={s}
                    sectionKey={s}
                    label={SECTION_LABELS[s]}
                    elements={els}
                    selectedId={selectedId}
                    onSelectElement={onSelectElement}
                  />
                );
              })}
              {grouped.has('unassigned') && (
                <SectionGroup
                  sectionKey="unassigned"
                  label="Unassigned"
                  elements={grouped.get('unassigned')!}
                  selectedId={selectedId}
                  onSelectElement={onSelectElement}
                />
              )}
            </>
          ) : (
            // Flat list for sticker (no sections)
            canvasElements.map(el => (
              <Box
                key={el.id}
                onClick={() => onSelectElement(el.id)}
                sx={{
                  display: 'flex', alignItems: 'center', gap: 0.75,
                  px: 1, py: 0.4, borderRadius: 0.5, cursor: 'pointer',
                  bgcolor: selectedId === el.id ? 'action.selected' : 'transparent',
                  '&:hover': { bgcolor: selectedId === el.id ? 'action.selected' : 'action.hover' },
                  transition: 'background-color 0.12s',
                  borderLeft: '2px solid',
                  borderColor: selectedId === el.id ? 'primary.main' : 'transparent',
                }}
              >
                <Box sx={{ color: selectedId === el.id ? 'primary.main' : 'text.secondary', display: 'flex' }}>
                  {ELEMENT_ICONS[el.type] || <TextIcon sx={{ fontSize: 14 }} />}
                </Box>
                <Typography variant="caption" sx={{
                  fontSize: '0.65rem',
                  fontWeight: selectedId === el.id ? 600 : 400,
                  color: selectedId === el.id ? 'text.primary' : 'text.secondary',
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}>
                  {getElementLabel(el)}
                </Typography>
              </Box>
            ))
          )}
        </>
      )}
    </Box>
  );
}
