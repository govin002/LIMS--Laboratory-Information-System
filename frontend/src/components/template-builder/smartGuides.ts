import type { TemplateElement } from '../../lib/templateTypes';

/* ═══════════════════════════════════════════════════════════════
   Types
   ═══════════════════════════════════════════════════════════════ */

export interface GuideLine {
  id: string;
  orientation: 'horizontal' | 'vertical';
  /** Position in mm on the canvas */
  position: number;
}

export interface SnapCorrection {
  dx: number;
  dy: number;
  hasVertical: boolean;
  hasHorizontal: boolean;
}

/* ═══════════════════════════════════════════════════════════════
   Constants
   ═══════════════════════════════════════════════════════════════ */

/** Default grid size in mm */
export const DEFAULT_GRID_SIZE = 5;

/** Distance threshold in mm for a smart guide to appear */
const ALIGN_THRESHOLD_MM = 3;

/* ═══════════════════════════════════════════════════════════════
   Edge helpers
   ═══════════════════════════════════════════════════════════════ */

type AlignKey = 'left' | 'right' | 'centerX' | 'top' | 'bottom' | 'centerY';

interface AlignEdge {
  key: AlignKey;
  getValue: (el: TemplateElement) => number;
  isHorizontal: boolean;
}

const EDGES: AlignEdge[] = [
  { key: 'left',    getValue: (el) => el.x,                     isHorizontal: false },
  { key: 'right',   getValue: (el) => el.x + el.width,          isHorizontal: false },
  { key: 'centerX', getValue: (el) => el.x + el.width / 2,      isHorizontal: false },
  { key: 'top',     getValue: (el) => el.y,                     isHorizontal: true  },
  { key: 'bottom',  getValue: (el) => el.y + el.height,         isHorizontal: true  },
  { key: 'centerY', getValue: (el) => el.y + el.height / 2,     isHorizontal: true  },
];

/* ═══════════════════════════════════════════════════════════════
   Smart guide computation
   ═══════════════════════════════════════════════════════════════ */

/**
 * Compute alignment guides for a dragging element against all other elements.
 * Returns guide lines to display visually and snap corrections to apply.
 *
 * Guide lines appear when an edge or center of the dragged element comes
 * within ALIGN_THRESHOLD_MM of the same edge/center of another element.
 */
export function computeSmartGuides(
  draggingId: string,
  currentElement: TemplateElement,
  allElements: TemplateElement[],
): { guides: GuideLine[]; correction: SnapCorrection } {
  const guides: GuideLine[] = [];
  const seenPositions = new Set<string>();

  let closestHorizontalCorrection = 0;
  let closestHorizontalDist = ALIGN_THRESHOLD_MM;
  let closestVerticalCorrection = 0;
  let closestVerticalDist = ALIGN_THRESHOLD_MM;

  for (const other of allElements) {
    if (other.id === draggingId) continue;

    for (const edge of EDGES) {
      const dragValue = edge.getValue(currentElement);
      const otherValue = edge.getValue(other);
      const dist = Math.abs(dragValue - otherValue);

      if (dist < ALIGN_THRESHOLD_MM) {
        const posKey = `${edge.isHorizontal ? 'h' : 'v'}-${Math.round(otherValue * 10)}`;

        if (!seenPositions.has(posKey)) {
          seenPositions.add(posKey);
          guides.push({
            id: posKey,
            orientation: edge.isHorizontal ? 'horizontal' : 'vertical',
            position: otherValue,
          });
        }

        // Track closest snap correction per axis
        const correction = otherValue - dragValue;
        if (edge.isHorizontal) {
          if (dist < closestHorizontalDist) {
            closestHorizontalDist = dist;
            closestHorizontalCorrection = correction;
          }
        } else {
          if (dist < closestVerticalDist) {
            closestVerticalDist = dist;
            closestVerticalCorrection = correction;
          }
        }
      }
    }
  }

  return {
    guides,
    correction: {
      dx: closestVerticalCorrection,
      dy: closestHorizontalCorrection,
      hasVertical: closestVerticalDist < ALIGN_THRESHOLD_MM,
      hasHorizontal: closestHorizontalDist < ALIGN_THRESHOLD_MM,
    },
  };
}

/* ═══════════════════════════════════════════════════════════════
   Grid snap
   ═══════════════════════════════════════════════════════════════ */

/**
 * Snap a value to the nearest grid position.
 */
export function snapToGrid(value: number, gridSize: number): number {
  return Math.round(value / gridSize) * gridSize;
}

/* ═══════════════════════════════════════════════════════════════
   Combined snap: smart guides + grid
   ═══════════════════════════════════════════════════════════════ */

/**
 * Compute the final snapped position for an element being dragged.
 *
 * Priority order:
 * 1. Smart guide snap (closes edge/center alignment with any other element)
 * 2. Grid snap (only on axes where no smart guide was detected)
 * 3. Clamp to non-negative values
 */
export function computeSnappedPosition(
  originalX: number,
  originalY: number,
  deltaX: number,
  deltaY: number,
  element: TemplateElement,
  allElements: TemplateElement[],
  gridEnabled: boolean,
  gridSize: number,
): { x: number; y: number; dx: number; dy: number } {
  const rawX = originalX + deltaX;
  const rawY = originalY + deltaY;

  const currentElement: TemplateElement = { ...element, x: rawX, y: rawY };
  const { correction } = computeSmartGuides(element.id, currentElement, allElements);

  let finalX = rawX + correction.dx;
  let finalY = rawY + correction.dy;

  // Grid snap on axes where no smart guide was applied
  if (gridEnabled && gridSize > 0) {
    if (!correction.hasVertical) finalX = snapToGrid(finalX, gridSize);
    if (!correction.hasHorizontal) finalY = snapToGrid(finalY, gridSize);
  }

  // Prevent negative positions
  finalX = Math.max(0, Math.round(finalX * 10) / 10);
  finalY = Math.max(0, Math.round(finalY * 10) / 10);

  return {
    x: finalX,
    y: finalY,
    dx: finalX - originalX,
    dy: finalY - originalY,
  };
}
