/* ═══════════════════════════════════════════════════════════════
   BarcodeRenderer — Clean Barcode Component
   
   Renders a CODE128/CODE39/EAN13 barcode on a <canvas> using
   bwip-js. Configuration and helpers live in barcodeConfig.ts.
   ═══════════════════════════════════════════════════════════════ */

import { useEffect, useRef } from 'react';
import bwipjs from 'bwip-js';
import type { TextFormatting } from '../lib/barcodeConfig';
import {
  type BarcodeFormat,
  DEFAULT_BARCODE_FORMAT,
  DEFAULT_BARCODE_STYLE,
  LABEL_MIN_HEIGHT,
  TEXT_SIZE_RATIO,
  estimateModules,
  buildFontName,
} from '../lib/barcodeConfig';

/* ─── Props ──────────────────────────────────────────────── */

export interface BarcodeRendererProps {
  value: string;
  format?: BarcodeFormat | string;
  widthPx: number;
  heightPx: number;
  formatting?: TextFormatting;
  sx?: React.CSSProperties;
}

/* ─── bwip-js Options Builder ────────────────────────────── */

interface BwipOptions {
  bcid: string;
  text: string;
  scale: number;
  height: number;
  includetext: boolean;
  textxalign: string;
  padding: number;
  backgroundcolor: string;
  barcolor: string;
  textcolor: string;
  textfont: string;
  textsize: number;
}

function buildBwipOptions(
  format: string,
  text: string,
  scale: number,
  barHeight: number,
  showLabel: boolean,
  formatting?: TextFormatting,
): BwipOptions {
  const textSizePx = showLabel
    ? Math.min(formatting?.fontSize || DEFAULT_BARCODE_STYLE.fontSize, Math.floor(barHeight * TEXT_SIZE_RATIO))
    : 0;

  return {
    bcid: format.toLowerCase(),
    text,
    scale,
    height: barHeight,
    includetext: showLabel,
    textxalign: formatting?.textAlign || DEFAULT_BARCODE_STYLE.textAlign,
    padding: 0,
    backgroundcolor: 'ffffff',
    barcolor: formatting?.color || DEFAULT_BARCODE_STYLE.color,
    textcolor: formatting?.color || DEFAULT_BARCODE_STYLE.color,
    textfont: buildFontName(formatting?.fontFamily, formatting?.fontWeight, formatting?.fontStyle),
    textsize: textSizePx,
  };
}

/* ─── Canvas Drawing ─────────────────────────────────────── */

function drawToCanvas(
  canvas: HTMLCanvasElement,
  source: HTMLCanvasElement,
  widthPx: number,
  heightPx: number,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx || source.width === 0 || source.height === 0) return;

  ctx.clearRect(0, 0, widthPx, heightPx);

  let drawW = source.width;
  let drawH = source.height;
  let drawDx = Math.floor((widthPx - source.width) / 2);
  let drawDy = Math.floor((heightPx - source.height) / 2);

  // Scale down if still overflowing
  if (source.width > widthPx || source.height > heightPx) {
    const s = Math.min(widthPx / source.width, heightPx / source.height) * 0.95;
    drawW = Math.floor(source.width * s);
    drawH = Math.floor(source.height * s);
    drawDx = Math.floor((widthPx - drawW) / 2);
    drawDy = Math.floor((heightPx - drawH) / 2);
  }

  ctx.drawImage(source, drawDx, drawDy, drawW, drawH);
}

/* ─── Fallback Renderer ──────────────────────────────────── */

function drawFallback(canvas: HTMLCanvasElement, format: string, widthPx: number, heightPx: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = widthPx;
  canvas.height = heightPx;
  ctx.clearRect(0, 0, widthPx, heightPx);
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(0, 0, widthPx, heightPx);
  ctx.fillStyle = '#94A3B8';
  ctx.font = `${Math.min(10, Math.floor(heightPx * 0.15))}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`⚠ ${format}`, widthPx / 2, heightPx / 2);
}

/* ─── Component ──────────────────────────────────────────── */

export default function BarcodeRenderer({
  value,
  format = DEFAULT_BARCODE_FORMAT,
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

    const showLabel = heightPx > LABEL_MIN_HEIGHT;
    const approxTextHeight = showLabel ? Math.min(formatting?.fontSize || 9, Math.floor(heightPx * TEXT_SIZE_RATIO)) + 5 : 0;
    const barAreaHeight = Math.max(16, heightPx - approxTextHeight);

    const margin = 6;
    const targetWidth = Math.max(20, widthPx - margin * 2);
    const approxModules = estimateModules(text.length, format as BarcodeFormat);
    let scale = Math.max(1, Math.floor(targetWidth / approxModules));
    let barHeight = Math.max(10, Math.floor(barAreaHeight / scale));

    try {
      canvas.width = widthPx;
      canvas.height = heightPx;

      // First pass: render to temp canvas
      const temp = document.createElement('canvas');
      (bwipjs as any).toCanvas(temp, buildBwipOptions(format, text, scale, barHeight, showLabel, formatting));

      // If overflow, adjust scale and retry
      if (temp.width > widthPx || temp.height > heightPx) {
        if (scale > 1) {
          const actualModules = temp.width / scale;
          scale = Math.max(1, Math.floor((widthPx - margin) / actualModules));
          barHeight = Math.max(10, Math.floor(barAreaHeight / scale));
        } else {
          const fitRatio = Math.min((widthPx - margin) / temp.width, heightPx / temp.height);
          barHeight = Math.max(6, Math.floor(barHeight * fitRatio));
        }
        (bwipjs as any).toCanvas(temp, buildBwipOptions(format, text, scale, barHeight, showLabel, formatting));
      }

      drawToCanvas(canvas, temp, widthPx, heightPx);
    } catch {
      drawFallback(canvas, format, widthPx, heightPx);
    }
  }, [value, format, widthPx, heightPx, formatting]);

  return (
    <canvas
      ref={canvasRef}
      width={widthPx}
      height={heightPx}
      style={{ width: widthPx, height: heightPx, display: 'block', maxWidth: '100%', ...sx }}
    />
  );
}
