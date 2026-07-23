import { useState, useCallback, useEffect } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
} from '@dnd-kit/core';
import type { DragStartEvent, DragEndEvent, DragMoveEvent } from '@dnd-kit/core';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import Divider from '@mui/material/Divider';
import { useTheme } from '@mui/material/styles';
import UndoIcon from '@mui/icons-material/Undo';
import RedoIcon from '@mui/icons-material/Redo';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import GridOnIcon from '@mui/icons-material/GridOn';
import GridOffIcon from '@mui/icons-material/GridOff';

import type {
  TemplateElement,
  TemplateContent,
  TemplateElementType,
} from '../lib/templateTypes';
import {
  PAGE_SIZES,
  mmToPx,
  createDefaultElement,
  generateId,
} from '../lib/templateTypes';
import { DEFAULT_INVOICE_TEMPLATE } from './InvoicePreviewRenderer';
import { DEFAULT_REPORT_TEMPLATE } from './ReportPreview';
import { DEFAULT_STICKER_TEMPLATE } from './StickerPreview';

import { SCALE, SIDEBAR_ITEMS } from './template-builder/constants';
import type { GuideLine } from './template-builder/smartGuides';
import { computeSmartGuides, computeSnappedPosition, DEFAULT_GRID_SIZE } from './template-builder/smartGuides';
import Sidebar from './template-builder/Sidebar';
import { CanvasElement, CanvasDropZone } from './template-builder/Canvas';
import { PropertiesPanel } from './template-builder/PropertiesPanel';
import { DragPreview } from './template-builder/DragPreview';

/* ═══════════════════════════════════════════════════════════════
   Props
   ═══════════════════════════════════════════════════════════════ */

export interface TemplateBuilderProps {
  /** Current template content */
  value?: TemplateContent;
  /** Called whenever the template changes */
  onChange: (content: TemplateContent) => void;
  /** Template type to determine available dynamic fields */
  templateType?: 'bill' | 'sticker' | 'report';
  /** Whether to show save button inline */
  showSave?: boolean;
  onSave?: () => void;
  saving?: boolean;
}

/* ═══════════════════════════════════════════════════════════════
   Default Template Factory
   ═══════════════════════════════════════════════════════════════ */

export function createDefaultTemplate(type: string = 'report'): TemplateContent {
  switch (type) {
    case 'bill':
      return JSON.parse(JSON.stringify(DEFAULT_INVOICE_TEMPLATE));
    case 'sticker':
      return JSON.parse(JSON.stringify(DEFAULT_STICKER_TEMPLATE));
    case 'report':
    default:
      return JSON.parse(JSON.stringify(DEFAULT_REPORT_TEMPLATE));
  }
}

/* ═══════════════════════════════════════════════════════════════
   Main TemplateBuilder Component
   ═══════════════════════════════════════════════════════════════ */

export default function TemplateBuilder({
  value,
  onChange,
  templateType = 'report',
  showSave = false,
  onSave,
  saving = false,
}: TemplateBuilderProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  // Template state
  const [template, setTemplate] = useState<TemplateContent>(() => value || createDefaultTemplate(templateType));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [snapToGridEnabled, setSnapToGridEnabled] = useState(true);
  const [guideLines, setGuideLines] = useState<GuideLine[]>([]);

  // Undo/redo stacks
  const [history, setHistory] = useState<TemplateContent[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // Sync from external value
  useEffect(() => {
    if (value && JSON.stringify(value) !== JSON.stringify(template)) {
      setTemplate(value);
    }
  }, [value]);

  // Notify parent of changes
  const notifyChange = useCallback((newTemplate: TemplateContent) => {
    setTemplate(newTemplate);
    onChange(newTemplate);
  }, [onChange]);

  // Push to undo history
  const pushHistory = useCallback((tpl: TemplateContent) => {
    setHistory(prev => {
      const next = prev.slice(0, historyIndex + 1);
      next.push(JSON.parse(JSON.stringify(tpl)));
      if (next.length > 50) next.shift();
      return next;
    });
    setHistoryIndex(prev => Math.min(prev + 1, 49));
  }, [historyIndex]);

  // Undo / Redo
  const undo = useCallback(() => {
    if (historyIndex < 0 || !history.length) return;
    const newIdx = historyIndex - 1;
    if (newIdx < 0) return;
    const tpl = history[newIdx];
    setTemplate(tpl);
    onChange(tpl);
    setHistoryIndex(newIdx);
  }, [history, historyIndex, onChange]);

  const redo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const newIdx = historyIndex + 1;
    const tpl = history[newIdx];
    setTemplate(tpl);
    onChange(tpl);
    setHistoryIndex(newIdx);
  }, [history, historyIndex, onChange]);

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  // ── Handlers ─────────────────────────────────────────────

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveDragId(event.active.id as string);
  }, []);

  const handleDragCancel = useCallback(() => {
    setActiveDragId(null);
    setGuideLines([]);
  }, []);

  const handleDragMove = useCallback((event: DragMoveEvent) => {
    const { active, delta } = event;
    const activeData = active.data.current;

    if (activeData?.origin !== 'canvas') {
      setGuideLines([]);
      setActiveDragCorrection({ dx: 0, dy: 0 });
      return;
    }

    const element = activeData.element as TemplateElement;
    if (!element) return;

    const rawDx = delta.x / SCALE;
    const rawDy = delta.y / SCALE;

    const currentElement: TemplateElement = {
      ...element,
      x: element.x + rawDx,
      y: element.y + rawDy,
    };

    const { guides, correction } = computeSmartGuides(
      element.id,
      currentElement,
      template.elements,
    );

    setGuideLines(guides);
  }, [template.elements]);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragId(null);
    setGuideLines([]);

    if (!over) return;
    const activeData = active.data.current;

    // Determine which section the element was dropped into
    const overId = over.id as string;
    const targetSection = overId.startsWith('section-')
      ? (overId.replace('section-', '') as 'header' | 'content' | 'footer')
      : undefined;

    if (activeData?.origin === 'sidebar') {
      const elementType = activeData.elementType as TemplateElementType;
      const offsetX = event.delta.x / SCALE;
      const offsetY = event.delta.y / SCALE;

      const newEl = createDefaultElement(
        elementType,
        Math.max(0, Math.round(offsetX * 10) / 10),
        Math.max(0, Math.round(offsetY * 10) / 10),
      );

      // Assign section based on which zone was targeted
      if (targetSection && templateType !== 'sticker') {
        newEl.section = targetSection;
      }

      pushHistory(template);
      const newTemplate = { ...template, elements: [...template.elements, newEl] };
      notifyChange(newTemplate);
      setSelectedId(newEl.id);
    } else if (activeData?.origin === 'canvas') {
      const elementId = active.id as string;
      const element = template.elements.find(el => el.id === elementId);
      if (!element) return;

      const rawDx = event.delta.x / SCALE;
      const rawDy = event.delta.y / SCALE;

      // Apply smart guide + grid snapping
      const snapped = computeSnappedPosition(
        element.x,
        element.y,
        rawDx,
        rawDy,
        element,
        template.elements,
        snapToGridEnabled,
        DEFAULT_GRID_SIZE,
      );

      if (snapped.dx === 0 && snapped.dy === 0) return;

      pushHistory(template);
      const newElements = template.elements.map(el =>
        el.id === elementId
          ? { ...el, x: snapped.x, y: snapped.y, section: targetSection || el.section }
          : el
      );
      notifyChange({ ...template, elements: newElements });
    }
  }, [template, pushHistory, notifyChange, snapToGridEnabled]);

  // Element operations
  const selectElement = useCallback((id: string | null) => {
    setSelectedId(prev => prev === id ? id : id);
  }, []);

  const updateElement = useCallback((id: string, updates: Partial<TemplateElement>) => {
    const newElements = template.elements.map(el =>
      el.id === id ? { ...el, ...updates } : el
    );
    notifyChange({ ...template, elements: newElements });
  }, [template, notifyChange]);

  const deleteElement = useCallback((id: string) => {
    pushHistory(template);
    const newElements = template.elements.filter(el => el.id !== id);
    notifyChange({ ...template, elements: newElements });
    if (selectedId === id) setSelectedId(null);
  }, [template, selectedId, pushHistory, notifyChange]);

  const duplicateElement = useCallback((id: string) => {
    const el = template.elements.find(e => e.id === id);
    if (!el) return;
    const newEl = { ...el, id: generateId(), x: el.x + 5, y: el.y + 5 };
    pushHistory(template);
    const newElements = [...template.elements, newEl];
    notifyChange({ ...template, elements: newElements });
    setSelectedId(newEl.id);
  }, [template, pushHistory, notifyChange]);

  const resizeElement = useCallback((id: string, w: number, h: number, x?: number, y?: number) => {
    setTemplate(prev => {
      const nextElements = prev.elements.map(el =>
        el.id === id
          ? { ...el, width: w, height: h, ...(x !== undefined ? { x } : {}), ...(y !== undefined ? { y } : {}) }
          : el
      );
      const next = { ...prev, elements: nextElements };
      onChange(next);
      return next;
    });
  }, [onChange]);

  const changePageSize = useCallback((sizeKey: string) => {
    const size = PAGE_SIZES[sizeKey];
    if (!size) return;
    pushHistory(template);
    notifyChange({ ...template, pageSize: { ...size } });
  }, [template, pushHistory, notifyChange]);

  const selectedElement = template.elements.find(el => el.id === selectedId) || null;
  const canvasW = mmToPx(template.pageSize.width, SCALE);
  const canvasH = mmToPx(template.pageSize.height, SCALE);

  const activeSidebarType = activeDragId?.startsWith('sidebar-')
    ? (activeDragId.replace('sidebar-', '') as TemplateElementType)
    : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <Box sx={{
        display: 'flex', flexDirection: 'column', height: '100%', minHeight: 500,
        border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden',
        bgcolor: 'background.paper',
      }}>
        {/* ═══════════════ Toolbar ════════════════════════════════ */}
        <Box sx={{
          display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.75,
          borderBottom: '1px solid', borderColor: 'divider',
          bgcolor: isDark ? '#1E293B' : '#F8FAFC', flexWrap: 'wrap',
        }}>
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <Select
              value={Object.entries(PAGE_SIZES).find(([, v]) =>
                v.width === template.pageSize.width && v.height === template.pageSize.height
              )?.[0] || 'A4'}
              onChange={e => changePageSize(e.target.value)}
              sx={{ fontSize: '0.75rem', '& .MuiSelect-select': { py: 0.5 } }}
            >
              {Object.entries(PAGE_SIZES).map(([key, size]) => (
                <MenuItem key={key} value={key} sx={{ fontSize: '0.75rem' }}>{size.label}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <Box sx={{ flex: 1 }} />

          <Tooltip title="Undo"><span>
            <IconButton size="small" onClick={undo} disabled={historyIndex < 0}>
              <UndoIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </span></Tooltip>
          <Tooltip title="Redo"><span>
            <IconButton size="small" onClick={redo} disabled={historyIndex >= history.length - 1}>
              <RedoIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </span></Tooltip>

          <Divider orientation="vertical" flexItem />

          <Tooltip title="Zoom Out">
            <IconButton size="small" onClick={() => setZoom(z => Math.max(0.5, z - 0.1))}>
              <ZoomOutIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>
          <Typography variant="caption" sx={{ minWidth: 35, textAlign: 'center', fontWeight: 600 }}>
            {Math.round(zoom * 100)}%
          </Typography>
          <Tooltip title="Zoom In">
            <IconButton size="small" onClick={() => setZoom(z => Math.min(2, z + 0.1))}>
              <ZoomInIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>

          <Divider orientation="vertical" flexItem />

          {/* Snap-to-grid toggle */}
          <Tooltip title={snapToGridEnabled ? 'Snap to Grid: ON' : 'Snap to Grid: OFF'}>
            <IconButton
              size="small"
              onClick={() => setSnapToGridEnabled(prev => !prev)}
              sx={{
                color: snapToGridEnabled ? '#0D9488' : 'text.disabled',
                bgcolor: snapToGridEnabled ? 'rgba(13, 148, 136, 0.08)' : 'transparent',
                borderRadius: 1,
              }}
            >
              {snapToGridEnabled ? <GridOnIcon sx={{ fontSize: 18 }} /> : <GridOffIcon sx={{ fontSize: 18 }} />}
            </IconButton>
          </Tooltip>

          <Divider orientation="vertical" flexItem />

          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {template.elements.length} elements
          </Typography>

          {showSave && (
            <Button variant="contained" size="small" onClick={onSave} disabled={saving}
              sx={{ ml: 1, textTransform: 'none', fontSize: '0.75rem', bgcolor: '#0D9488', '&:hover': { bgcolor: '#0F766E' } }}>
              {saving ? 'Saving...' : 'Save Template'}
            </Button>
          )}
        </Box>

        {/* ═══════════════ Main Area ══════════════════════════════ */}
        <Box sx={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          {/* ── Sidebar ─────────────────────────────────────────── */}
          <Sidebar
            sidebarItems={SIDEBAR_ITEMS}
            canvasElements={template.elements}
            selectedId={selectedId}
            onSelectElement={setSelectedId}
            showSections={templateType !== 'sticker'}
          />

          {/* ── Canvas ────────────────────────────────────────── */}
          <Box sx={{
            flex: 1, overflow: 'auto', display: 'flex', justifyContent: 'center', p: 3,
            bgcolor: isDark ? '#0F172A' : '#E2E8F0',
            backgroundImage: isDark
              ? 'radial-gradient(circle, #1E293B 1px, transparent 1px)'
              : 'radial-gradient(circle, #CBD5E1 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}>
            <CanvasDropZone
              id="main-canvas"
              width={canvasW}
              height={canvasH}
              zoom={zoom}
              isDark={isDark}
              guideLines={guideLines}
              showSections={templateType !== 'sticker'}
              pageMmH={template.pageSize.height}
            >
              {template.elements.map(el => (
                <CanvasElement
                  key={el.id}
                  element={el}
                  isSelected={selectedId === el.id}
                  onSelect={selectElement}
                  onResize={resizeElement}
                  onDelete={deleteElement}
                  onDuplicate={duplicateElement}
                />
              ))}
            </CanvasDropZone>
          </Box>

          {/* ── Properties Panel ──────────────────────────────── */}
          <Box sx={{
            width: 260, flexShrink: 0, borderLeft: '1px solid', borderColor: 'divider',
            bgcolor: isDark ? '#1E293B' : '#FFFFFF', overflow: 'auto',
            display: 'flex', flexDirection: 'column',
          }}>
            {selectedElement ? (
              <PropertiesPanel element={selectedElement} templateType={templateType} onUpdate={updateElement} />
            ) : (
              <Box sx={{ p: 2, textAlign: 'center', color: 'text.disabled' }}>
                <Typography variant="body2" sx={{ fontSize: '0.75rem' }}>
                  Select an element on the canvas to edit its properties
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.disabled', mt: 1, display: 'block' }}>
                  Drag elements from the sidebar onto the canvas
                </Typography>
              </Box>
            )}
          </Box>
        </Box>
      </Box>

      {/* Drag Overlay */}
      <DragOverlay dropAnimation={null}>
        {activeSidebarType ? <DragPreview type={activeSidebarType} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
