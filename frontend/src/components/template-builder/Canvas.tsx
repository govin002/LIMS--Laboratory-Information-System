import { useRef, useEffect } from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Chip from '@mui/material/Chip';
import Tooltip from '@mui/material/Tooltip';
import IconButton from '@mui/material/IconButton';
import DeleteIcon from '@mui/icons-material/Delete';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';

import type { TemplateElement } from '../../lib/templateTypes';
import { mmToPx } from '../../lib/templateTypes';
import { SCALE } from './constants';
import type { GuideLine } from './smartGuides';
import BarcodeRenderer from '../BarcodeRenderer';

/* ═══════════════════════════════════════════════════════════════
   Resize Handle (internal — tightly coupled to CanvasElement)
   ═══════════════════════════════════════════════════════════════ */

type HandlePosition = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

function ResizeHandle({
  position,
  elementId,
  onResize,
  element,
}: {
  position: HandlePosition;
  elementId: string;
  onResize: (id: string, w: number, h: number, x?: number, y?: number) => void;
  element: TemplateElement;
}) {
  const handleRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef({ x: element.x, y: element.y, w: element.width, h: element.height });
  const dragRef = useRef({ startX: 0, startY: 0, startW: 0, startH: 0, startElX: 0, startElY: 0 });
  dimRef.current = { x: element.x, y: element.y, w: element.width, h: element.height };

  const isCorner = position.length === 2;

  const getPosition = (): React.CSSProperties => {
    const size = 8;
    const half = size / 2;
    const base: React.CSSProperties = {
      width: isCorner ? size : size,
      height: isCorner ? size : size,
      position: 'absolute',
      zIndex: 20,
    };
    if (position.includes('n')) base.top = -half;
    else if (position.includes('s')) base.bottom = -half;
    else base.top = `calc(50% - ${half}px)`;

    if (position.includes('w')) base.left = -half;
    else if (position.includes('e')) base.right = -half;
    else base.left = `calc(50% - ${half}px)`;

    return base;
  };

  const cursorMap: Record<HandlePosition, string> = {
    n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize',
    ne: 'nesw-resize', sw: 'nesw-resize', nw: 'nwse-resize', se: 'nwse-resize',
  };

  useEffect(() => {
    const el = handleRef.current;
    if (!el) return;

    const onPointerDown = (e: PointerEvent) => {
      e.stopPropagation();
      e.preventDefault();
      const d = dimRef.current;
      const dr = dragRef.current;
      dr.startX = e.clientX;
      dr.startY = e.clientY;
      dr.startW = d.w;
      dr.startH = d.h;
      dr.startElX = d.x;
      dr.startElY = d.y;
      el.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!el.hasPointerCapture(e.pointerId)) return;
      const dr = dragRef.current;
      const dx = (e.clientX - dr.startX) / SCALE;
      const dy = (e.clientY - dr.startY) / SCALE;
      let newW = dr.startW;
      let newH = dr.startH;
      let newX = dr.startElX;
      let newY = dr.startElY;

      if (position.includes('e')) newW = Math.max(10, dr.startW + dx);
      if (position.includes('w')) { newW = Math.max(10, dr.startW - dx); newX = dr.startElX + (dr.startW - newW); }
      if (position.includes('s')) newH = Math.max(10, dr.startH + dy);
      if (position.includes('n')) { newH = Math.max(10, dr.startH - dy); newY = dr.startElY + (dr.startH - newH); }

      onResize(
        elementId,
        Math.round(newW * 10) / 10,
        Math.round(newH * 10) / 10,
        newX !== dr.startElX ? Math.round(newX * 10) / 10 : undefined,
        newY !== dr.startElY ? Math.round(newY * 10) / 10 : undefined,
      );
    };

    const onPointerUp = (e: PointerEvent) => {
      if (el.hasPointerCapture(e.pointerId)) {
        el.releasePointerCapture(e.pointerId);
      }
    };

    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [elementId, onResize, position]);

  return (
    <Box
      ref={handleRef}
      sx={{
        ...getPosition(),
        bgcolor: '#0D9488',
        border: '1.5px solid #fff',
        borderRadius: '50%',
        cursor: cursorMap[position],
        touchAction: 'none',
        '&:hover': { transform: 'scale(1.3)', bgcolor: '#0F766E' },
        transition: 'transform 0.1s',
        boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
      }}
    />
  );
}

/* ═══════════════════════════════════════════════════════════════
   Canvas Element (draggable on canvas)
   ═══════════════════════════════════════════════════════════════ */

export interface CanvasElementProps {
  element: TemplateElement;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onResize: (id: string, w: number, h: number, x?: number, y?: number) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
}

export function CanvasElement({
  element,
  isSelected,
  onSelect,
  onResize,
  onDelete,
  onDuplicate,
}: CanvasElementProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: element.id,
    data: { origin: 'canvas', element },
  });

  const style: React.CSSProperties = {
    position: 'absolute',
    left: mmToPx(element.x, SCALE),
    top: mmToPx(element.y, SCALE),
    width: mmToPx(element.width, SCALE),
    height: mmToPx(element.height, SCALE),
    cursor: isDragging ? 'grabbing' : 'grab',
    opacity: isDragging ? 0.6 : 1,
    transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined,
    transition: isDragging ? 'none' : undefined,
    zIndex: isSelected ? 10 : 1,
    outline: isSelected ? '2px solid #0D9488' : '1px dashed transparent',
    outlineOffset: 1,
    borderRadius: element.borderRadius ?? 2,
    touchAction: 'none',
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    onSelect(element.id);
  };

  /* ── Render element content based on type ──────────────── */
  const renderContent = () => {
    const fmt = element.formatting;

    switch (element.type) {
      case 'text':
        return (
          <Typography
            sx={{
              fontSize: fmt?.fontSize ? `${fmt.fontSize}pt` : '10pt',
              fontWeight: fmt?.fontWeight || 'normal',
              fontStyle: fmt?.fontStyle || 'normal',
              textDecoration: fmt?.textDecoration || 'none',
              textAlign: fmt?.textAlign || 'left',
              color: fmt?.color || '#000000',
              fontFamily: fmt?.fontFamily || 'Arial',
              lineHeight: 1.2,
              overflow: 'hidden',
              wordBreak: 'break-word',
              width: '100%',
              height: '100%',
            }}
          >
            {element.content || element.dynamicField || 'Text'}
          </Typography>
        );

      case 'barcode': {
        const elementW = mmToPx(element.width, SCALE);
        const elementH = mmToPx(element.height, SCALE);
        return (
          <BarcodeRenderer
            value={element.content || element.dynamicField || '123456'}
            format={element.barcodeFormat || 'CODE128'}
            widthPx={elementW}
            heightPx={elementH}
            formatting={element.formatting}
          />
        );
      }

      case 'qr':
        return (
          <Box sx={{ width: '100%', height: '100%', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '1px', bgcolor: '#fff', p: 0.5, borderRadius: 1 }}>
            {Array.from({ length: 25 }).map((_, i) => (
              <Box key={i} sx={{ bgcolor: [0, 1, 2, 3, 4, 5, 9, 10, 14, 15, 19, 20, 21, 22, 23, 24].includes(i) ? '#1e293b' : '#fff', borderRadius: '1px' }} />
            ))}
          </Box>
        );

      case 'table':
        return (
          <Box sx={{ width: '100%', height: '100%', overflow: 'hidden', fontSize: '6px' }}>
            <Box sx={{ display: 'flex', bgcolor: '#0D9488', color: '#fff', fontWeight: 700 }}>
              {(element.columns || []).map((col, i) => (
                <Box key={i} sx={{ width: col.width, px: 0.5, py: 0.3, textAlign: col.align || 'left' }}>{col.header}</Box>
              ))}
            </Box>
            <Box sx={{ display: 'flex', borderBottom: '1px solid #e2e8f0' }}>
              {(element.columns || []).map((col, i) => (
                <Box key={i} sx={{ width: col.width, px: 0.5, py: 0.3, textAlign: col.align || 'left', color: '#64748b' }}>
                  {i === 0 ? '1' : i === 1 ? 'Sample Data' : '100'}
                </Box>
              ))}
            </Box>
          </Box>
        );

      case 'image':
        return (
          <Box sx={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: '#f1f5f9', borderRadius: 1, color: '#94a3b8', fontSize: '8px', flexDirection: 'column', gap: 0.25 }}>
            {element.imageSrc
              ? <Box component="img" src={element.imageSrc} sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
              : <Typography sx={{ fontSize: '7px', color: '#94a3b8', fontWeight: 600 }}>{element.dynamicField || 'Image'}</Typography>}
          </Box>
        );

      case 'line':
        return <Box sx={{ width: '100%', height: '100%', bgcolor: element.backgroundColor || '#000000', borderRadius: 1 }} />;

      case 'rectangle':
        return (
          <Box sx={{
            width: '100%', height: '100%',
            bgcolor: element.backgroundColor || '#F0FDFA',
            border: element.borderWidth ? `${element.borderWidth}px solid ${element.borderColor || '#CCFBF1'}` : 'none',
            borderRadius: element.borderRadius ?? 2,
          }} />
        );

      default:
        return <Typography sx={{ fontSize: '8px' }}>{element.content}</Typography>;
    }
  };

  return (
    <Box
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      style={style}
      onPointerDown={handlePointerDown}
      sx={{
        overflow: 'hidden',
        bgcolor: element.type === 'text' ? 'transparent' : undefined,
        '&:hover': { outline: isSelected ? '2px solid #0D9488' : '1px dashed #94a3b8' },
      }}
    >
      {renderContent()}

      {/* ── Resize handles (shown when selected) ─────────── */}
      {isSelected && (
        <>
          <ResizeHandle position="se" elementId={element.id} onResize={onResize} element={element} />
          <ResizeHandle position="sw" elementId={element.id} onResize={onResize} element={element} />
          <ResizeHandle position="ne" elementId={element.id} onResize={onResize} element={element} />
          <ResizeHandle position="nw" elementId={element.id} onResize={onResize} element={element} />
          <ResizeHandle position="n" elementId={element.id} onResize={onResize} element={element} />
          <ResizeHandle position="s" elementId={element.id} onResize={onResize} element={element} />
          <ResizeHandle position="e" elementId={element.id} onResize={onResize} element={element} />
          <ResizeHandle position="w" elementId={element.id} onResize={onResize} element={element} />

          {/* Delete / Duplicate buttons */}
          <Box sx={{
            position: 'absolute', top: -28, right: 0, display: 'flex', gap: 0.25,
            opacity: 0, transition: 'opacity 0.15s',
            '.MuiBox-root:hover &': { opacity: 1 },
          }}>
            <Tooltip title="Duplicate">
              <IconButton size="small" onPointerDown={(e) => { e.stopPropagation(); }} onClick={() => onDuplicate(element.id)}
                sx={{ bgcolor: 'background.paper', boxShadow: 1, width: 22, height: 22, '&:hover': { bgcolor: 'grey.100' } }}>
                <ContentCopyIcon sx={{ fontSize: 12 }} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Delete">
              <IconButton size="small" color="error" onPointerDown={(e) => { e.stopPropagation(); }} onClick={() => onDelete(element.id)}
                sx={{ bgcolor: 'background.paper', boxShadow: 1, width: 22, height: 22, '&:hover': { bgcolor: 'error.50' } }}>
                <DeleteIcon sx={{ fontSize: 12 }} />
              </IconButton>
            </Tooltip>
          </Box>
        </>
      )}

      {/* Element type badge */}
      {!isSelected && (
        <Chip label={element.type} size="small" sx={{
          position: 'absolute', top: 1, left: 1, height: 14, fontSize: '6px', opacity: 0.4,
          '& .MuiChip-label': { px: 0.5 },
        }} />
      )}
    </Box>
  );
}

/* ═══════════════════════════════════════════════════════════════
   Canvas Drop Zone
   ═══════════════════════════════════════════════════════════════ */

/* ═══════════════════════════════════════════════════════════════
   Guide Line Overlay
   ═══════════════════════════════════════════════════════════════ */

function GuideLineOverlay({ guides, canvasPxW, canvasPxH }: {
  guides: GuideLine[];
  canvasPxW: number;
  canvasPxH: number;
}) {
  if (!guides.length) return null;

  return (
    <>
      {guides.map(guide => (
        <Box
          key={guide.id}
          sx={{
            position: 'absolute',
            zIndex: 100,
            pointerEvents: 'none',
            transition: 'opacity 0.1s',
            ...(guide.orientation === 'vertical'
              ? {
                  left: mmToPx(guide.position, SCALE) - 0.5,
                  top: 0,
                  width: '1px',
                  height: canvasPxH,
                }
              : {
                  top: mmToPx(guide.position, SCALE) - 0.5,
                  left: 0,
                  height: '1px',
                  width: canvasPxW,
                }
            ),
            bgcolor: '#0D9488',
            opacity: 0.85,
            boxShadow: '0 0 4px rgba(13, 148, 136, 0.4)',
          }}
        />
      ))}
    </>
  );
}

/* ═══════════════════════════════════════════════════════════════
   Section Zone (a labeled droppable band on the page)
   ═══════════════════════════════════════════════════════════════ */

export interface SectionZoneProps {
  sectionId: string;
  label: string;
  topPx: number;
  heightPx: number;
  leftPx: number;
  widthPx: number;
  bgColor: string;
  isDark: boolean;
}

export function SectionZone({ sectionId, label, topPx, heightPx, leftPx, widthPx, bgColor, isDark }: SectionZoneProps) {
  const { setNodeRef, isOver } = useDroppable({ id: sectionId });

  return (
    <Box
      ref={setNodeRef}
      sx={{
        position: 'absolute',
        left: leftPx,
        top: topPx,
        width: widthPx,
        height: heightPx,
        zIndex: 0,
        bgcolor: isOver ? 'rgba(13, 148, 136, 0.06)' : bgColor,
        outline: isOver ? '2px dashed #0D9488' : 'none',
        outlineOffset: -1,
        transition: 'background-color 0.15s, outline 0.15s',
        pointerEvents: 'auto',
        '&::before': {
          content: `"${label}"`,
          position: 'absolute',
          left: 4,
          top: 2,
          fontSize: 6,
          fontWeight: 700,
          letterSpacing: 0.5,
          textTransform: 'uppercase',
          color: isDark ? '#334155' : '#CBD5E1',
          opacity: 0.7,
          pointerEvents: 'none',
          fontFamily: 'monospace',
        },
      }}
    />
  );
}

/* ═══════════════════════════════════════════════════════════════
   Canvas Drop Zone (page container with section zones)
   ═══════════════════════════════════════════════════════════════ */

export interface CanvasDropZoneProps {
  id: string;
  width: number;
  height: number;
  zoom: number;
  isDark: boolean;
  children: React.ReactNode;
  guideLines?: GuideLine[];
  showSections?: boolean;
  pageMmH?: number;
}

export function CanvasDropZone({ id, width, height, zoom, isDark, children, guideLines = [], showSections, pageMmH }: CanvasDropZoneProps) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <Box
      ref={setNodeRef}
      sx={{
        width: width,
        height: height,
        position: 'relative',
        bgcolor: '#FFFFFF',
        boxShadow: '0 4px 24px rgba(0,0,0,0.12), 0 1px 4px rgba(0,0,0,0.08)',
        borderRadius: 1,
        overflow: 'hidden',
        outline: isOver ? '3px solid #0D9488' : '1px solid',
        outlineColor: isOver ? '#0D9488' : (isDark ? '#475569' : '#CBD5E1'),
        outlineOffset: isOver ? -3 : -1,
        transition: 'outline 0.15s, outline-offset 0.15s',
        transform: `scale(${zoom})`,
        transformOrigin: 'top left',
        flexShrink: 0,
      }}
    >
      {/* Grid pattern */}
      <Box sx={{
        position: 'absolute', inset: 0, opacity: 0.3,
        backgroundImage: `
          linear-gradient(rgba(0,0,0,0.05) 1px, transparent 1px),
          linear-gradient(90deg, rgba(0,0,0,0.05) 1px, transparent 1px)
        `,
        backgroundSize: `${SCALE * 5}px ${SCALE * 5}px`,
        pointerEvents: 'none',
      }} />

      {/* Section zones (visual + droppable) */}
      {showSections && pageMmH && (
        <>
          <SectionZone
            sectionId="section-header"
            label="HEADER"
            topPx={0}
            heightPx={mmToPx(60, SCALE)}
            leftPx={mmToPx(10, SCALE)}
            widthPx={width - mmToPx(20, SCALE)}
            bgColor="rgba(13, 148, 136, 0.03)"
            isDark={isDark}
          />
          <SectionZone
            sectionId="section-content"
            label="CONTENT"
            topPx={mmToPx(60, SCALE)}
            heightPx={Math.max(mmToPx(10, SCALE), height - mmToPx(60 + (pageMmH > 250 ? 87 : 30), SCALE))}
            leftPx={mmToPx(10, SCALE)}
            widthPx={width - mmToPx(20, SCALE)}
            bgColor="transparent"
            isDark={isDark}
          />
          {/* Footer zone: for A4 (~297mm) starts at 210mm (87mm from bottom), height: 77mm (ends at 287mm, 10mm margin) */}
          <SectionZone
            sectionId="section-footer"
            label="FOOTER"
            topPx={mmToPx(pageMmH - (pageMmH > 250 ? 87 : 30), SCALE)}
            heightPx={mmToPx(pageMmH > 250 ? 77 : 20, SCALE)}
            leftPx={mmToPx(10, SCALE)}
            widthPx={width - mmToPx(20, SCALE)}
            bgColor="rgba(13, 148, 136, 0.03)"
            isDark={isDark}
          />
        </>
      )}

      {/* Margins hint */}
      <Box sx={{
        position: 'absolute',
        left: mmToPx(10, SCALE), top: mmToPx(10, SCALE),
        right: mmToPx(10, SCALE), bottom: mmToPx(10, SCALE),
        border: '1px dashed rgba(0,0,0,0.08)', borderRadius: 1,
        pointerEvents: 'none',
      }} />

      {children}

      {/* Smart alignment guide lines overlay */}
      <GuideLineOverlay guides={guideLines} canvasPxW={width} canvasPxH={height} />
    </Box>
  );
}
