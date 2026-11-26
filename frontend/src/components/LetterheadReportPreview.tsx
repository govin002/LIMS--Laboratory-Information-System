/* ═══════════════════════════════════════════════════════════════
   LetterheadReportPreview
   ────────────────────────────────────────────────────────────────
   Renders an A4-like "printed" laboratory report sheet on screen,
   matching the classic letterhead layout:

     [ letterhead image / org header ]
     Patient ID : …          Lab Number     : …
     Patient Name : …        Collected Date : …
     Age/Sex : …             Verified Date  : …
     Contact No : …          Reporting Date : …

     BIOCHEMISTRY
     Test                  Result   Unit    Bio-Reference Range   Method
     Renal Function TEST (RFT)
     Urea                  0.6 (L)  mg/dl   0.8–1.1
     …
     [ signature blocks with NHPC No. ]
     Printed Date : …                      Printed By : …
     Note: … clinical guidance only …

   The sheet is always rendered in a light "paper" palette regardless
   of the app dark mode, so it looks like the real printout.

   Data assembly lives in ../lib/letterheadPreview (buildLetterheadPreviewData).
   ═══════════════════════════════════════════════════════════════ */

import { useMemo } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { getFlagStatus } from '../lib/reportHelpers';
import type { LetterheadReportData, LetterheadReportDepartment } from '../lib/letterheadPreview';

/* ─── The sheet ─────────────────────────────────────────────── */

export default function LetterheadReportPreview({
  data,
  repeatSignatures = false,
  showLetterhead = true,
  noHeaderGapPx = 0,
  /** Blank space (px) reserved above the signature block for handwritten
      comments / endnotes. 0 → no gap (sheet hugs the results table). */
  signatureGapPx = 0,
  showFlags = true,
  showUnit = true,
  showRefRange = true,
  showMethod = true,
  showSerialNum = false,
}: {
  data: LetterheadReportData;
  /** Print only: true → the signature block is placed in a <tfoot> so the
      browser repeats it at the bottom of EVERY printed page (symmetric to the
      letterhead in <thead>). false → it appears once, flowing after the
      results on the last page. */
  repeatSignatures?: boolean;
  /** Print option: false → skip the letterhead/organization header block
      (for printing onto pre-printed letterhead stationery). The patient
      info grid is always shown. */
  showLetterhead?: boolean;
  /** Reserved blank space (px) at the top of the sheet when showLetterhead is
      false — the gap where the pre-printed letterhead sits on physical
      stationery. Rendered inside the repeating <thead>, so the gap is kept
      clear on EVERY printed page, not just the first. */
  noHeaderGapPx?: number;
  /** Blank space (px) above the signature block, for handwritten comments
      and endnotes (configured in Settings → Print Settings). */
  signatureGapPx?: number;
  /** Results-table column visibility, driven by the lab-wide Print Settings
      (PrintSettingsPanel). The letterhead sheet renders flags as an inline
      (H)/(L) suffix on the result value, so showFlags toggles that suffix. */
  showFlags?: boolean;
  showUnit?: boolean;
  showRefRange?: boolean;
  showMethod?: boolean;
  showSerialNum?: boolean;
}) {
  /* Number of visible columns — used for the colSpan of section-heading rows. */
  const visibleColCount =
    (showSerialNum ? 1 : 0) + 2 + (showUnit ? 1 : 0) + (showRefRange ? 1 : 0) + (showMethod ? 1 : 0);
  /* Data-row serial counter per test section (skips isHeader rows). */
  const dataRowIndex = (rows: NonNullable<LetterheadReportDepartment['tests'][number]['results']>, idx: number) =>
    rows.slice(0, idx).filter(r => !r.isHeader).length + 1;
  const depts = data.departments || [];
  const hasAnyResults = useMemo(() => {
    const list = data.departments || [];
    return list.some(d => d.tests.some(t => (t.results || []).some(r => !r.isHeader && Boolean(r.result))));
  }, [data.departments]);

  /* Paper-styles shared by the patient grid + results table */
  const th: React.CSSProperties = {
    padding: '3px 6px',
    border: '1px solid #CBD5E1',
    borderBottom: '2px solid #475569',
    backgroundColor: '#F1F5F9',
    color: '#334155',
    fontSize: 10,
    fontWeight: 700,
    textAlign: 'center',
    fontFamily: 'Arial, Helvetica, sans-serif',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  };
  const td: React.CSSProperties = {
    padding: '3px 7px',
    border: '1px solid #E2E8F0',
    fontSize: 11,
    fontFamily: 'Arial, Helvetica, sans-serif',
  };

  /* Patient grid rows. Date/ageSex/contactNo cells are blanked by the
     reportLayout settings at data-assembly time — rows whose BOTH cells end
     up empty are dropped entirely so the grid stays balanced. */
  const allPatientRows: Array<[string, string, string, string]> = [
    ['Patient ID', data.patientId || '', 'Lab Number', data.labNo || ''],
    ['Patient Name', data.patientName || '', 'Collected Date', data.collectedDate || ''],
    ['Age/Sex', data.ageSex || '', 'Verified Date', data.verifiedDate || ''],
    ['Contact No', data.contactNo || '', 'Reporting Date', data.reportingDate || ''],
  ];
  const patientRows = allPatientRows.filter(([, v1, , v2]) => v1 || v2);

  const signatures = (data.signatures || []).slice(0, 5);

  /* Signature block + printed footer. When repeatSignatures is true this is
     rendered in a <tfoot> so the browser repeats it at the bottom of EVERY
     printed page; otherwise it flows after the results and appears once, on
     the last page. */
  const signatureFooter = (
    <Box className="report-signature-footer">
      {/* Blank space reserved above the signature block for handwritten
          comments / endnotes (configured in Settings → Print Settings). */}
      {signatureGapPx > 0 && <Box aria-hidden="true" className="report-signature-gap" sx={{ height: signatureGapPx }} />}
      <Box sx={{ px: 3, mt: 1 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-evenly', gap: 2, flexWrap: 'wrap' }}>
          {signatures.length > 0 ? (
            signatures.map((sig, si) => (
              <Box key={si} sx={{ textAlign: 'center', minWidth: 170, px: 1 }}>
                {sig.signatureImage && (
                  <Box component="img" src={sig.signatureImage} alt="signature" sx={{ maxWidth: 110, maxHeight: 34, objectFit: 'contain', display: 'block', mx: 'auto', mb: 1 }} />
                )}
                <Typography sx={{ fontSize: 11.5, fontWeight: 800, color: '#111827', fontFamily: 'Arial, Helvetica, sans-serif', mt: sig.signatureImage ? 0.5 : 0 }}>{sig.name || ''}</Typography>
                <Typography sx={{ fontSize: 10, fontWeight: 700, color: '#334155', fontFamily: 'Arial, Helvetica, sans-serif' }}>{sig.designation || ''}</Typography>
                {sig.roleLabel && sig.roleLabel.toLowerCase() !== (sig.designation || '').toLowerCase() && (
                  <Typography sx={{ fontSize: 9.5, color: '#334155', fontFamily: 'Arial, Helvetica, sans-serif' }}>{sig.roleLabel}</Typography>
                )}
                {sig.regNo && (
                  <Typography sx={{ fontSize: 9.5, color: '#475569', fontFamily: 'Arial, Helvetica, sans-serif' }}>NHPC No. {sig.regNo}</Typography>
                )}
              </Box>
            ))
          ) : (
            Array.from({ length: 3 }).map((_, si) => (
              <Box key={si} sx={{ textAlign: 'center', minWidth: 170, px: 1 }}>
                <Typography sx={{ fontSize: 12, color: '#475569', fontFamily: '"Courier New", monospace' }}>_______________</Typography>
              </Box>
            ))
          )}
        </Box>
      </Box>

      {/* ── Printed footer ─────────────────────────────────── */}
      <Box sx={{ px: 3, py: 1.5, mt: 1, borderTop: '1px solid #E2E8F0', bgcolor: '#F8FAFC' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 0.5 }}>
          <Typography sx={{ fontSize: 9.5, color: '#475569', fontFamily: '"Courier New", monospace' }}>
            Printed Date : {data.printedAt || ''}
          </Typography>
          <Typography sx={{ fontSize: 9.5, color: '#475569', fontFamily: '"Courier New", monospace' }}>
            Printed By : {data.printedBy || ''}
          </Typography>
        </Box>
        <Typography sx={{ fontSize: 8.5, color: '#64748B', fontStyle: 'italic', lineHeight: 1.45, fontFamily: 'Arial, Helvetica, sans-serif' }}>
          {data.footerNote || ''}
        </Typography>
      </Box>
    </Box>
  );

  return (
    <Box
      sx={{
        width: '100%',
        maxWidth: 794, // ≈ A4 @ 96dpi
        mx: 'auto',
        bgcolor: '#FFFFFF',
        color: '#111827',
        borderRadius: 1,
        overflow: 'hidden',
        boxShadow: '0 4px 24px rgba(15,23,42,0.14)',
        fontFamily: 'Arial, Helvetica, sans-serif',
      }}
    >
      {/* The sheet is a real <table>: its <thead> (letterhead + patient
          grid) is repeated at the top of EVERY printed page by the browser
          (table-header-group repetition), while the <tbody> (results +
          signatures) flows across pages with atomic test groups. */}
      <table className="report-sheet-table" role="presentation" style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <td style={{ padding: 0, verticalAlign: 'top' }}>
      {/* Reserved gap for pre-printed letterhead stationery ("without header"
          printing): content starts below the pre-printed header area. */}
      {!showLetterhead && noHeaderGapPx > 0 && <div aria-hidden="true" style={{ height: noHeaderGapPx }} />}
      {/* ── Letterhead / header (omitted for "without header" printing) ── */}
      {showLetterhead && (data.letterheadUrl ? (
        <Box
          component="img"
          src={data.letterheadUrl}
          alt="letterhead"
          className="report-letterhead-img"
          onError={(e: React.SyntheticEvent<HTMLImageElement>) => { e.currentTarget.style.display = 'none'; }}
          sx={{ width: '100%', maxHeight: 110, objectFit: 'contain', display: 'block', bgcolor: '#FFFFFF' }}
        />
      ) : (
        <Box className="report-letterhead-text" sx={{ bgcolor: '#FFFFFF', color: '#1E3A5F', textAlign: 'center', px: 3, py: 2.5, borderBottom: '2px solid #1E3A5F' }}>
          {data.logoUrl && (
            <Box component="img" src={data.logoUrl} alt="logo" sx={{ maxHeight: 52, maxWidth: 220, objectFit: 'contain', display: 'block', mx: 'auto', mb: 0.75 }} />
          )}
          <Typography sx={{ fontSize: 17, fontWeight: 800, letterSpacing: 1, fontFamily: 'Arial, Helvetica, sans-serif', color: '#1E3A5F' }}>
            {data.orgName || 'LABORATORY'}
          </Typography>
          {(data.orgAddress || data.orgPhone || data.orgEmail) && (
            <Typography sx={{ fontSize: 9, color: '#475569', mt: 0.5, fontFamily: 'Arial, Helvetica, sans-serif' }}>
              {[data.orgAddress, data.orgPhone ? `Tel: ${data.orgPhone}` : '', data.orgEmail].filter(Boolean).join('  •  ')}
            </Typography>
          )}
        </Box>
      ))}

      {/* ── Patient info grid (4 columns, 2 label/value pairs per row) ── */}
      <Box className="report-patient-grid" sx={{ px: 3, pt: 2 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <tbody>
            {patientRows.map(([l1, v1, l2, v2], idx) => (
              <tr key={idx}>
                {([l1, v1, l2, v2] as const).map((val, ci) => (
                  <td key={ci} style={{ padding: '2.5px 4px', fontSize: 11, fontFamily: 'Arial, Helvetica, sans-serif', verticalAlign: 'top' }}>
                    {ci % 2 === 0 ? (
                      <Box component="span" sx={{ fontWeight: 700, color: '#334155' }}>{val}&nbsp;:</Box>
                    ) : (
                      <Box component="span" sx={{ fontWeight: 600, color: '#111827', fontFamily: '"Courier New", monospace' }}>{val || ' '}</Box>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Box>
            </td>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style={{ padding: 0, verticalAlign: 'top' }}>
      {/* ── Results ────────────────────────────────────────── */}
      <Box sx={{ px: 3, py: 1.5 }}>
        {depts.length === 0 || !hasAnyResults ? (
          <Box sx={{ border: '1px dashed #CBD5E1', borderRadius: 1, py: 4, textAlign: 'center', color: '#94A3B8', fontStyle: 'italic', fontSize: 12, fontFamily: 'Arial, Helvetica, sans-serif' }}>
            No results entered yet — save results to see them on the report.
          </Box>
        ) : (
          depts.map((dept, di) => {
            // Only list parameters that have an entered value (or group
            // headers) — un-entered parameters are ignored on the sheet.
            const visibleTests = (dept.tests || [])
              .map(test => ({ test, results: (test.results || []).filter(r => r.isHeader || Boolean(r.result)) }))
              .filter(({ results }) => results.length > 0);
            // Skip the whole department when nothing is entered in it (matches the PDF)
            if (visibleTests.length === 0) return null;
            return (
            <Box key={dept.name || `group-${di}`} sx={{ mb: di < depts.length - 1 ? 2 : 0 }}>
              {/* Department heading — e.g. "BIOCHEMISTRY". Class is used by
                  print CSS to keep the heading attached to the first test.
                  Suppressed when grouping is off (data assembly then emits a
                  single anonymous group with an empty name). */}
              {dept.name && (
              <Typography
                className="report-dept-heading"
                sx={{
                  textAlign: 'center', fontWeight: 800, fontSize: 13, letterSpacing: 1.5,
                  color: '#111827', py: 0.75, fontFamily: 'Arial, Helvetica, sans-serif',
                  borderTop: '1px solid #CBD5E1', borderBottom: '1px solid #CBD5E1',
                  bgcolor: '#F8FAFC',
                }}
              >
                {dept.name}
              </Typography>
              )}

              {visibleTests.map(({ test, results }, ti) => {
                return (
                  /* The whole test group (name row + its result table) is kept
                     together on one page by print CSS via report-test-group:
                     if the group does not fit in the remaining space, it moves
                     entirely to the next page instead of being cut in half. */
                  <Box key={`${test.name}-${ti}`} className="report-test-group" sx={{ mt: 1 }}>
                    {/* Test name group row — e.g. "Renal Function TEST (RFT)" */}
                    <Box sx={{ bgcolor: '#F0FDFA', border: '1px solid #CCFBF1', borderLeftWidth: 4, borderLeftColor: '#14B8A6', px: 1.5, py: 0.75, mb: 0.5 }}>
                      <Typography sx={{ fontWeight: 800, fontSize: 11.5, color: '#134E4A', fontFamily: 'Arial, Helvetica, sans-serif', textTransform: 'uppercase', letterSpacing: 0.3 }}>
                        {test.name}
                      </Typography>
                    </Box>

                    <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #CBD5E1' }}>
                      <thead>
                        <tr>
                          {showSerialNum && <th style={{ ...th, width: '6%' }}>#</th>}
                          <th style={{ ...th, textAlign: 'left' }}>Test</th>
                          <th style={{ ...th, width: '14%' }}>Result</th>
                          {showUnit && <th style={{ ...th, width: '12%' }}>Unit</th>}
                          {showRefRange && <th style={{ ...th, width: '22%' }}>Bio-Reference Range</th>}
                          {showMethod && <th style={{ ...th, width: '14%' }}>Method</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {results.map((r, ri) => {
                          if (r.isHeader) {
                            return (
                              <tr key={ri}>
                                <td colSpan={visibleColCount} style={{ ...td, fontWeight: 800, color: '#1E3A5F', backgroundColor: '#F8FAFC', fontSize: 11, letterSpacing: 0.4, textTransform: 'uppercase', padding: '6px 7px' }}>
                                  {r.name}
                                </td>
                              </tr>
                            );
                          }
                          const flag = getFlagStatus(r, r.result);
                          const flagSuffix = showFlags && flag === 'HIGH' ? ' (H)' : showFlags && flag === 'LOW' ? ' (L)' : '';
                          const isAbnormal = flag === 'HIGH' || flag === 'LOW';
                          return (
                            <tr key={ri} style={{ backgroundColor: ri % 2 === 0 ? '#FFFFFF' : '#F8FAFC' }}>
                              {showSerialNum && (
                                <td style={{ ...td, textAlign: 'center', color: '#94A3B8', fontWeight: 700 }}>{dataRowIndex(results, ri)}</td>
                              )}
                              <td style={{ ...td, fontWeight: 600, color: '#1E293B' }}>{r.name}</td>
                              <td style={{ ...td, textAlign: 'center', fontFamily: '"Courier New", monospace', fontWeight: isAbnormal ? 700 : 500, color: isAbnormal ? '#BE123C' : '#111827' }}>
                                {r.result || ''}{flagSuffix}
                              </td>
                              {showUnit && <td style={{ ...td, textAlign: 'center', color: '#475569', fontFamily: '"Courier New", monospace' }}>{r.unit || '-'}</td>}
                              {showRefRange && <td style={{ ...td, textAlign: 'center', color: '#475569', fontFamily: '"Courier New", monospace' }}>{r.normalRange || '-'}</td>}
                              {showMethod && <td style={{ ...td, textAlign: 'center', color: '#475569', fontSize: 10 }}>{r.method || '-'}</td>}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </Box>
                );
              })}
            </Box>
            );
          })
        )}
      </Box>

              {/* Signature block: inside the tbody cell when it should appear
                  only once, at the end of the report (last page). */}
              {!repeatSignatures && signatureFooter}
            </td>
          </tr>
        </tbody>
        {/* Signature block repeated on every printed page (symmetric to the
            letterhead in <thead>): the browser repeats table-footer-groups at
            the bottom of each page. */}
        {repeatSignatures && (
          <tfoot>
            <tr>
              <td style={{ padding: 0, verticalAlign: 'top' }}>
                {signatureFooter}
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </Box>
  );
}
