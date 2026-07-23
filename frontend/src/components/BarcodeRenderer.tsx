import { useEffect, useRef } from 'react';
import bwipjs from 'bwip-js';
import type { TextFormatting } from '../lib/templateTypes';

/* ─── Props ──────────────────────────────────────────────────── */

export interface BarcodeRendererProps {
  /** The text to encode in the barcode */
  value: string;
  /** Barcode format: CODE128, CODE39, or EAN13 */
  format?: string;
  /** Container width in pixels */
  widthPx: number;
  /** Container height in pixels */
  heightPx: number;
  /** Text formatting for the human-readable label */
  formatting?: TextFormatting;
  /** Optional inline styles to pass to the canvas wrapper */
  sx?: React.CSSProperties;
}

/* ─── Constants ──────────────────────────────────────────────── */

/** Estimated total modules for CODE128: ~11 per char + 35 overhead (start/stop/checksum) */
function estimateModules(textLength: number): number {
  return textLength * 11 + 40;
}

/** Build a bwip-js compatible font string from TextFormatting */
function buildFontName(family?: string, weight?: string, style?: string): string {
  let name = family || 'monospace';
  if (style === 'italic' && weight === 'bold') name += ' Bold Italic';
  else if (weight === 'bold') name += ' Bold';
  else if (style === 'italic') name += ' Italic';
  return name;
}

/* ─── Component ──────────────────────────────────────────────── */

export default function BarcodeRenderer({
  value,
  format = 'CODE128',
  widthPx,
  heightPx,
  formatting,
  sx,
}: BarcodeRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const text = value || '';
    if (!canvas || !text || widthPx <= 0 || heightPx <= 0) return;

    const f = formatting;
    const showLabel = heightPx > 24;

    // Text label dimensions
    const textSizePx = showLabel
      ? Math.min(f?.fontSize || 9, Math.floor(heightPx * 0.18))
      : 0;
    const approxTextHeight = showLabel ? textSizePx + 5 : 0;
    const barAreaHeight = Math.max(16, heightPx - approxTextHeight);

    // Estimate modules and calculate scale to fill the width
    const margin = 6;
    const targetWidth = Math.max(20, widthPx - margin * 2);
    const approxModules = estimateModules(text.length);
    let scale = Math.max(1, Math.floor(targetWidth / approxModules));
    let barHeightUnits = Math.max(10, Math.floor(barAreaHeight / scale));

    const fontName = buildFontName(f?.fontFamily, f?.fontWeight, f?.fontStyle);

    try {
      // Set visible canvas size
      canvas.width = widthPx;
      canvas.height = heightPx;

      // First pass: render to a temp canvas to measure actual size
      const temp = document.createElement('canvas');
      bwipjs.toCanvas(temp, {
        bcid: format.toLowerCase(),
        text,
        scale,
        height: barHeightUnits,
        includetext: showLabel,
        textxalign: f?.textAlign || 'center',
        padding: 0,
        backgroundcolor: 'ffffff',
        barcolor: f?.color || '#1E293B',
        textcolor: f?.color || '#1E293B',
        textfont: fontName,
        textsize: textSizePx,
      });

      // If the barcode overflows the container, reduce scale and retry
      if ((temp.width > widthPx || temp.height > heightPx) && scale > 1) {
        // Recalculate using actual rendered dimensions
        const actualModules = temp.width / scale;
        scale = Math.max(1, Math.floor((widthPx - margin) / actualModules));
        barHeightUnits = Math.max(10, Math.floor(barAreaHeight / scale));

        // Re-render with adjusted scale
        bwipjs.toCanvas(temp, {
          bcid: format.toLowerCase(),
          text,
          scale,
          height: barHeightUnits,
          includetext: showLabel,
          textxalign: f?.textAlign || 'center',
          padding: 0,
          backgroundcolor: 'ffffff',
          barcolor: f?.color || '#1E293B',
          textcolor: f?.color || '#1E293B',
          textfont: fontName,
          textsize: textSizePx,
        });
      }

      // Draw the barcode centered on the visible canvas
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, widthPx, heightPx);

      if (temp.width > 0 && temp.height > 0) {
        const dx = Math.floor((widthPx - temp.width) / 2);
        const dy = Math.floor((heightPx - temp.height) / 2);
        ctx.drawImage(temp, dx, dy);

        // Draw underline if requested
        if (showLabel && f?.textDecoration === 'underline' && textSizePx >= 4) {
          const underlineY = dy + temp.height - 2;
          ctx.beginPath();
          ctx.strokeStyle = f?.color || '#1E293B';
          ctx.lineWidth = Math.max(0.5, textSizePx / 12);
          ctx.moveTo(dx + 4, underlineY);
          ctx.lineTo(dx + temp.width - 4, underlineY);
          ctx.stroke();
        }
      }
    } catch {
      // Fallback: show format name centered in a gray box
      const ctx = canvas.getContext('2d');
      if (ctx) {
        canvas.width = widthPx;
        canvas.height = heightPx;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#F1F5F9';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#94A3B8';
        ctx.font = `${Math.min(10, Math.floor(heightPx * 0.15))}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`⚠ ${format}`, canvas.width / 2, canvas.height / 2);
      }
    }
  }, [value, format, widthPx, heightPx, formatting]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: '100%',
        height: '100%',
        display: 'block',
        ...sx,
      }}
    />
  );
}
