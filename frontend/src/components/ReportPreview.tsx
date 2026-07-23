/* ─── ReportPreview ──────────────────────────────────────────── *
 * Clean print-preview modal matching the labro reference design.
 * Supports TWO modes:
 *   1. Template-based: renders elements from TemplateContent.elements
 *      with dynamic fields resolved from the `data` prop.
 *   2. Hardcoded fallback: uses the built-in layout (legacy).
 * ─────────────────────────────────────────────────────────────── */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { getDepartmentName, getFlagStatus, getFlagDisplay } from '../lib/reportHelpers';

/* ─── Props ─────────────────────────────────────────────────── */

export interface ReportPreviewProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Called when the modal should close */
  onClose: () => void;
  /** Report data object (legacy hardcoded layout) */
  report?: {
    patientName?: string;
    ageGender?: string;
    labNo?: string;
    reportNo?: string;
    entryDate?: string;
    refBy?: string;
    sampleType?: string;
    status?: string;
    patientId?: string;
    remarks?: string;
    tests?: Array<{
      name: string;
      department?: string;
      method?: string;
      results?: Array<{
        isHeader?: boolean;
        name: string;
        result?: string;
        unit?: string;
        normalRange?: string;
        method?: string;
        flag?: string | null;
      }>;
    }>;
  };
  /** Print settings (from localStorage or API) */
  settings?: PrintSettings;
  /** ── NEW: Template-based rendering ─────────────────────────── *
   * Pass a TemplateContent to render the report using the
   * template builder's element layout instead of the hardcoded layout.
   * Dynamic fields are resolved from `data`. */
  template?: TemplateContent;
  /** Flat key-value data map for resolving dynamic fields */
  data?: Record<string, string>;
}

/* ─── Default Print Settings ────────────────────────────────── */

const DEFAULT_SIGNATURES = [
  { id: 'slot1', label: 'Finding Entered By', role: 'Lab Technician', regNo: '', active: false },
  { id: 'slot2', label: 'Verified By', role: 'Senior Technologist', regNo: '', active: false },
  { id: 'slot3', label: 'Reviewed By', role: 'Lab Manager', regNo: '', active: false },
  { id: 'slot4', label: 'Authorized By', role: 'Pathologist', regNo: '', active: false },
  { id: 'slot5', label: 'Approved By', role: 'Consultant Pathologist', regNo: '', active: false },
];

export interface PrintSettings {
  letterheadImage?: string | null;
  letterheadEnabled?: boolean;
  footerImage?: string | null;
  footerEnabled?: boolean;
  showFlags?: boolean;
  boldFlags?: boolean;
  showQRCode?: boolean;
  showBarcode?: boolean;
  signatures?: Array<{
    id: string;
    label: string;
    role: string;
    regNo: string;
    active: boolean;
  }>;
  showHeaderBorder?: boolean;
  reportTitle?: string;
}

export function getDefaultPrintSettings(): PrintSettings {
  return {
    letterheadImage: null,
    letterheadEnabled: true,
    footerImage: null,
    footerEnabled: false,
    showFlags: true,
    boldFlags: true,
    showQRCode: true,
    showBarcode: false,
    signatures: DEFAULT_SIGNATURES.map(s => ({ ...s })),
    showHeaderBorder: true,
    reportTitle: 'PATHOLOGY REPORT',
  };
}

export function loadPrintSettings(): PrintSettings {
  try {
    const stored = localStorage.getItem('lims_print_settings');
    if (stored) return { ...getDefaultPrintSettings(), ...JSON.parse(stored) };
  } catch { /* ignore */ }
  return getDefaultPrintSettings();
}

export function savePrintSettings(settings: PrintSettings): void {
  localStorage.setItem('lims_print_settings', JSON.stringify(settings));
}

/* ─── Shared: mmToPx helper (matches template-builder scale) ─
 * The template builder uses SCALE = 2.5. We use the same here
 * so that element positions in the preview match the builder. */
const TPL_SCALE = 2.5;
function mmToPx(mm: number): number {
  return Math.round(mm * TPL_SCALE);
}

/* ─── Shared: resolve text content from data map ─────────────── */
function resolveText(field: string | undefined, content: string | undefined, data: Record<string, string>): string {
  if (field && data[field]) return data[field];
  if (content) {
    return content.replace(/\{(\w+)\}/g, (_, key) => data[key] || `{${key}}`);
  }
  return content || '';
}

/* ─── Shared: render a simple TSV results table as React nodes ─ */
function TsvResultsTable({ tsv, showFlags }: { tsv: string; showFlags: boolean }): JSX.Element {
  const rows = useMemo(() => {
    if (!tsv) return [];
    return tsv.split('\n').filter(Boolean).map(line => line.split('\t'));
  }, [tsv]);

  if (rows.length === 0) return <span style={{ color: '#94A3B8', fontStyle: 'italic', fontSize: '7pt' }}>No results</span>;

  // First row might be header
  const headerRow = rows[0];
  const isHeaderRow = headerRow.length >= 3 && ['SN', 'S.N.', '#', 'Test', 'Name', 'Parameter'].some(h => headerRow[0]?.includes(h));
  const dataRows = isHeaderRow ? rows.slice(1) : rows;

  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #CBD5E1', fontSize: '7pt', fontFamily: 'Arial,sans-serif' }}>
      {isHeaderRow && (
        <thead>
          <tr style={{ backgroundColor: '#F1F5F9', borderBottom: '2px solid #334155' }}>
            {headerRow.map((h, i) => (
              <th key={i} style={{
                padding: '2px 4px', borderRight: '1px solid #CBD5E1',
                fontWeight: 700, fontSize: '6.5pt', textTransform: 'uppercase', color: '#475569',
                textAlign: i === 0 ? 'center' : i === 1 ? 'left' : 'center',
              }}>{h}</th>
            ))}
          </tr>
        </thead>
      )}
      <tbody>
        {dataRows.map((row, ri) => (
          <tr key={ri} style={{ backgroundColor: ri % 2 === 0 ? '#FFFFFF' : '#F8FAFC' }}>
            {row.map((cell, ci) => (
              <td key={ci} style={{
                padding: '2px 4px', borderRight: '1px solid #E2E8F0',
                borderBottom: '1px solid #E2E8F0',
                fontWeight: ci === 1 ? 600 : 400,
                color: ci === 1 ? '#1E293B' : '#64748B',
                fontFamily: ci >= 2 ? 'monospace' : 'inherit',
                textAlign: ci === 0 ? 'center' : ci === 1 ? 'left' : 'center',
                fontSize: '7pt',
              }}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ─── Template-based element renderer ────────────────────────── *
 * Renders all elements from a template at absolute positions
 * inside a container of the page size.                          */

function TemplateRenderer({
  template,
  data,
  reportTests,
  showFlags,
}: {
  template: TemplateContent;
  data: Record<string, string>;
  reportTests: ReportPreviewProps['report']['tests'];
  showFlags: boolean;
}) {
  const canvasW = mmToPx(template.pageSize.width);
  const canvasH = mmToPx(template.pageSize.height);

  return (
    <Box
      sx={{
        width: canvasW,
        height: canvasH,
        position: 'relative',
        bgcolor: '#FFFFFF',
        overflow: 'hidden',
        fontFamily: 'Arial, sans-serif',
      }}
    >
      {template.elements.map(el => {
        const fmt = el.formatting;
        const resolvedContent = resolveText(el.dynamicField, el.content, data);

        if (el.hideWhenEmpty && !resolvedContent) return null;

        const elStyle: React.CSSProperties = {
          position: 'absolute',
          left: mmToPx(el.x),
          top: mmToPx(el.y),
          width: mmToPx(el.width),
          height: mmToPx(el.height),
          overflow: 'hidden',
          ...(el.backgroundColor ? { backgroundColor: el.backgroundColor } : {}),
          ...(el.borderColor ? { border: `${el.borderWidth || 1}px solid ${el.borderColor}` } : {}),
          ...(el.borderRadius ? { borderRadius: el.borderRadius } : {}),
        };

        return (
          <Box key={el.id} style={elStyle}>
            {/* ── Text ── */}
            {(el.type === 'text' || el.type === undefined) && (
              el.dynamicField === 'resultsTable' ? (
                <TsvResultsTable tsv={data.resultsTable || ''} showFlags={showFlags} />
              ) : (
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
                    width: '100%', height: '100%',
                    overflow: 'hidden',
                    wordBreak: 'break-word',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {resolvedContent}
                </Typography>
              )
            )}

            {/* ── Line ── */}
            {el.type === 'line' && (
              <Box sx={{ width: '100%', height: '100%', backgroundColor: el.backgroundColor || '#000000', borderRadius: 1 }} />
            )}

            {/* ── Rectangle ── */}
            {el.type === 'rectangle' && (
              <Box sx={{
                width: '100%', height: '100%',
                backgroundColor: el.backgroundColor || '#F0FDFA',
                border: el.borderWidth ? `${el.borderWidth}px solid ${el.borderColor || '#CCFBF1'}` : 'none',
                borderRadius: el.borderRadius ?? 2,
              }} />
            )}

            {/* ── Image ── */}
            {el.type === 'image' && (
              <Box sx={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: '#f1f5f9', borderRadius: 1, overflow: 'hidden' }}>
                {el.imageSrc ? (
                  <Box component="img" src={el.imageSrc} sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                ) : (
                  <Typography sx={{ fontSize: '7px', color: '#94a3b8', fontWeight: 600 }}>{el.dynamicField || 'Image'}</Typography>
                )}
              </Box>
            )}

            {/* ── Barcode ── */}
            {el.type === 'barcode' && (
              <BarcodeRenderer
                value={resolvedContent || ''}
                format={el.barcodeFormat || 'CODE128'}
                widthPx={mmToPx(el.width)}
                heightPx={mmToPx(el.height)}
                formatting={fmt}
              />
            )}

            {/* ── QR (simplified) ── */}
            {el.type === 'qr' && (
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: '1px', width: '100%', height: '100%', p: 0.5 }}>
                {Array.from({ length: 25 }).map((_, i) => (
                  <Box key={i} sx={{ bgcolor: [0,1,2,3,4,5,9,10,14,15,19,20,21,22,23,24].includes(i) ? '#1e293b' : '#fff', borderRadius: '1px' }} />
                ))}
              </Box>
            )}

            {/* ── Table (renders placeholder columns) ── */}
            {el.type === 'table' && (
              <Box sx={{ width: '100%', height: '100%', overflow: 'hidden', fontSize: '6px' }}>
                <Box sx={{ display: 'flex', bgcolor: '#0D9488', color: '#fff', fontWeight: 700 }}>
                  {(el.columns || []).map((col, i) => (
                    <Box key={i} sx={{ width: col.width, px: 0.5, py: 0.3, textAlign: col.align || 'left', fontSize: '6px' }}>{col.header}</Box>
                  ))}
                </Box>
                <Box sx={{ display: 'flex', borderBottom: '1px solid #e2e8f0' }}>
                  {(el.columns || []).map((col, i) => (
                    <Box key={i} sx={{ width: col.width, px: 0.5, py: 0.3, textAlign: col.align || 'left', color: '#64748b', fontSize: '6px' }}>
                      {i === 0 ? '1' : i === 1 ? 'Sample Data' : '100'}
                    </Box>
                  ))}
                </Box>
              </Box>
            )}
          </Box>
        );
      })}

      {/* Empty state */}
      {template.elements.length === 0 && (
        <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Typography sx={{ fontSize: '10px', color: '#94a3b8' }}>Empty template — no elements</Typography>
        </Box>
      )}
    </Box>
  );
}

/* ─── Print Document Body (HTML string for print window) ────── */

function buildPrintHtml(report: any, settings: PrintSettings, withHeader: boolean): string {
  const s = { ...settings, letterheadEnabled: withHeader };
  const activeSignatures = s.signatures?.filter(sig => sig.active) || [];
  const testsToPrint = report?.tests || [];

  function renderFlag(res: any): string {
    const flag = res.flag || getFlagStatus(res, res.result);
    if (!s.showFlags || !flag) return '<span style="color:#94A3B8">-</span>';
    const color = flag === 'HIGH' ? '#BE123C' : '#1D4ED8';
    const bold = s.boldFlags ? 'font-weight:800' : 'font-weight:600';
    return `<span style="color:${color};${bold};font-size:7pt">${flag === 'HIGH' ? '↑ HIGH' : '↓ LOW'}</span>`;
  }

  let testsHtml = '';
  for (const test of testsToPrint) {
    const validResults = (test.results || []).filter((r: any) => {
      if (r.isHeader) return true;
      const val = r.result;
      return val !== null && val !== undefined && String(val).trim() !== '';
    });
    if (validResults.length === 0) continue;

    const deptName = test.department || getDepartmentName(test.name);

    testsHtml += `
      <div style="margin-bottom:12px">
        <div style="text-align:center;margin-bottom:6px;padding-bottom:3px;border-bottom:2px solid #1E293B">
          <h3 style="font-size:9pt;font-weight:900;text-transform:uppercase;letter-spacing:0.15em;color:#1E3A5F;margin:0">${deptName}</h3>
        </div>
        <table style="width:100%;border-collapse:collapse;border:1px solid #CBD5E1;font-size:8pt;font-family:Arial,sans-serif">
          <thead>
            <tr style="background-color:#F1F5F9;border-bottom:2px solid #334155">
              <th style="padding:2px 5px;border-right:1px solid #CBD5E1;width:5%;text-align:center;font-size:7pt;font-weight:700;text-transform:uppercase;color:#475569">#</th>
              <th style="padding:2px 5px;border-right:1px solid #CBD5E1;text-align:left;font-size:7pt;font-weight:700;text-transform:uppercase;color:#475569">Test Parameter</th>
              <th style="padding:2px 5px;border-right:1px solid #CBD5E1;width:13%;text-align:center;font-size:7pt;font-weight:700;text-transform:uppercase;color:#475569">Result</th>
              ${s.showFlags ? '<th style="padding:2px 5px;border-right:1px solid #CBD5E1;width:8%;text-align:center;font-size:7pt;font-weight:700;text-transform:uppercase;color:#475569">Flag</th>' : ''}
              <th style="padding:2px 5px;border-right:1px solid #CBD5E1;width:10%;text-align:center;font-size:7pt;font-weight:700;text-transform:uppercase;color:#475569">Unit</th>
              <th style="padding:2px 5px;border-right:1px solid #CBD5E1;width:18%;text-align:center;font-size:7pt;font-weight:700;text-transform:uppercase;color:#475569">Ref. Range</th>
              <th style="padding:2px 5px;text-align:center;font-size:7pt;font-weight:700;text-transform:uppercase;color:#475569">Method</th>
            </tr>
          </thead>
          <tbody>
            ${validResults.map((res: any, rIdx: number) => {
              if (res.isHeader) {
                return `<tr style="background-color:#F0FDFA">
                  <td colspan="${s.showFlags ? 7 : 6}" style="padding:3px 8px;font-weight:700;font-size:8pt;color:#1E3A5F;border-bottom:1px solid #CCFBF1">
                    ${res.name}
                  </td>
                </tr>`;
              }
              const methodVal = res.method || test.method || 'Automated Analyzer';
              const isEven = rIdx % 2 === 0;
              return `<tr style="background-color:${isEven ? '#FFFFFF' : '#F8FAFC'};font-size:8pt">
                <td style="padding:2px 5px;border-right:1px solid #E2E8F0;text-align:center;color:#94A3B8;font-weight:700">${rIdx + 1}</td>
                <td style="padding:2px 5px;border-right:1px solid #E2E8F0;font-weight:600;color:#1E293B">${res.name}</td>
                <td style="padding:2px 5px;border-right:1px solid #E2E8F0;text-align:center;font-family:monospace;font-weight:${res.flag ? 700 : 500};color:${res.flag ? '#BE123C' : '#1E293B'}">${res.result}</td>
                ${s.showFlags ? `<td style="padding:2px 5px;border-right:1px solid #E2E8F0;text-align:center">${renderFlag(res)}</td>` : ''}
                <td style="padding:2px 5px;border-right:1px solid #E2E8F0;text-align:center;color:#64748B;font-family:monospace">${res.unit || '-'}</td>
                <td style="padding:2px 5px;border-right:1px solid #E2E8F0;text-align:center;color:#64748B;font-family:monospace">${res.normalRange || '-'}</td>
                <td style="padding:2px 5px;text-align:center;color:#64748B;font-size:7pt">${methodVal}</td>
              </tr>`;
            }).join('\n')}
          </tbody>
        </table>
      </div>`;
  }

  // Signature blocks
  let sigHtml = '';
  if (activeSignatures.length > 0) {
    sigHtml = `
      <div style="margin-top:16px;padding-top:8px;border-top:2px solid #CBD5E1">
        <table style="width:100%;border-collapse:collapse">
          <tr>
            ${activeSignatures.map(sig => `
              <td style="text-align:center;padding:0 6px;vertical-align:top">
                <div style="height:36px;display:flex;align-items:flex-end;justify-content:center;padding-bottom:4px">
                  <span style="font-family:serif;font-style:italic;color:#94A3B8;font-size:8pt">${sig.label.split(' ')[0]}</span>
                </div>
                <div style="border-top:1.5px solid #94A3B8;padding-top:3px">
                  <p style="font-weight:800;color:#1E293B;font-size:8pt;text-transform:uppercase;margin:0;line-height:1.2">${sig.label}</p>
                  <p style="font-weight:600;color:#334155;font-size:8pt;text-transform:uppercase;margin:0;line-height:1.2">${sig.role}</p>
                  ${sig.regNo ? `<p style="font-size:6.5pt;color:#64748B;margin:0">${sig.regNo}</p>` : ''}
                </div>
              </td>
            `).join('\n')}
          </tr>
        </table>
      </div>`;
  }

  // Remarks
  const remarksHtml = report?.remarks ? `
    <div style="border:1px solid #CBD5E1;padding:6px 8px;background-color:#F8FAFC;margin-bottom:6px;border-radius:2px">
      <h4 style="font-weight:800;font-size:7pt;text-transform:uppercase;color:#1E3A5F;margin:0 0 2px 0">Pathologist Remarks:</h4>
      <p style="font-size:8pt;color:#1E293B;margin:0;line-height:1.4">${report.remarks}</p>
    </div>` : '';

  // Footer image
  const footerImgHtml = s.footerEnabled && s.footerImage
    ? `<div style="margin-bottom:8px;text-align:center;border-top:1px solid #E2E8F0;padding-top:8px">
        <img src="${s.footerImage}" style="max-height:20mm;width:auto;object-fit:contain" />
      </div>` : '';

  // Footer note
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-GB');
  const timeStr = now.toLocaleTimeString();

  return `<!DOCTYPE html>
<html><head>
<title>Pathology Report</title>
<script src="https://cdn.tailwindcss.com"></script>
<style>
  @page { size: A4 portrait; margin: 10mm 12mm; }
  body { font-family: system-ui, -apple-system, sans-serif; background: #fff; color: #000; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  table { page-break-inside: auto; }
  tr { page-break-inside: avoid; page-break-after: auto; }
  thead { display: table-header-group; }
  img { max-width: 100% !important; }
  @media print { body { padding: 0; margin: 0; } }
</style>
</head><body>
<div style="background:#fff;color:#1E293B;font-family:Arial,sans-serif;font-size:9pt;line-height:1.3">

  <!-- LETTERHEAD -->
  ${s.letterheadEnabled ? `
  <div style="margin-bottom:12px;padding-bottom:8px;border-bottom:2px solid #1E293B;text-align:center">
    ${s.letterheadImage
      ? `<div style="display:flex;justify-content:center;margin-bottom:4px"><img src="${s.letterheadImage}" style="max-width:100%;max-height:45mm;object-fit:contain" /></div>`
      : `<div>
          <h1 style="font-size:16pt;font-weight:900;color:#1E3A5F;text-transform:uppercase;letter-spacing:-0.02em;margin:0">GOVINDA PATHOLOGY</h1>
          <p style="font-size:8pt;font-weight:700;color:#1E40AF;text-transform:uppercase;letter-spacing:0.15em;margin:2px 0">& Diagnostic Center</p>
          <p style="font-size:7pt;color:#64748B;font-weight:600;margin:1px 0">ISO 9001:2015 Certified • Multi-specialty Pathology Laboratory</p>
          <p style="font-size:7pt;color:#64748B;font-weight:500;margin:1px 0">Hospital Road, Main City, Nepal | Phone: +977 1-4523800</p>
        </div>`
    }
  </div>` : ''}

  <!-- TITLE -->
  <div style="text-align:center;margin-bottom:10px">
    <h2 style="font-size:11pt;font-weight:900;text-transform:uppercase;letter-spacing:0.2em;color:#1E293B;border-bottom:1px solid #CBD5E1;padding-bottom:3px;display:inline-block;padding-left:24px;padding-right:24px;margin:0">
      ${s.reportTitle || 'PATHOLOGY REPORT'}
    </h2>
  </div>

  <!-- PATIENT INFO -->
  <table style="width:100%;border-collapse:collapse;border:1px solid #CBD5E1;margin-bottom:10px;font-size:9pt">
    <tr style="border-bottom:1px solid #E2E8F0">
      <td style="padding:3px 8px;background:#F8FAFC;font-weight:700;color:#64748B;text-transform:uppercase;font-size:7pt;width:130px;border-right:1px solid #E2E8F0">Patient Name</td>
      <td style="padding:3px 8px;font-weight:800;color:#1E293B;text-transform:uppercase;width:40%;border-right:1px solid #E2E8F0">${report?.patientName || '-'}</td>
      <td style="padding:3px 8px;background:#F8FAFC;font-weight:700;color:#64748B;text-transform:uppercase;font-size:7pt;width:90px;border-right:1px solid #E2E8F0">Lab ID No</td>
      <td style="padding:3px 8px;font-weight:800;color:#1E293B;font-family:monospace">${report?.labNo || '-'}</td>
    </tr>
    <tr style="border-bottom:1px solid #E2E8F0">
      <td style="padding:3px 8px;background:#F8FAFC;font-weight:700;color:#64748B;text-transform:uppercase;font-size:7pt;border-right:1px solid #E2E8F0">Age / Gender</td>
      <td style="padding:3px 8px;font-weight:800;color:#1E293B;text-transform:uppercase;border-right:1px solid #E2E8F0">${report?.ageGender || '-'}</td>
      <td style="padding:3px 8px;background:#F8FAFC;font-weight:700;color:#64748B;text-transform:uppercase;font-size:7pt;border-right:1px solid #E2E8F0">Reg. Date</td>
      <td style="padding:3px 8px;font-weight:600;color:#334155">${report?.entryDate || dateStr}</td>
    </tr>
    <tr style="border-bottom:1px solid #E2E8F0">
      <td style="padding:3px 8px;background:#F8FAFC;font-weight:700;color:#64748B;text-transform:uppercase;font-size:7pt;border-right:1px solid #E2E8F0">Referred By</td>
      <td style="padding:3px 8px;font-weight:800;color:#1E293B;text-transform:uppercase;border-right:1px solid #E2E8F0">${report?.refBy || 'Dr. Self'}</td>
      <td style="padding:3px 8px;background:#F8FAFC;font-weight:700;color:#64748B;text-transform:uppercase;font-size:7pt;border-right:1px solid #E2E8F0">Sample Type</td>
      <td style="padding:3px 8px;font-weight:600;color:#334155">${report?.sampleType || 'Blood / Serum'}</td>
    </tr>
    <tr>
      <td style="padding:3px 8px;background:#F8FAFC;font-weight:700;color:#64748B;text-transform:uppercase;font-size:7pt;border-right:1px solid #E2E8F0">Report Status</td>
      <td style="padding:3px 8px;font-weight:800;text-transform:uppercase;border-right:1px solid #E2E8F0"><span style="color:#065F46">${report?.status || 'Authorized'}</span></td>
      <td style="padding:3px 8px;background:#F8FAFC;font-weight:700;color:#64748B;text-transform:uppercase;font-size:7pt;border-right:1px solid #E2E8F0">Patient ID</td>
      <td style="padding:3px 8px;font-weight:600;color:#334155">${report?.patientId || '-'}</td>
    </tr>
  </table>

  <!-- TEST RESULTS -->
  ${testsHtml}

  <!-- REMARKS -->
  ${remarksHtml}

  <!-- FOOTER IMAGE -->
  ${footerImgHtml}

  <!-- SIGNATURES -->
  ${sigHtml}

  <!-- FOOTER NOTE -->
  <div style="margin-top:8px;text-align:center;font-size:7pt;color:#94A3B8;border-top:1px solid #E2E8F0;padding-top:4px;font-weight:500">
    *** End of Laboratory Report *** • Generated electronically by LIS on ${dateStr} at ${timeStr}
  </div>

</div>
<script>window.onload=function(){setTimeout(function(){window.print();window.close()},500)}</script>
</body></html>`;
}

/* ─── Main Component ────────────────────────────────────────── */

export default function ReportPreview({
  isOpen,
  onClose,
  report,
  settings: propSettings,
  template,
  data,
}: ReportPreviewProps) {
  const [settings, setSettings] = useState<PrintSettings>(() =>
    propSettings || loadPrintSettings()
  );
  const [withHeader, setWithHeader] = useState(true);
  const hasTemplate = !!template && !!data;

  useEffect(() => {
    if (propSettings) setSettings(propSettings);
  }, [propSettings]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  const handlePrint = useCallback(() => {
    const html = buildPrintHtml(report, settings, withHeader);
    try {
      const printWindow = window.open('', '', 'width=850,height=1100');
      if (printWindow) {
        printWindow.document.write(html);
        printWindow.document.close();
        return;
      }
    } catch { /* popup blocked */ }
    // Fallback: inline print
    window.print();
  }, [report, settings, withHeader]);

  if (!isOpen) return null;

  const activeSigCount = settings.signatures?.filter(s => s.active).length || 0;
  const testsToPreview = report?.tests || [];
  const totalResults = testsToPreview.reduce((sum, t) => sum + (t.results?.length || 0), 0);

  // When a template is provided, compute its pixel dimensions for the preview
  const tplPagePxW = template ? mmToPx(template.pageSize.width) : 0;
  const tplPagePxH = template ? mmToPx(template.pageSize.height) : 0;

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 50,
      backgroundColor: 'rgba(15,23,42,0.75)',
      backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 16, overflowY: 'auto',
    }}>
      <div style={{
        backgroundColor: '#FFFFFF', width: '100%', maxWidth: 960,
        borderRadius: 16, boxShadow: '0 25px 50px rgba(0,0,0,0.25)',
        border: '1px solid #CBD5E1',
        display: 'flex', flexDirection: 'column',
        maxHeight: '95vh', overflow: 'hidden',
      }}>
        {/* ── Top Control Bar ── */}
        <div style={{
          backgroundColor: '#0F172A', color: '#FFFFFF',
          padding: '10px 20px', display: 'flex',
          alignItems: 'center', justifyContent: 'space-between',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#60A5FA" strokeWidth="2">
              <path d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            <div>
              <div style={{ fontWeight: 800, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Report Preview & Print
                {hasTemplate && template && (
                  <span style={{ color: '#34D399', fontSize: '8px', marginLeft: 8, fontWeight: 600 }}>
                    Template: {template.pageSize.width}×{template.pageSize.height}mm · {template.elements.length} elements
                  </span>
                )}
              </div>
              <div style={{ fontSize: '8px', color: '#94A3B8' }}>
                Lab ID: {report?.labNo || (data?.labNo || '-')} • Patient: {report?.patientName || (data?.patientName || '-')}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {/* Letterhead toggle */}
            <label style={{
              display: 'flex', alignItems: 'center', gap: 6,
              cursor: 'pointer', backgroundColor: '#1E293B',
              padding: '4px 10px', borderRadius: 8,
              border: '1px solid #334155',
              fontSize: '10px', fontWeight: 700, color: '#CBD5E1',
              userSelect: 'none',
            }}>
              <input
                type="checkbox"
                checked={withHeader}
                onChange={e => setWithHeader(e.target.checked)}
                style={{ accentColor: '#3B82F6', cursor: 'pointer', width: 13, height: 13 }}
              />
              Include Letterhead
            </label>

            {/* Print button */}
            <button
              onClick={handlePrint}
              style={{
                backgroundColor: '#2563EB', color: '#FFFFFF', fontWeight: 800,
                padding: '6px 18px', borderRadius: 8, border: 'none',
                fontSize: '10px', textTransform: 'uppercase',
                display: 'flex', alignItems: 'center', gap: 6,
                cursor: 'pointer', boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
                transition: 'all 0.15s',
              }}
              onMouseOver={e => (e.currentTarget.style.backgroundColor = '#1D4ED8')}
              onMouseOut={e => (e.currentTarget.style.backgroundColor = '#2563EB')}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              Print Report
            </button>

            {/* Close button */}
            <button
              onClick={onClose}
              style={{
                padding: '5px', backgroundColor: 'transparent',
                border: 'none', borderRadius: 8,
                color: '#94A3B8', cursor: 'pointer',
                display: 'flex', alignItems: 'center',
                transition: 'all 0.15s',
              }}
              onMouseOver={e => { e.currentTarget.style.backgroundColor = '#1E293B'; e.currentTarget.style.color = '#FFFFFF'; }}
              onMouseOut={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#94A3B8'; }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* ── Preview Area ── */}
        <div style={{
          flex: 1, overflowY: 'auto',
          backgroundColor: '#F1F5F9',
          padding: 20,
          display: 'flex', justifyContent: 'center',
        }}>
          {hasTemplate && template ? (
            /* ═══ TEMPLATE-BASED RENDERING ═══ */
            <div style={{
              boxShadow: '0 4px 24px rgba(0,0,0,0.12)',
              border: '1px solid #CBD5E1',
              flexShrink: 0,
            }}>
              <TemplateRenderer
                template={template}
                data={data!}
                reportTests={testsToPreview}
                showFlags={settings.showFlags ?? true}
              />
            </div>
          ) : (
            /* ═══ LEGACY HARDCODED LAYOUT ═══ */
            <div style={{
              width: 210, maxWidth: '100%',
              backgroundColor: '#FFFFFF',
              boxShadow: '0 4px 24px rgba(0,0,0,0.12)',
              border: '1px solid #CBD5E1',
              padding: '16px 18px',
              fontFamily: 'Arial, sans-serif',
              fontSize: '9pt',
              color: '#1E293B',
              lineHeight: 1.3,
            }}>
              {/* ── Letterhead ── */}
              {withHeader && (
                <div style={{ marginBottom: 10, paddingBottom: 6, borderBottom: '2px solid #1E293B', textAlign: 'center' }}>
                  {settings.letterheadImage ? (
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 4 }}>
                      <img
                        src={settings.letterheadImage}
                        alt="Letterhead"
                        style={{ maxWidth: '100%', maxHeight: '40mm', objectFit: 'contain' }}
                      />
                    </div>
                  ) : (
                    <div>
                      <h1 style={{ fontSize: '14pt', fontWeight: 900, color: '#1E3A5F', textTransform: 'uppercase', letterSpacing: '-0.02em', margin: 0 }}>
                        GOVINDA PATHOLOGY
                      </h1>
                      <p style={{ fontSize: '7pt', fontWeight: 700, color: '#1E40AF', textTransform: 'uppercase', letterSpacing: '0.15em', margin: '1px 0' }}>
                        & Diagnostic Center
                      </p>
                      <p style={{ fontSize: '6.5pt', color: '#64748B', fontWeight: 600, margin: '1px 0' }}>
                        ISO 9001:2015 Certified • Multi-specialty Pathology Laboratory
                      </p>
                      <p style={{ fontSize: '6.5pt', color: '#64748B', fontWeight: 500, margin: '1px 0' }}>
                        Hospital Road, Main City, Nepal | Phone: +977 1-4523800
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* ── Title ── */}
              <div style={{ textAlign: 'center', marginBottom: 8 }}>
                <h2 style={{
                  fontSize: '10pt', fontWeight: 900, textTransform: 'uppercase',
                  letterSpacing: '0.2em', color: '#1E293B',
                  borderBottom: '1px solid #CBD5E1', paddingBottom: 2,
                  display: 'inline-block', paddingLeft: 20, paddingRight: 20, margin: 0,
                }}>
                  {settings.reportTitle || 'PATHOLOGY REPORT'}
                </h2>
              </div>

              {/* ── Patient Info Grid ── */}
              <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #CBD5E1', marginBottom: 8, fontSize: '8pt' }}>
                <tbody>
                  <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={labelCellStyle}>Patient Name</td>
                    <td style={{ ...valueCellStyle, textTransform: 'uppercase', fontWeight: 800 }}>{report?.patientName || '-'}</td>
                    <td style={labelCellStyle}>Lab ID No</td>
                    <td style={{ ...valueCellStyle, fontFamily: 'monospace', fontWeight: 800 }}>{report?.labNo || '-'}</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={labelCellStyle}>Age / Gender</td>
                    <td style={{ ...valueCellStyle, textTransform: 'uppercase', fontWeight: 800 }}>{report?.ageGender || '-'}</td>
                    <td style={labelCellStyle}>Reg. Date</td>
                    <td style={{ ...valueCellStyle, fontWeight: 600 }}>{report?.entryDate || new Date().toLocaleDateString('en-GB')}</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={labelCellStyle}>Referred By</td>
                    <td style={{ ...valueCellStyle, textTransform: 'uppercase', fontWeight: 800 }}>{report?.refBy || 'Dr. Self'}</td>
                    <td style={labelCellStyle}>Sample Type</td>
                    <td style={{ ...valueCellStyle, fontWeight: 600 }}>{report?.sampleType || 'Blood / Serum'}</td>
                  </tr>
                  <tr>
                    <td style={{ ...labelCellStyle, borderBottom: 'none' }}>Report Status</td>
                    <td style={{ ...valueCellStyle, borderBottom: 'none', textTransform: 'uppercase', fontWeight: 800 }}>
                      <span style={{ color: '#065F46' }}>{report?.status || 'Authorized'}</span>
                    </td>
                    <td style={{ ...labelCellStyle, borderBottom: 'none' }}>Patient ID</td>
                    <td style={{ ...valueCellStyle, borderBottom: 'none', fontWeight: 600 }}>{report?.patientId || '-'}</td>
                  </tr>
                </tbody>
              </table>

              {/* ── Test Results ── */}
              {testsToPreview.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 20, color: '#94A3B8', fontStyle: 'italic', fontSize: '8pt' }}>
                  No test data available
                </div>
              ) : (
                testsToPreview.map((test, tIdx) => {
                  const validResults = (test.results || []).filter((r: any) => {
                    if (r.isHeader) return true;
                    const val = r.result;
                    return val !== null && val !== undefined && String(val).trim() !== '';
                  });
                  if (validResults.length === 0) return null;

                  const deptName = test.department || getDepartmentName(test.name);

                  return (
                    <div key={tIdx} style={{ marginBottom: 10 }}>
                      {deptName && (
                        <div style={{ textAlign: 'center', marginBottom: 4, paddingBottom: 2, borderBottom: '2px solid #1E293B' }}>
                          <h3 style={{ fontSize: '8pt', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.15em', color: '#1E3A5F', margin: 0 }}>
                            {deptName}
                          </h3>
                        </div>
                      )}

                      <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #CBD5E1', fontSize: '7.5pt' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#F1F5F9', borderBottom: '2px solid #334155' }}>
                            <th style={thCellStyle}>#</th>
                            <th style={{ ...thCellStyle, textAlign: 'left' }}>Test Parameter</th>
                            <th style={thCellStyle}>Result</th>
                            {settings.showFlags && <th style={thCellStyle}>Flag</th>}
                            <th style={thCellStyle}>Unit</th>
                            <th style={thCellStyle}>Ref. Range</th>
                            <th style={{ ...thCellStyle, borderRight: 'none' }}>Method</th>
                          </tr>
                        </thead>
                        <tbody>
                          {validResults.map((res: any, rIdx: number) => {
                            if (res.isHeader) {
                              return (
                                <tr key={rIdx} style={{ backgroundColor: '#F0FDFA' }}>
                                  <td colSpan={settings.showFlags ? 7 : 6} style={{
                                    padding: '2px 8px', fontWeight: 700, fontSize: '7pt',
                                    color: '#1E3A5F', borderBottom: '1px solid #CCFBF1',
                                  }}>
                                    {res.name}
                                  </td>
                                </tr>
                              );
                            }

                            const methodVal = res.method || test.method || 'Automated Analyzer';
                            const flag = res.flag || getFlagStatus(res, res.result);
                            const flagDisp = getFlagDisplay(flag);
                            const isAbnormal = flag === 'HIGH' || flag === 'LOW';
                            const isEven = rIdx % 2 === 0;

                            return (
                              <tr key={rIdx} style={{ backgroundColor: isEven ? '#FFFFFF' : '#F8FAFC' }}>
                                <td style={bodyCellStyle('#94A3B8', 700)}>{rIdx + 1}</td>
                                <td style={{ ...bodyCellStyle('#1E293B', 600), textAlign: 'left', borderRight: '1px solid #E2E8F0' }}>
                                  {res.name}
                                </td>
                                <td style={{
                                  ...bodyCellStyle(isAbnormal ? '#BE123C' : '#1E293B', isAbnormal ? 700 : 500),
                                  fontFamily: 'monospace', borderRight: '1px solid #E2E8F0',
                                }}>
                                  {res.result}
                                </td>
                                {settings.showFlags && (
                                  <td style={{
                                    ...bodyCellStyle(flagDisp.color, settings.boldFlags ? 800 : 600),
                                    backgroundColor: flagDisp.bg,
                                    fontSize: '6.5pt', borderRight: '1px solid #E2E8F0',
                                  }}>
                                    {flagDisp.label}
                                  </td>
                                )}
                                <td style={{ ...bodyCellStyle('#64748B', 500), fontFamily: 'monospace', borderRight: '1px solid #E2E8F0' }}>
                                  {res.unit || '-'}
                                </td>
                                <td style={{ ...bodyCellStyle('#64748B', 500), fontFamily: 'monospace', borderRight: '1px solid #E2E8F0' }}>
                                  {res.normalRange || '-'}
                                </td>
                                <td style={{ ...bodyCellStyle('#64748B', 500), fontSize: '7pt', borderRight: 'none', textAlign: 'center' }}>
                                  {methodVal}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  );
                })
              )}

              {/* ── Remarks ── */}
              {report?.remarks && (
                <div style={{ border: '1px solid #CBD5E1', padding: '5px 8px', backgroundColor: '#F8FAFC', marginBottom: 6, borderRadius: 2 }}>
                  <h4 style={{ fontWeight: 800, fontSize: '6.5pt', textTransform: 'uppercase', color: '#1E3A5F', margin: '0 0 1px 0' }}>
                    Pathologist Remarks:
                  </h4>
                  <p style={{ fontSize: '7.5pt', color: '#1E293B', margin: 0, lineHeight: 1.4 }}>{report.remarks}</p>
                </div>
              )}

              {/* ── Footer Image ── */}
              {settings.footerEnabled && settings.footerImage && (
                <div style={{ marginBottom: 6, textAlign: 'center', borderTop: '1px solid #E2E8F0', paddingTop: 6 }}>
                  <img src={settings.footerImage} style={{ maxHeight: '18mm', width: 'auto', objectFit: 'contain' }} alt="Footer" />
                </div>
              )}

              {/* ── Signatures ── */}
              {activeSigCount > 0 && (
                <div style={{ marginTop: 12, paddingTop: 6, borderTop: '2px solid #CBD5E1' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <tr>
                      {(settings.signatures || []).filter(s => s.active).map(sig => (
                        <td key={sig.id} style={{ textAlign: 'center', padding: '0 4px', verticalAlign: 'top' }}>
                          <div style={{ height: 30, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 3 }}>
                            <span style={{ fontFamily: 'serif', fontStyle: 'italic', color: '#94A3B8', fontSize: '7pt' }}>
                              {sig.label.split(' ')[0]}
                            </span>
                          </div>
                          <div style={{ borderTop: '1.5px solid #94A3B8', paddingTop: 2 }}>
                            <p style={{ fontWeight: 800, color: '#1E293B', fontSize: '7pt', textTransform: 'uppercase', margin: 0, lineHeight: 1.2 }}>
                              {sig.label}
                            </p>
                            <p style={{ fontWeight: 600, color: '#334155', fontSize: '7pt', textTransform: 'uppercase', margin: 0, lineHeight: 1.2 }}>
                              {sig.role}
                            </p>
                            {sig.regNo && (
                              <p style={{ fontSize: '6pt', color: '#64748B', margin: 0 }}>{sig.regNo}</p>
                            )}
                          </div>
                        </td>
                      ))}
                    </tr>
                  </table>
                </div>
              )}

              {/* ── Footer Note ── */}
              <div style={{
                marginTop: 6, textAlign: 'center', fontSize: '6.5pt', color: '#94A3B8',
                borderTop: '1px solid #E2E8F0', paddingTop: 3, fontWeight: 500,
              }}>
                *** End of Laboratory Report *** • Generated electronically by LIS on {new Date().toLocaleDateString('en-GB')}
              </div>
            </div>
          )}
        </div>

        {/* ── Bottom Bar ── */}
        {!hasTemplate && (
          <div style={{
            backgroundColor: '#1E293B', padding: '8px 20px',
            display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
            flexShrink: 0, borderTop: '1px solid #334155',
          }}>
            <span style={{ fontSize: '8px', color: '#64748B', marginRight: 16, fontWeight: 500 }}>
              {testsToPreview.length} test{testsToPreview.length !== 1 ? 's' : ''} · {totalResults} parameters · {activeSigCount} signature{activeSigCount !== 1 ? 's' : ''}
            </span>
            <button
              onClick={onClose}
              style={{
                padding: '5px 18px', backgroundColor: 'rgba(255,255,255,0.08)',
                color: '#FFFFFF', border: 'none', borderRadius: 8,
                fontSize: '9px', fontWeight: 700, textTransform: 'uppercase',
                cursor: 'pointer', transition: 'all 0.15s',
              }}
              onMouseOver={e => { e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.15)'; }}
              onMouseOut={e => { e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.08)'; }}
            >
              Close Preview
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Inline style helpers ──────────────────────────────────── */

const labelCellStyle: React.CSSProperties = {
  padding: '2.5px 8px',
  backgroundColor: '#F8FAFC',
  fontWeight: 700,
  color: '#64748B',
  textTransform: 'uppercase',
  fontSize: '6.5pt',
  width: 100,
  borderRight: '1px solid #E2E8F0',
  borderBottom: '1px solid #E2E8F0',
};

const valueCellStyle: React.CSSProperties = {
  padding: '2.5px 8px',
  color: '#1E293B',
  borderRight: '1px solid #E2E8F0',
  borderBottom: '1px solid #E2E8F0',
  fontSize: '8pt',
};

const thCellStyle: React.CSSProperties = {
  padding: '2px 5px',
  borderRight: '1px solid #CBD5E1',
  textAlign: 'center',
  fontSize: '6.5pt',
  fontWeight: 700,
  textTransform: 'uppercase',
  color: '#475569',
};

/* ─── DEFAULT_REPORT_TEMPLATE — exported for TemplateBuilder compatibility ─ */
import type { TemplateContent } from '../lib/templateTypes';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import BarcodeRenderer from './BarcodeRenderer';

export const DEFAULT_REPORT_TEMPLATE: TemplateContent = {
  pageSize: { width: 210, height: 297, label: 'A4 (210×297mm)' },
  elements: [
    { id: 'letterhead', type: 'image', x: 0, y: 0, width: 210, height: 38, dynamicField: 'labLetterhead', section: 'header', hideWhenEmpty: true },
    { id: 'org-name', type: 'text', x: 15, y: 8, width: 130, height: 7, dynamicField: 'orgName', formatting: { fontSize: 14, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#0D9488', fontFamily: 'Arial' }, section: 'header' },
    { id: 'rep-divider', type: 'line', x: 15, y: 30, width: 180, height: 1.5, backgroundColor: '#0D9488', section: 'header' },
    { id: 'rep-title', type: 'text', x: 15, y: 33, width: 180, height: 7, content: 'CLINICAL LABORATORY REPORT', formatting: { fontSize: 14, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'center', color: '#1E293B', fontFamily: 'Arial' }, section: 'header' },
    { id: 'patient-name', type: 'text', x: 15, y: 44, width: 90, height: 6, dynamicField: 'patientName', formatting: { fontSize: 10, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#1E293B', fontFamily: 'Arial' }, section: 'content' },
    { id: 'age-sex', type: 'text', x: 15, y: 51, width: 50, height: 4, dynamicField: 'ageSex', formatting: { fontSize: 8, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#475569', fontFamily: 'Arial' }, section: 'content' },
    { id: 'lab-no', type: 'text', x: 110, y: 44, width: 80, height: 5, dynamicField: 'labNo', formatting: { fontSize: 9, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'right', color: '#0F766E', fontFamily: 'monospace' }, section: 'content' },
    { id: 'results-heading', type: 'text', x: 15, y: 60, width: 180, height: 5, content: 'LABORATORY RESULTS', formatting: { fontSize: 9.5, fontWeight: 'bold', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#0D9488', fontFamily: 'Arial' }, section: 'content' },
    { id: 'results-table', type: 'text', x: 15, y: 68, width: 180, height: 140, dynamicField: 'resultsTable', formatting: { fontSize: 8, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'left', color: '#1E293B', fontFamily: 'Arial' }, section: 'content' },
    { id: 'sig-divider', type: 'line', x: 15, y: 220, width: 180, height: 0.5, backgroundColor: '#E2E8F0', section: 'footer' },
    { id: 'sig-1', type: 'text', x: 15, y: 226, width: 55, height: 8, dynamicField: 'signature1', formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'center', color: '#1E293B', fontFamily: 'Arial' }, section: 'footer' },
    { id: 'sig-2', type: 'text', x: 78, y: 226, width: 55, height: 8, dynamicField: 'signature2', formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'center', color: '#1E293B', fontFamily: 'Arial' }, section: 'footer' },
    { id: 'sig-3', type: 'text', x: 141, y: 226, width: 55, height: 8, dynamicField: 'signature3', formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', textAlign: 'center', color: '#1E293B', fontFamily: 'Arial' }, section: 'footer' },
    { id: 'footer-note', type: 'text', x: 15, y: 247, width: 180, height: 6, dynamicField: 'footer', formatting: { fontSize: 7, fontWeight: 'normal', fontStyle: 'italic', textDecoration: 'none', textAlign: 'center', color: '#94A3B8', fontFamily: 'Arial' }, section: 'footer' },
  ],
};

function bodyCellStyle(color: string, weight: number): React.CSSProperties {
  return {
    padding: '2px 5px',
    borderRight: '1px solid #E2E8F0',
    borderBottom: '1px solid #E2E8F0',
    textAlign: 'center',
    fontSize: '7pt',
    fontWeight: weight,
    color: color,
  };
}
