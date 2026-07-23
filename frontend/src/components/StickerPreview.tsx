import { useRef, useState, useCallback } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

import type { TemplateContent } from '../lib/templateTypes';
import { mmToPx } from '../lib/templateTypes';
import BarcodeRenderer from './BarcodeRenderer';

/* ─── Props ──────────────────────────────────────────────────── */

export interface StickerPreviewProps {
  template: TemplateContent;
  data?: Record<string, string>;
  onPrint?: () => void;
}

/* ─── Generic Preview Placeholder Data ───────────────────────── *
 * These values are only used as fallbacks when no data is passed  *
 * (e.g., when viewing the sticker template in the builder).      *
 * Production usage should always pass actual API data.            */
const PLACEHOLDER_DATA: Record<string, string> = {
  patientName: '[Patient Name]',
  patientId: '[ID]',
  ageSex: '-- / -',
  sampleId: '[Sample ID]',
  labNo: '[Lab No]',
  testName: '[Test]',
  collectionDate: '[Date]',
};

/* ─── Default Sticker Template ───────────────────────────────── */

export const DEFAULT_STICKER_TEMPLATE: TemplateContent = {
  pageSize: { width: 70, height: 40, label: 'Sticker (70×40mm)' },
  elements: [
    {
      id: 'stk-patient-name',
      type: 'text',
      x: 3, y: 2, width: 42, height: 6,
      dynamicField: 'patientName',
      formatting: { fontSize: 10, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#1E293B', fontFamily: 'Arial' },
    },
    {
      id: 'stk-test-name',
      type: 'text',
      x: 47, y: 2, width: 20, height: 6,
      dynamicField: 'testName',
      formatting: { fontSize: 9, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'right', color: '#0D9488', fontFamily: 'monospace' },
    },
    {
      id: 'stk-patient-id',
      type: 'text',
      x: 3, y: 9, width: 30, height: 4,
      dynamicField: 'patientId',
      formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#475569', fontFamily: 'monospace' },
    },
    {
      id: 'stk-age-sex',
      type: 'text',
      x: 34, y: 9, width: 20, height: 4,
      dynamicField: 'ageSex',
      formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'right', color: '#475569', fontFamily: 'Arial' },
    },
    {
      id: 'stk-barcode',
      type: 'barcode',
      x: 3, y: 15, width: 64, height: 18,
      dynamicField: 'labNo',
    },
    {
      id: 'stk-labno-text',
      type: 'text',
      x: 3, y: 33, width: 64, height: 4,
      dynamicField: 'labNo',
      formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'center', color: '#475569', fontFamily: 'monospace' },
    },
    {
      id: 'stk-sample-id',
      type: 'text',
      x: 3, y: 37, width: 64, height: 3,
      dynamicField: 'sampleId',
      formatting: { fontSize: 6, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'center', color: '#64748B', fontFamily: 'monospace' },
    },
  ],
};

/* ─── Main Component ─────────────────────────────────────────── */

export default function StickerPreview({
  template,
  data = PLACEHOLDER_DATA,
  onPrint,
}: StickerPreviewProps) {
  const printRef = useRef<HTMLDivElement>(null);
  const [printMode, setPrintMode] = useState(false);

  const scale = 1.5; // px per mm (smaller for sticker preview)

  const handlePrint = useCallback(() => {
    const styleId = 'sticker-print-rule';
    document.getElementById(styleId)?.remove();
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `@page { size: ${template.pageSize.width}mm ${template.pageSize.height}mm; margin: 0; }`;
    document.head.appendChild(style);
    setPrintMode(true);
    requestAnimationFrame(() => {
      window.print();
      const cleanup = () => {
        document.getElementById(styleId)?.remove();
        setPrintMode(false);
        window.removeEventListener('focus', cleanup);
      };
      window.addEventListener('afterprint', cleanup, { once: true });
      window.addEventListener('focus', cleanup, { once: true });
      setTimeout(cleanup, 2000);
    });
  }, [template]);

  /** Resolve dynamic field or content */
  const resolveText = (field?: string, content?: string): string => {
    if (field && data[field]) return data[field];
    return content || '';
  };

  const canvasW = mmToPx(template.pageSize.width, scale);
  const canvasH = mmToPx(template.pageSize.height, scale);

  return (
    <>
      {/* Print Controls */}
      {!printMode && (
        <Box sx={{ mb: 1.5, display: 'flex', gap: 1 }}>
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 text-white text-sm font-semibold shadow-sm hover:bg-teal-700 transition-colors cursor-pointer print:hidden"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            Print Sticker
          </button>
          <Typography variant="caption" sx={{ color: 'text.secondary', alignSelf: 'center' }}>
            {template.pageSize.width} × {template.pageSize.height}mm
          </Typography>
        </Box>
      )}

      {/* Sticker Canvas */}
      <Box
        ref={printRef}
        sx={{
          width: canvasW,
          height: canvasH,
          position: 'relative',
          bgcolor: '#FFFFFF',
          border: printMode ? 'none' : '1px solid',
          borderColor: 'divider',
          borderRadius: 0.5,
          overflow: 'hidden',
          boxShadow: printMode ? 'none' : '0 2px 12px rgba(0,0,0,0.08)',
          fontFamily: 'monospace',
          fontSize: '8px',
          transform: `scale(${printMode ? 1 : 1})`,
          transformOrigin: 'top left',
        }}
      >
        {/* Render elements */}
        {template.elements.map(el => {
          const fmt = el.formatting;
          const resolvedContent = resolveText(el.dynamicField, el.content);

          // Skip elements marked as hidden when their data is empty
          if (el.hideWhenEmpty && !resolvedContent) return null;

          const elStyle: React.CSSProperties = {
            position: 'absolute',
            left: mmToPx(el.x, scale),
            top: mmToPx(el.y, scale),
            width: mmToPx(el.width, scale),
            height: mmToPx(el.height, scale),
            overflow: 'hidden',
            ...(el.backgroundColor ? { backgroundColor: el.backgroundColor } : {}),
            ...(el.borderColor ? { borderColor: el.borderColor, borderWidth: el.borderWidth || 1, borderStyle: 'solid' } : {}),
            ...(el.borderRadius ? { borderRadius: el.borderRadius } : {}),
          };

          return (
            <Box key={el.id} style={elStyle}>
              {el.type === 'text' ? (
                <Typography
                  sx={{
                    fontSize: fmt?.fontSize ? `${fmt.fontSize}pt` : '8pt',
                    fontWeight: fmt?.fontWeight || 'normal',
                    fontStyle: fmt?.fontStyle || 'normal',
                    textDecoration: fmt?.textDecoration || 'none',
                    textAlign: fmt?.textAlign || 'left',
                    color: fmt?.color || '#000000',
                    fontFamily: fmt?.fontFamily || 'monospace',
                    lineHeight: 1.1,
                    width: '100%',
                    height: '100%',
                    overflow: 'hidden',
                    wordBreak: 'break-word',
                  }}
                >
                  {resolvedContent}
                </Typography>
              ) : el.type === 'barcode' ? (
                <BarcodeRenderer
                  value={resolvedContent || ''}
                  format={el.barcodeFormat || 'CODE128'}
                  widthPx={mmToPx(el.width, scale)}
                  heightPx={mmToPx(el.height, scale)}
                  formatting={el.formatting}
                />
              ) : null}
            </Box>
          );
        })}

        {/* If no elements, show placeholder */}
        {template.elements.length === 0 && (
          <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Typography sx={{ fontSize: '7px', color: '#94a3b8' }}>
              Empty sticker — add elements in the Template Builder
            </Typography>
          </Box>
        )}
      </Box>
    </>
  );
}
