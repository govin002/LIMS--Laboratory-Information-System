/* ─── Shared Report Helper Utilities ──────────────────────────── *
 * Used by LaboratoryResultEntry, ResultVerification, and       *
 * ResultVerificationPage for building and rendering reports.    *
 * ─────────────────────────────────────────────────────────────── */

import { useMemo } from 'react';

/* ═══════════════════════════════════════════════════════════════
   Department Name Detection (same as labro reference)
   ═══════════════════════════════════════════════════════════════ */

/**
 * Maps a test name to its department section heading.
 * NOTE: mirrored in the backend PDF generator (`departmentName()` in
 * `backend/src/pdf-export/pdf-export.service.ts`) so the downloaded PDF
 * groups tests under the same headings as the on-screen preview — keep
 * both in sync.
 */
export function getDepartmentName(testName = ''): string {
  const name = String(testName).toUpperCase().trim();

  if (
    name.includes('CBC') || name.includes('HAEMATOLOGY') ||
    name.includes('HEMATOLOGY') || name.includes('BLOOD COUNT') ||
    name.includes('HEMOGRAM') || name.includes('ESR') ||
    name.includes('BLOOD GROUP') || name.includes('PBF') ||
    name.includes('PERIPHERAL') || name.includes('EOSINOPHIL') ||
    name.includes('RETICULOCYTE') || name.includes('PT/INR') ||
    name.includes('APTT') || name.includes('COAGULATION') ||
    name.includes('BLEEDING') || name.includes('CLOTTING') ||
    name.includes('PLATELET') || name.includes('HEMOGLOBIN') ||
    name.includes('HB')
  ) return 'HAEMATOLOGY REPORT';

  if (
    name.includes('LFT') || name.includes('LIVER') ||
    name.includes('KFT') || name.includes('RENAL') ||
    name.includes('KIDNEY') || name.includes('LIPID') ||
    name.includes('BIOCHEMISTRY') || name.includes('SUGAR') ||
    name.includes('GLUCOSE') || name.includes('HBA1C') ||
    name.includes('UREA') || name.includes('CREATININE') ||
    name.includes('ELECTROLYTE') || name.includes('CHOLESTEROL') ||
    name.includes('TRIGLYCERIDE') || name.includes('AMYLASE') ||
    name.includes('LIPASE') || name.includes('LDH') ||
    name.includes('BILIRUBIN') || name.includes('SGOT') ||
    name.includes('SGPT') || name.includes('CALCIUM') ||
    name.includes('URIC') || name.includes('PROTEIN') ||
    name.includes('ALBUMIN')
  ) return 'BIOCHEMISTRY REPORT';

  if (
    name.includes('URINE') || name.includes('STOOL') ||
    name.includes('SEMEN') || name.includes('PATHOLOGY') ||
    name.includes('FLUID') || name.includes('SPUTUM') ||
    name.includes('CSF')
  ) return 'CLINICAL PATHOLOGY REPORT';

  if (
    name.includes('THYROID') || name.includes('T3') ||
    name.includes('T4') || name.includes('TSH') ||
    name.includes('SEROLOGY') || name.includes('IMMUNOLOGY') ||
    name.includes('HBSAG') || name.includes('HIV') ||
    name.includes('HCV') || name.includes('DENGUE') ||
    name.includes('WIDAL') || name.includes('CRP') ||
    name.includes('RA FACTOR') || name.includes('ASO') ||
    name.includes('VITAMIN') || name.includes('FERRITIN') ||
    name.includes('HORMONE') || name.includes('PSA') ||
    name.includes('TYPHOID') || name.includes('MALARIA')
  ) return 'IMMUNOLOGY & SEROLOGY REPORT';

  if (
    name.includes('CULTURE') || name.includes('MICROBIOLOGY') ||
    name.includes('STAIN') || name.includes('AFB') ||
    name.includes('GRAM') || name.includes('SWAB')
  ) return 'MICROBIOLOGY REPORT';

  if (
    name.includes('HISTO') || name.includes('CYTO') ||
    name.includes('PAP') || name.includes('FNAC') ||
    name.includes('BIOPSY')
  ) return 'HISTOPATHOLOGY & CYTOLOGY REPORT';

  return 'PATHOLOGY REPORT';
}

/* ═══════════════════════════════════════════════════════════════
   Workflow transition guard (client-side mirror)
   ═══════════════════════════════════════════════════════════════ */

/**
 * Client-side mirror of the backend WorkflowStateMachine: whether a bill item
 * with `fromStatus` may be saved directly to `toStatus`. Used to skip items
 * that cannot transition (e.g. an already-AUTHORIZED report cannot be
 * re-verified) instead of failing the whole batch. The backend remains the
 * source of truth and validates unconditionally.
 *
 * Self-transitions are intentionally excluded (they are no-op in-place saves).
 */

/* ═══════════════════════════════════════════════════════════════
   Gender matching for parameters (same as labro reference)
   ═══════════════════════════════════════════════════════════════ */

/**
 * Canonicalize a gender value to a single letter so parameter gender can be
 * compared against patient sex regardless of the stored format. Old/imported
 * data often uses 'M'/'F' while the catalog UI uses 'Male'/'Female'/'Both'.
 * Anything unrecognized falls back to 'both' (visible) so no parameter is
 * silently hidden due to a data quirk.
 */
export function normalizeGender(g?: string | null): 'm' | 'f' | 'o' | 'both' {
  const s = (g || '').trim().toLowerCase();
  if (!s || s === 'both' || s === 'b' || s === 'unisex' || s === 'all' || s === 'na' || s === 'n/a') return 'both';
  if (s === 'm' || s.startsWith('male')) return 'm';
  if (s === 'f' || s.startsWith('female')) return 'f';
  if (s === 'o' || s.startsWith('other')) return 'o';
  return 'both';
}

/** Whether a parameter marked `paramGender` should be shown for a patient of `patientSex`. */
export function isParameterVisibleForSex(
  paramGender: string | undefined | null,
  patientSex: string | undefined | null,
): boolean {
  const pg = normalizeGender(paramGender);
  if (pg === 'both') return true;
  const ps = normalizeGender(patientSex);
  if (pg === 'o') return ps === 'o';
  return pg === ps;
}

/* ═══════════════════════════════════════════════════════════════
   Flag Status Computation (same as labro reference)
   ═══════════════════════════════════════════════════════════════ */

export function getFlagStatus(result: any, value: any): string | null {
  if (value === undefined || value === null || value === '' ||
      result?.isHeader || !result?.normalRange) return null;

  const cleanValue = value.toString().replace(/,/g, '');
  const numValue = parseFloat(cleanValue);
  if (isNaN(numValue)) return null;

  const range = result.normalRange.trim();

  if (range.startsWith('<')) {
    const maxVal = parseFloat(range.replace('<', '').trim());
    if (!isNaN(maxVal)) return numValue >= maxVal ? 'HIGH' : null;
  }

  if (range.startsWith('>')) {
    const minVal = parseFloat(range.replace('>', '').trim());
    if (!isNaN(minVal)) return numValue <= minVal ? 'LOW' : null;
  }

  if (range.includes('-')) {
    const parts = range.split('-');
    if (parts.length === 2) {
      const minVal = parseFloat(parts[0].trim());
      const maxVal = parseFloat(parts[1].trim());
      if (!isNaN(minVal) && !isNaN(maxVal)) {
        if (numValue < minVal) return 'LOW';
        if (numValue > maxVal) return 'HIGH';
      }
    }
  }

  return null;
}



/* ═══════════════════════════════════════════════════════════════
   Flag Display Helpers
   ═══════════════════════════════════════════════════════════════ */

export type FlagLevel = 'high' | 'low' | 'normal' | 'unknown';

export function getFlagDisplay(flag: string | null): {
  label: string; color: string; bg: string; icon: string;
} {
  if (flag === 'HIGH')
    return { label: '↑ HIGH', color: '#BE123C', bg: '#FFE4E6', icon: '↑' };
  if (flag === 'LOW')
    return { label: '↓ LOW', color: '#1D4ED8', bg: '#DBEAFE', icon: '↓' };
  return { label: '', color: '#94A3B8', bg: 'transparent', icon: '' };
}

/* ═══════════════════════════════════════════════════════════════
   Results Table Component (TSV → table)
   ═══════════════════════════════════════════════════════════════ */

export interface ResultsTableProps {
  tsvData: string;
  showFlags?: boolean;
  boldFlags?: boolean;
  compact?: boolean;
}

export function ResultsTable({
  tsvData,
  showFlags = true,
  boldFlags = true,
  compact = false,
}: ResultsTableProps) {
  const rows = useMemo(() => {
    return tsvData.split('\n').filter(Boolean).map(l => l.split('\t'));
  }, [tsvData]);

  const visibleCols = showFlags ? 6 : 5;
  // Treat any single-column row as a group header (test name or section heading)
  const isGroupHeader = (row: string[]) => row.length < 2 && row[0]?.trim()?.length > 0;

  const cellStyle: React.CSSProperties = {
    padding: compact ? '1.5px 4px' : '2.5px 6px',
    borderBottom: '1px solid #E2E8F0',
    borderRight: '1px solid #E2E8F0',
    fontSize: compact ? '6.5pt' : '7.5pt',
    fontFamily: 'Arial, sans-serif',
  };

  const thStyle: React.CSSProperties = {
    ...cellStyle,
    fontWeight: 700,
    backgroundColor: '#F1F5F9',
    color: '#475569',
    borderBottom: '2px solid #334155',
    textTransform: 'uppercase',
    fontSize: compact ? '6pt' : '7pt',
    letterSpacing: '0.3px',
    textAlign: 'center',
  };

  return (
    <table style={{
      width: '100%', borderCollapse: 'collapse',
      border: '1px solid #CBD5E1',
      fontFamily: 'Arial, sans-serif',
    }}>
      <thead>
        <tr>
          <th style={{ ...thStyle, width: '5%' }}>#</th>
          <th style={{ ...thStyle, textAlign: 'left' }}>Test Parameter</th>
          <th style={{ ...thStyle, width: '13%' }}>Result</th>
          {showFlags && <th style={{ ...thStyle, width: '9%' }}>Flag</th>}
          <th style={{ ...thStyle, width: '11%' }}>Unit</th>
          <th style={{ ...thStyle, width: '18%' }}>Ref. Range</th>
          <th style={{ ...thStyle, width: '14%', borderRight: 'none' }}>Method</th>
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 ? (
          <tr>
            <td colSpan={visibleCols + 1} style={{
              ...cellStyle, padding: '12px 6px', textAlign: 'center',
              color: '#94A3B8', fontStyle: 'italic', borderRight: 'none',
            }}>
              No results entered yet
            </td>
          </tr>
        ) : (() => {
          let rowNum = 1;
          return rows.map((cols, idx) => {
          // Check if previous row was also a group header (to detect first test section)
          const prevIsGroup = idx > 0 && rows[idx - 1].length < 2;
          if (isGroupHeader(cols)) {
            rowNum = 1; // Reset counter for each test section
            const isNotFirstSection = !prevIsGroup && idx > 0;
            return (
              <tr key={idx}>
                <td colSpan={visibleCols + 1} style={{
                  padding: isNotFirstSection ? '8px 8px 4px 8px' : '4px 8px',
                  fontWeight: 800,
                  fontSize: compact ? '7pt' : '8pt',
                  color: '#1E3A5F', backgroundColor: '#F0FDFA',
                  borderBottom: '1px solid #CCFBF1',
                  borderTop: isNotFirstSection ? '2.5px solid #94A3B8' : 'none',
                  borderRight: 'none',
                  letterSpacing: '0.05em',
                  textTransform: 'uppercase',
                  fontFamily: 'Arial, sans-serif',
                }}>
                  {cols[0]}
                </td>
              </tr>
            );
          }

          const name = cols[0] || '';
          const value = cols[1] || '';
          const range = cols[2] || '';
          const unit = cols[3] || '';
          const method = cols[4] || '';

          const flag = getFlagStatus({ normalRange: range }, value);
          const flagDisp = getFlagDisplay(flag);
          const isAbnormal = flag === 'HIGH' || flag === 'LOW';
          const currentNum = rowNum++;
          const isEven = currentNum % 2 === 0;
          const boldClass = boldFlags ? 'font-black' : 'font-bold';

          return (
            <tr key={idx} style={{ backgroundColor: isEven ? '#FFFFFF' : '#F8FAFC' }}>
              <td style={{ ...cellStyle, textAlign: 'center', color: '#94A3B8', fontWeight: 700 }}>
                {currentNum}
              </td>
              <td style={{ ...cellStyle, fontWeight: 600, color: '#1E293B' }}>
                {name}
              </td>
              <td style={{
                ...cellStyle, textAlign: 'center', fontFamily: 'monospace',
                fontWeight: isAbnormal ? 700 : 500,
                color: isAbnormal ? '#BE123C' : '#1E293B',
              }}>
                {value}
              </td>
              {showFlags && (
                <td style={{
                  ...cellStyle, textAlign: 'center',
                  color: flagDisp.color, backgroundColor: flagDisp.bg,
                  fontWeight: boldFlags ? 800 : 600,
                  fontSize: compact ? '6pt' : '7pt',
                }}>
                  {flagDisp.label}
                </td>
              )}
              <td style={{ ...cellStyle, textAlign: 'center', color: '#64748B', fontFamily: 'monospace' }}>
                {unit || '-'}
              </td>
              <td style={{ ...cellStyle, textAlign: 'center', color: '#64748B', fontFamily: 'monospace' }}>
                {range || '-'}
              </td>
              <td style={{ ...cellStyle, textAlign: 'center', color: '#64748B', fontSize: compact ? '6pt' : '7pt', borderRight: 'none' }}>
                {method || '-'}
              </td>
            </tr>
          );
          });
        })()}
      </tbody>
    </table>
  );
}

/* ═══════════════════════════════════════════════════════════════
   Culture / AST Sensitivity Table
   ═══════════════════════════════════════════════════════════════ */

export interface CultureAstData {
  organismName: string;
  growth: string;
  colonyCount: string;
  remarks: string;
  astResults: Array<{
    antibioticName: string;
    susceptibility: string;
    micValue: string;
  }>;
}

export interface CultureAstTableProps {
  findings: CultureAstData[];
  title?: string;
}

export function CultureAstTable({ findings, title = 'CULTURE / ANTIBIOTIC SENSITIVITY TEST' }: CultureAstTableProps) {
  if (!findings || findings.length === 0) return null;

  const allAntibiotics = useMemo(() => {
    const set = new Set<string>();
    for (const f of findings)
      for (const ast of f.astResults)
        if (ast.antibioticName) set.add(ast.antibioticName);
    return Array.from(set);
  }, [findings]);

  const suscStyle = (s: string) => {
    switch (s?.toUpperCase()) {
      case 'SENSITIVE': case 'S': return { color: '#065F46', bg: '#D1FAE5', label: 'S' };
      case 'INTERMEDIATE': case 'I': return { color: '#92400E', bg: '#FEF3C7', label: 'I' };
      case 'RESISTANT': case 'R': return { color: '#991B1B', bg: '#FEE2E2', label: 'R' };
      default: return { color: '#6B7280', bg: '#F3F4F6', label: s || '-' };
    }
  };

  const c: React.CSSProperties = { padding: '3px 6px', borderBottom: '1px solid #E2E8F0', borderRight: '1px solid #E2E8F0', fontSize: '7pt', fontFamily: 'Arial, sans-serif' };
  const hdr: React.CSSProperties = { ...c, fontWeight: 700, backgroundColor: '#F1F5F9', color: '#475569', borderBottom: '2px solid #334155', textTransform: 'uppercase', fontSize: '6.5pt', letterSpacing: '0.3px', textAlign: 'center' };

  return (
    <div style={{ width: '100%', marginBottom: 8 }}>
      <div style={{ fontSize: '8pt', fontWeight: 700, color: '#1E3A5F', marginBottom: 4, fontFamily: 'Arial, sans-serif' }}>
        {title}
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #CBD5E1', fontFamily: 'Arial, sans-serif' }}>
        <thead>
          <tr>
            <th style={{ ...hdr, textAlign: 'left', minWidth: 100 }}>Organism</th>
            <th style={{ ...hdr, minWidth: 55 }}>Growth</th>
            <th style={{ ...hdr, minWidth: 45 }}>Colony</th>
            {allAntibiotics.map(ab => <th key={ab} style={{ ...hdr, minWidth: 55 }}>{ab}</th>)}
            <th style={{ ...hdr, minWidth: 70, borderRight: 'none' }}>Remarks</th>
          </tr>
        </thead>
        <tbody>
          {findings.map((f, idx) => (
            <tr key={idx} style={{ backgroundColor: idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC' }}>
              <td style={{ ...c, fontWeight: 600, color: '#1E293B' }}>{f.organismName}</td>
              <td style={{ ...c, textAlign: 'center' }}>{f.growth || '-'}</td>
              <td style={{ ...c, textAlign: 'center' }}>{f.colonyCount || '-'}</td>
              {allAntibiotics.map(ab => {
                const ast = f.astResults.find(a => a.antibioticName === ab);
                const sc = suscStyle(ast?.susceptibility || '');
                return (
                  <td key={ab} style={{ ...c, textAlign: 'center' }}>
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                      padding: '1px 6px', borderRadius: 3, fontSize: '6pt', fontWeight: 700,
                      color: sc.color, backgroundColor: sc.bg, minWidth: 18,
                    }}>{sc.label}</span>
                  </td>
                );
              })}
              <td style={{ ...c, borderRight: 'none', color: '#94A3B8', fontStyle: 'italic', fontSize: '6.5pt' }}>
                {f.remarks || ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   Build TSV string from test parameters
   ═══════════════════════════════════════════════════════════════ */

export function buildResultsTableTSV(
  params: any[],
  values: Record<string, string>,
  rems: Record<string, string>,
  patientSex: string,
  methodMap: Record<string, string>,
  defaultMethodId: string,
): string {
  if (!params.length) return '';
  const rows: string[] = [];
  for (const p of params) {
    if (p.isHeading) {
      rows.push(p.name);
    } else {
      if (!isParameterVisibleForSex(p.gender, patientSex)) continue;
      const val = values[p.id] || '';
      if (!val) continue; // un-entered parameters are ignored on the report
      const range = p.referenceRange || '-';
      const unitName = p.unit || '';
      const methodName = methodMap[defaultMethodId] || defaultMethodId;
      const remark = rems[p.id] || '';
      const decimalPlaces = p.decimalPlaces ?? '';
      rows.push(`${p.name}\t${val}\t${range}\t${unitName}\t${methodName}\t${remark}\t${decimalPlaces}`);
    }
  }
  return rows.join('\n');
}

/* ═══════════════════════════════════════════════════════════════
   Build Culture/AST data
   ═══════════════════════════════════════════════════════════════ */

export function buildCultureAstData(
  cultureFindings: any[],
  antibioticsMap: Record<string, any>,
  organismsList: any[],
): CultureAstData[] {
  if (!cultureFindings || cultureFindings.length === 0) return [];
  return cultureFindings.map((cf: any) => {
    const organismObj = organismsList.find((o: any) => o.id === cf.organismId);
    const organismName = cf.organism?.name || organismObj?.name || cf.organismId || 'Unknown';
    const astResults = (cf.astResults || []).map((ast: any) => {
      const abObj = antibioticsMap[ast.antibioticId];
      const antibioticName = ast.antibiotic?.name || abObj?.name || abObj?.code || ast.antibioticId;
      return { antibioticName, susceptibility: ast.susceptibility || '', micValue: ast.micValue || '' };
    });
    return { organismName, growth: cf.growth || '', colonyCount: cf.colonyCount || '', remarks: cf.remarks || '', astResults };
  });
}

/* ═══════════════════════════════════════════════════════════════
   Legacy: Build plain-text culture AST string
   ═══════════════════════════════════════════════════════════════ */

/* ═══════════════════════════════════════════════════════════════
   Build Report Object for report PDF export
   ═══════════════════════════════════════════════════════════════ */

/** Convert bill/item/values into the structured report object for PDF export.
 * Accepts a per-item values/remarks map so ALL items in a bill are shown together.
 */
export function buildReportObject(
  bill: any,
  itemOrItems: any | any[],
  valuesOrMap: Record<string, string> | Record<string, Record<string, string>> = {},
  remsOrMap: Record<string, string> | Record<string, Record<string, string>> = {},
  methods: Record<string, string> = {},
): any {
  const patient = bill?.patient || {};

  // Normalize: determine if we're dealing with a single item or multiple items
  const items = Array.isArray(itemOrItems) ? itemOrItems : (itemOrItems ? [itemOrItems] : []);
  const isMulti = Array.isArray(itemOrItems);

  const buildTestResults = (testItem: any) => {
    const params = testItem?.test?.parameters || [];
    const defaultMethodId = testItem?.test?.methodId || '';

    // Get the right values/remarks for this item
    const itemValues: Record<string, string> = isMulti
      ? (valuesOrMap as Record<string, Record<string, string>>)[testItem.id] || {}
      : (valuesOrMap as Record<string, string>);
    const itemRems: Record<string, string> = isMulti
      ? (remsOrMap as Record<string, Record<string, string>>)[testItem.id] || {}
      : (remsOrMap as Record<string, string>);

    const results = params.map((p: any) => {
      if (p.isHeading) {
        return { isHeader: true, name: p.name };
      }
      if (!isParameterVisibleForSex(p.gender, patient.sex)) {
        return null;
      }
      const val = itemValues[p.id] || '';
      const methodName = methods[defaultMethodId] || defaultMethodId || '';
      return {
        isHeader: false,
        name: p.name,
        result: val,
        unit: p.unit || '',
        normalRange: p.referenceRange || '',
        method: methodName,
        flag: null, // computed during PDF export
      };
    }).filter(Boolean);

    return {
      name: testItem?.test?.name || 'Test',
      department: testItem?.test?.department || '',
      method: testItem?.test?.method || methods[defaultMethodId] || '',
      results,
    };
  };

  // Build tests array from ALL items
  const tests = items.map(item => buildTestResults(item));

  // Get global remarks from first item (or from the old-style flat remarks)
  const globalRemarks = isMulti
    ? '' // multi-item mode: no global remarks
    : (remsOrMap as Record<string, string>)['_global'] || '';

  return {
    patientName: `${patient.title || ''} ${patient.firstName || ''} ${patient.lastName || ''}`.trim() || patient.name || '',
    ageGender: `${patient.age || ''}${patient.ageUnit || ''}/${patient.sex?.charAt(0) || ''}`,
    labNo: bill?.labNo || '',
    reportNo: bill?.billNo || '',
    entryDate: bill?.billedAt ? new Date(bill.billedAt).toLocaleDateString('en-GB') : '',
    refBy: patient.refDoctor || bill?.refDoctor || 'Dr. Self',
    sampleType: items[0]?.specimen?.type || 'Blood / Serum',
    status: items[0]?.status || 'Authorized',
    patientId: patient.patientId || '',
    remarks: globalRemarks,
    tests,
  };
}

export function buildCultureAstString(
  cultureFindings: any[],
  antibioticsMap: Record<string, any>,
  organismsList: any[],
): string {
  if (!cultureFindings || cultureFindings.length === 0) return '';
  const lines: string[] = [];
  for (const cf of cultureFindings) {
    const organismObj = organismsList.find((o: any) => o.id === cf.organismId);
    const organismName = cf.organism?.name || organismObj?.name || cf.organismId || '';
    const growth = cf.growth || '';
    const colony = cf.colonyCount || '';
    const remarks = cf.remarks || '';
    lines.push(`Organism: ${organismName}${growth ? ` | Growth: ${growth}` : ''}${colony ? ` | Colony: ${colony}` : ''}${remarks ? ` | Remarks: ${remarks}` : ''}`);
    if (cf.astResults && cf.astResults.length > 0) {
      for (const ast of cf.astResults) {
        const abObj = antibioticsMap[ast.antibioticId];
        const abName = ast.antibiotic?.name || abObj?.name || abObj?.code || '';
        const abDisplay = abName || ast.antibioticId;
        const susc = ast.susceptibility || '';
        const mic = ast.micValue || '';
        lines.push(`  ${abDisplay}: ${susc}${mic ? ` (MIC: ${mic})` : ''}`);
      }
    }
    lines.push('');
  }
  return lines.join('\n');
}
