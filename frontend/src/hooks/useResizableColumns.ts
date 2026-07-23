import { useState, useEffect, useRef, useCallback } from 'react';

const STORAGE_PREFIX = 'lims_col_widths_';

/**
 * State and handlers for resizable column widths in a parameter grid.
 *
 * Pass an optional `storageKey` to persist widths across sessions via localStorage.
 *
 * Example usage:
 * ```tsx
 * const { colPxWidths, startResize, getColWidths, dragRef } = useResizableColumns(
 *   { test: 180, result: 150, unit: 65, refRange: 120, method: 75, flag: 70, remarks: 90 },
 *   'result-entry',
 * );
 * ```
 */
export function useResizableColumns(
  defaults: Record<string, number>,
  storageKey?: string,
) {
  // Load saved widths from localStorage, falling back to defaults
  const [colPxWidths, setColPxWidths] = useState<Record<string, number>>(() => {
    if (!storageKey) return defaults;
    try {
      const saved = localStorage.getItem(STORAGE_PREFIX + storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, number>;
        // Merge saved widths with defaults so new columns get the default width
        return { ...defaults, ...parsed };
      }
    } catch {
      // ignore parse errors
    }
    return defaults;
  });

  // Keep a ref to the latest widths so handleMouseUp can read them without
  // relying on a state-updater side-effect.
  const widthsRef = useRef(colPxWidths);
  useEffect(() => {
    widthsRef.current = colPxWidths;
  }, [colPxWidths]);

  const dragRef = useRef<{ col: string; startX: number; startW: number } | null>(null);

  // Persist widths to localStorage
  const saveWidths = useCallback((widths: Record<string, number>) => {
    if (!storageKey) return;
    try {
      localStorage.setItem(STORAGE_PREFIX + storageKey, JSON.stringify(widths));
    } catch {
      // localStorage may be full or unavailable
    }
  }, [storageKey]);

  // Global mouse move/up handlers for column resize
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!dragRef.current) return;
      e.preventDefault();
      const diff = e.clientX - dragRef.current.startX;
      const newW = Math.max(50, dragRef.current.startW + diff);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      setColPxWidths(prev => ({ ...prev, [dragRef.current!.col]: newW }));
    };
    const handleMouseUp = () => {
      if (!dragRef.current) return;
      // Save the latest widths to localStorage (reads from ref, not state)
      saveWidths(widthsRef.current);
      dragRef.current = null;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Start a resize drag for the given column key */
  const startResize = useCallback((col: string, e: React.MouseEvent) => {
    e.preventDefault();
    dragRef.current = { col, startX: e.clientX, startW: colPxWidths[col] || 140 };
  }, [colPxWidths]);

  /**
   * Build a grid-template-columns CSS string from the current pixel widths,
   * respecting which columns are visible.
   */
  const getColWidths = useCallback((columnKeys: readonly string[], columnConfig: Record<string, boolean>): string => {
    return columnKeys
      .filter(k => columnConfig[k])
      .map(k => `${colPxWidths[k] || 140}px`)
      .join(' ');
  }, [colPxWidths]);

  return { colPxWidths, setColPxWidths, dragRef, startResize, getColWidths };
}
