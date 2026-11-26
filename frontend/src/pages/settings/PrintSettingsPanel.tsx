import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import Divider from '@mui/material/Divider';
import FormControlLabel from '@mui/material/FormControlLabel';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import { useTheme } from '@mui/material/styles';
import {
  loadPrintSettings,
  loadPrintSettingsFromServer,
  savePrintSettings,
  getDefaultPrintSettings,
} from '../../lib/reportDataMapper';
import type { PrintSettings } from '../../lib/reportDataMapper';

export default function PrintSettingsPanel() {
  const theme = useTheme();
  const [settings, setSettings] = useState<PrintSettings>(() => loadPrintSettings());
  const [saved, setSaved] = useState<boolean | null>(null);

  // Load lab-wide settings from the backend on mount (fall back to local cache)
  useEffect(() => {
    let active = true;
    loadPrintSettingsFromServer().then(s => {
      if (active) setSettings(s);
    });
    return () => { active = false; };
  }, []);

  const updateSetting = useCallback(<K extends keyof PrintSettings>(
    key: K,
    value: PrintSettings[K]
  ) => {
    setSettings(prev => {
      const next = { ...prev, [key]: value };
      return next;
    });
  }, []);

  const handleSave = useCallback(async () => {
    const ok = await savePrintSettings(settings);
    setSaved(ok);
  }, [settings]);

  const handleReset = useCallback(async () => {
    const defaults = getDefaultPrintSettings();
    setSettings(defaults);
    const ok = await savePrintSettings(defaults);
    setSaved(ok);
  }, []);

  /** Update a single field inside the nested reportPage settings object. */
  const updatePageSetting = useCallback((field: string, value: number | null) => {
    setSettings(prev => ({
      ...prev,
      reportPage: { ...(prev.reportPage || {}), [field]: value ?? undefined },
    }));
  }, []);

  const sectionSx = {
    mb: 2.5,
    '&:last-child': { mb: 0 },
  };

  const labelSx = {
    fontSize: '0.8125rem',
    fontWeight: 600,
    color: theme.palette.text.primary,
  };

  const descSx = {
    fontSize: '0.6875rem',
    color: theme.palette.text.secondary,
    mt: 0.25,
  };

  return (
    <Box sx={{ maxWidth: 720 }}>
      <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1rem', mb: 0.5 }}>
        Report Print Settings
      </Typography>
      <Typography variant="body2" sx={{ color: theme.palette.text.secondary, fontSize: '0.75rem', mb: 2 }}>
        Configure which columns appear in printed reports and set your lab's theme color.
        These settings apply to both the print preview and the printed output.
      </Typography>

      {/* ── Hospital Theme Color ─────────────────────────────── */}
      <Card variant="outlined" sx={{ borderRadius: 2, ...sectionSx }}>
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          <Typography sx={labelSx}>Hospital Theme Color</Typography>
          <Typography sx={descSx}>
            This color is used for header bands, accent borders, and report dividers.
            Pick a color that matches your lab's branding.
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1.5 }}>
            <TextField
              type="color"
              value={settings.themeColor || '#004080'}
              onChange={e => updateSetting('themeColor', e.target.value)}
              sx={{
                width: 60,
                '& .MuiInputBase-root': { py: 0.25, px: 0.5 },
                '& .MuiInputBase-input': { cursor: 'pointer', height: 32, p: 0 },
              }}
            />
            <Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: '0.75rem', color: theme.palette.text.secondary }}>
              {settings.themeColor || '#004080'}
            </Typography>
            <Box sx={{
              width: 40, height: 24, borderRadius: 1,
              bgcolor: settings.themeColor || '#004080',
              border: '1px solid', borderColor: theme.palette.divider,
              flexShrink: 0,
            }} />
          </Box>
        </CardContent>
      </Card>

      {/* ── Page Margins & Header Gap ─────────────────────────── */}
      <Card variant="outlined" sx={{ borderRadius: 2, ...sectionSx }}>
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          <Typography sx={labelSx}>Page Margins & Header Gap</Typography>
          <Typography sx={descSx}>
            Margins control the printable area of every printed page (in mm).
            The header gap is the blank space kept clear where the pre-printed
            letterhead sits on physical stationery when a report is printed
            "Without Header" (in px at 96 dpi). The signature gap is blank
            space kept above the signature block for handwritten comments and
            endnotes.
          </Typography>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, 1fr)' }, gap: 1.5, mt: 1.5 }}>
            {([
              ['marginYMm', 'A4 top/bottom margin (mm)', 0, 40, 0.5],
              ['marginLeftMm', 'A4 left margin (mm)', 0, 40, 0.5],
              ['marginRightMm', 'A4 right margin (mm)', 0, 40, 0.5],
              ['halfMarginYMm', 'Half-page top/bottom margin (mm)', 0, 30, 0.5],
              ['halfMarginLeftMm', 'Half-page left margin (mm)', 0, 30, 0.5],
              ['halfMarginRightMm', 'Half-page right margin (mm)', 0, 30, 0.5],
              ['noHeaderGapPx', 'Header gap — A4 (px)', 0, 300, 1],
              ['noHeaderGapHalfPx', 'Header gap — half page (px)', 0, 200, 1],
              ['signatureGapPx', 'Signature gap — comments space (px)', 0, 300, 1],
            ] as Array<[string, string, number, number, number]>).map(([field, label, min, max, step]) => (
              <TextField
                key={field}
                type="number"
                size="small"
                label={label}
                value={(settings.reportPage as any)?.[field] ?? ''}
                onChange={e => {
                  const v = e.target.value === '' ? null : Number(e.target.value);
                  if (v === null || (Number.isFinite(v) && v >= min && v <= max)) updatePageSetting(field, v);
                }}
                inputProps={{ min, max, step }}
                sx={{ '& .MuiInputBase-input': { fontSize: '0.8125rem' } }}
              />
            ))}
          </Box>
          {/* ── Signature placement (moved out of the print dialog) ── */}
          <FormControlLabel
            sx={{ mt: 1.5, ml: 0 }}
            control={
              <Switch
                checked={settings.repeatSignatures !== false}
                onChange={e => updateSetting('repeatSignatures', e.target.checked)}
                size="small"
              />
            }
            label={
              <Box>
                <Typography variant="body2" sx={{ fontSize: '0.8125rem', fontWeight: 500 }}>
                  Repeat signatures on every page
                </Typography>
                <Typography variant="caption" sx={{ color: theme.palette.text.secondary, fontSize: '0.6875rem' }}>
                  On: signature block prints at the bottom of every page. Off: last page only.
                </Typography>
              </Box>
            }
          />
          <Typography variant="caption" sx={{ color: theme.palette.text.disabled, display: 'block', mt: 1, fontSize: '0.625rem' }}>
            Leave a field empty to fall back to its default (A4: 10 top/bottom, 12 left, 12 right mm — half page: 8 top/bottom, 10 left, 10 right mm — gaps: 110/40 px).
          </Typography>
        </CardContent>
      </Card>

      {/* ── Results Table Columns ────────────────────────────── */}
      <Card variant="outlined" sx={{ borderRadius: 2, ...sectionSx }}>
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          <Typography sx={labelSx}>Results Table Columns</Typography>
          <Typography sx={descSx}>
            Toggle which columns appear in the results table of reports.
            Turning off columns gives more space to the remaining columns.
          </Typography>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, mt: 1.5 }}>
            <FormControlLabel
              control={
                <Switch
                  checked={settings.showFlags !== false}
                  onChange={e => updateSetting('showFlags', e.target.checked)}
                  size="small"
                />
              }
              label={<Typography variant="body2" sx={{ fontSize: '0.8125rem', fontWeight: 500 }}>Show Flag column</Typography>}
              sx={{ ml: 0 }}
            />
            <Typography variant="caption" sx={{ color: theme.palette.text.disabled, ml: 4, mt: -0.5, mb: 0.5, fontSize: '0.625rem' }}>
              Highlights out-of-range values with ↑ HIGH / ↓ LOW indicators
            </Typography>

            <FormControlLabel
              control={
                <Switch
                  checked={settings.showUnit !== false}
                  onChange={e => updateSetting('showUnit', e.target.checked)}
                  size="small"
                />
              }
              label={<Typography variant="body2" sx={{ fontSize: '0.8125rem', fontWeight: 500 }}>Show Unit column</Typography>}
              sx={{ ml: 0 }}
            />

            <FormControlLabel
              control={
                <Switch
                  checked={settings.showRefRange !== false}
                  onChange={e => updateSetting('showRefRange', e.target.checked)}
                  size="small"
                />
              }
              label={<Typography variant="body2" sx={{ fontSize: '0.8125rem', fontWeight: 500 }}>Show Biol. Ref. Range column</Typography>}
              sx={{ ml: 0 }}
            />

            <FormControlLabel
              control={
                <Switch
                  checked={settings.showMethod !== false}
                  onChange={e => updateSetting('showMethod', e.target.checked)}
                  size="small"
                />
              }
              label={<Typography variant="body2" sx={{ fontSize: '0.8125rem', fontWeight: 500 }}>Show Method column</Typography>}
              sx={{ ml: 0 }}
            />

            <Divider sx={{ my: 0.75 }} />

            <FormControlLabel
              control={
                <Switch
                  checked={settings.showSerialNum === true}
                  onChange={e => updateSetting('showSerialNum', e.target.checked)}
                  size="small"
                />
              }
              label={<Typography variant="body2" sx={{ fontSize: '0.8125rem', fontWeight: 500 }}>Show Serial # column</Typography>}
              sx={{ ml: 0 }}
            />
            <Typography variant="caption" sx={{ color: theme.palette.text.disabled, ml: 4, mt: -0.5, fontSize: '0.625rem' }}>
              Adds a row number (#) column at the start of each test section
            </Typography>
          </Box>
        </CardContent>
      </Card>

      {/* ── Appearance Options ──────────────────────────────── */}
      <Card variant="outlined" sx={{ borderRadius: 2, ...sectionSx }}>
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          <Typography sx={labelSx}>Flag Appearance</Typography>
          <Typography sx={descSx}>
            Control how abnormal result flags are displayed in the report.
          </Typography>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, mt: 1.5 }}>
            <FormControlLabel
              control={
                <Switch
                  checked={settings.boldFlags !== false}
                  onChange={e => updateSetting('boldFlags', e.target.checked)}
                  size="small"
                />
              }
              label={<Typography variant="body2" sx={{ fontSize: '0.8125rem', fontWeight: 500 }}>Bold flag labels</Typography>}
              sx={{ ml: 0 }}
            />
          </Box>
        </CardContent>
      </Card>

      {/* ── Report Layout (content sections) ───────────────── */}
      <Card variant="outlined" sx={{ borderRadius: 2, ...sectionSx }}>
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          <Typography sx={labelSx}>Report Layout</Typography>
          <Typography sx={descSx}>
            Choose which sections and details appear on the lab report —
            applied to the preview, the printout, and the downloaded PDF.
          </Typography>

          <Typography sx={{ ...labelSx, mt: 1.5, mb: 0.5, fontSize: '0.75rem' }}>Date format</Typography>
          <FormControl size="small" fullWidth>
            <InputLabel sx={{ fontSize: '0.8125rem' }}>Dates on report</InputLabel>
            <Select
              value={(settings.reportLayout as any)?.dateFormat ?? 'BOTH'}
              onChange={e => {
                const s = { ...(settings.reportLayout || {}), dateFormat: e.target.value as 'AD' | 'BS' | 'BOTH' };
                updateSetting('reportLayout', s);
              }}
              label="Dates on report"
              sx={{ '& .MuiSelect-select': { fontSize: '0.8125rem' } }}
            >
              <MenuItem value="BOTH">Both — Sep 25, 2026 (2083-06-09 BS)</MenuItem>
              <MenuItem value="AD">AD only — Sep 25, 2026</MenuItem>
              <MenuItem value="BS">BS only — 2083-06-09 BS</MenuItem>
            </Select>
          </FormControl>

          <Typography sx={{ ...labelSx, mt: 1.5, mb: 0.5, fontSize: '0.75rem' }}>Patient info rows</Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            {([
              ['showCollectedDate', 'Collected Date'],
              ['showVerifiedDate', 'Verified Date'],
              ['showReportingDate', 'Reporting Date'],
              ['showAgeSex', 'Age/Sex'],
              ['showContactNo', 'Contact No'],
            ] as Array<[string, string]>).map(([field, label]) => (
              <FormControlLabel
                key={field}
                control={
                  <Switch
                    checked={(settings.reportLayout as any)?.[field] !== false}
                    onChange={e => {
                      const s = { ...(settings.reportLayout || {}), [field]: e.target.checked };
                      updateSetting('reportLayout', s);
                    }}
                    size="small"
                  />
                }
                label={<Typography variant="body2" sx={{ fontSize: '0.8125rem', fontWeight: 500 }}>{label}</Typography>}
                sx={{ ml: 0 }}
              />
            ))}
          </Box>

          <Typography sx={{ ...labelSx, mt: 1.5, mb: 0.5, fontSize: '0.75rem' }}>Footer & sections</Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            {([
              ['showPrintedBy', 'Printed By line'],
              ['showFooterNote', 'Clinical-guidance footer note'],
              ['showEndMarker', '"End of Laboratory Report" marker (PDF)'],
              ['groupByDepartment', 'Department headings (e.g. BIOCHEMISTRY)'],
            ] as Array<[string, string]>).map(([field, label]) => (
              <FormControlLabel
                key={field}
                control={
                  <Switch
                    checked={(settings.reportLayout as any)?.[field] !== false}
                    onChange={e => {
                      const s = { ...(settings.reportLayout || {}), [field]: e.target.checked };
                      updateSetting('reportLayout', s);
                    }}
                    size="small"
                  />
                }
                label={<Typography variant="body2" sx={{ fontSize: '0.8125rem', fontWeight: 500 }}>{label}</Typography>}
                sx={{ ml: 0 }}
              />
            ))}
          </Box>
        </CardContent>
      </Card>

      {/* ── Print Workflow Rules ───────────────────────────── */}
      <Card variant="outlined" sx={{ borderRadius: 2, ...sectionSx }}>
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          <Typography sx={labelSx}>Print Workflow Rules</Typography>
          <Typography sx={descSx}>
            Control when printing is allowed and how it affects the report status.
          </Typography>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 1.5 }}>
            <FormControl size="small" sx={{ maxWidth: 320 }}>
              <InputLabel id="min-print-status-label">Minimum status to allow print</InputLabel>
              <Select
                labelId="min-print-status-label"
                value={settings.minPrintStatus || 'verified'}
                label="Minimum status to allow print"
                onChange={e => updateSetting('minPrintStatus', e.target.value as any)}
              >
                <MenuItem value="result_entered">Findings Entered</MenuItem>
                <MenuItem value="verified">Verified</MenuItem>
                <MenuItem value="authorized">Authorized</MenuItem>
              </Select>
            </FormControl>
            <Typography variant="caption" sx={{ color: theme.palette.text.disabled, mt: -0.5, fontSize: '0.625rem' }}>
              Reports below this status will show a warning and cannot be printed
            </Typography>

            <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.625rem' }}>
              Printing automatically dispatches the report — clicking Print changes the status to "Dispatched" and records the dispatch timestamp
            </Typography>
          </Box>
        </CardContent>
      </Card>

      {/* ── Sticker / Label Layout ──────────────────────── */}
      <Card variant="outlined" sx={{ borderRadius: 2, ...sectionSx }}>
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          <Typography sx={labelSx}>Barcode Sticker Layout</Typography>
          <Typography sx={descSx}>
            Adjust the sample collection sticker size and text sizes to match your label printer.
            All sizes use mm for dimensions and pt for font sizes.
          </Typography>

          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, mt: 1.5 }}>
            <TextField
              size="small" type="number" label="Width (mm)"
              value={settings.sticker?.widthMm ?? 50.8}
              onChange={e => {
                const s = { ...(settings.sticker || {}), widthMm: Number(e.target.value) || 50.8 };
                updateSetting('sticker', s);
              }}
              inputProps={{ min: 20, max: 150, step: 0.1 }}
            />
            <TextField
              size="small" type="number" label="Height (mm)"
              value={settings.sticker?.heightMm ?? 25.4}
              onChange={e => {
                const s = { ...(settings.sticker || {}), heightMm: Number(e.target.value) || 25.4 };
                updateSetting('sticker', s);
              }}
              inputProps={{ min: 10, max: 100, step: 0.1 }}
            />
            <TextField
              size="small" type="number" label="Padding (mm)"
              value={settings.sticker?.paddingMm ?? 1.5}
              onChange={e => {
                const s = { ...(settings.sticker || {}), paddingMm: Number(e.target.value) || 1.5 };
                updateSetting('sticker', s);
              }}
              inputProps={{ min: 0, max: 10, step: 0.5 }}
            />
            <TextField
              size="small" type="number" label="Gap (mm)"
              value={settings.sticker?.gapMm ?? 0.5}
              onChange={e => {
                const s = { ...(settings.sticker || {}), gapMm: Number(e.target.value) || 0.5 };
                updateSetting('sticker', s);
              }}
              inputProps={{ min: 0, max: 5, step: 0.5 }}
            />
          </Box>

          <Typography sx={{ ...labelSx, mt: 2, mb: 0.5, fontSize: '0.75rem' }}>Font Sizes (pt)</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 1.5 }}>
            <TextField
              size="small" type="number" label="Patient Name"
              value={settings.sticker?.patientNamePt ?? 6}
              onChange={e => {
                const s = { ...(settings.sticker || {}), patientNamePt: Number(e.target.value) || 6 };
                updateSetting('sticker', s);
              }}
              inputProps={{ min: 3, max: 14, step: 0.5 }}
            />
            <TextField
              size="small" type="number" label="Lab / Age"
              value={settings.sticker?.labLinePt ?? 5}
              onChange={e => {
                const s = { ...(settings.sticker || {}), labLinePt: Number(e.target.value) || 5 };
                updateSetting('sticker', s);
              }}
              inputProps={{ min: 3, max: 14, step: 0.5 }}
            />
            <TextField
              size="small" type="number" label="Detail Line"
              value={settings.sticker?.detailLinePt ?? 4.5}
              onChange={e => {
                const s = { ...(settings.sticker || {}), detailLinePt: Number(e.target.value) || 4.5 };
                updateSetting('sticker', s);
              }}
              inputProps={{ min: 3, max: 14, step: 0.5 }}
            />
          </Box>

          <Typography sx={{ ...labelSx, mt: 2, mb: 0.5, fontSize: '0.75rem' }}>Barcode</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
            <FormControl size="small">
              <InputLabel sx={{ fontSize: '0.8125rem' }}>Format</InputLabel>
              <Select
                value={settings.sticker?.barcodeFormat ?? 'CODE128'}
                onChange={e => {
                  const s = { ...(settings.sticker || {}), barcodeFormat: e.target.value as 'CODE128' | 'CODE39' | 'EAN13' };
                  updateSetting('sticker', s);
                }}
                label="Format"
                sx={{ '& .MuiSelect-select': { fontSize: '0.8125rem' } }}
              >
                <MenuItem value="CODE128">CODE128 (recommended)</MenuItem>
                <MenuItem value="CODE39">CODE39</MenuItem>
                <MenuItem value="EAN13">EAN13 (digits only)</MenuItem>
              </Select>
            </FormControl>
            <Box />
            <TextField
              size="small" type="number" label="Barcode Width"
              value={settings.sticker?.barcodeWidthPx ?? 160}
              onChange={e => {
                const s = { ...(settings.sticker || {}), barcodeWidthPx: Number(e.target.value) || 160 };
                updateSetting('sticker', s);
              }}
              inputProps={{ min: 60, max: 400, step: 10 }}
            />
            <TextField
              size="small" type="number" label="Barcode Height"
              value={settings.sticker?.barcodeHeightPx ?? 30}
              onChange={e => {
                const s = { ...(settings.sticker || {}), barcodeHeightPx: Number(e.target.value) || 30 };
                updateSetting('sticker', s);
              }}
              inputProps={{ min: 15, max: 100, step: 5 }}
            />
          </Box>

          <Typography sx={{ ...labelSx, mt: 2, mb: 0.5, fontSize: '0.75rem' }}>Printing</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
            <TextField
              size="small" type="number" label="Page Margin (mm)"
              value={settings.sticker?.pageMarginMm ?? 0}
              onChange={e => {
                const v = e.target.value === '' ? 0 : Number(e.target.value);
                const s = { ...(settings.sticker || {}), pageMarginMm: Number.isFinite(v) ? v : 0 };
                updateSetting('sticker', s);
              }}
              inputProps={{ min: 0, max: 20, step: 0.5 }}
              helperText="0 = edge-to-edge for die-cut labels. Raise it if your printer's driver shifts or clips the label."
              FormHelperTextProps={{ sx: { fontSize: '0.625rem', mx: 0, lineHeight: 1.35 } }}
            />
            <Box />
          </Box>
        </CardContent>
      </Card>

      {/* ── Signatures (position-based) ────────────────────── */}
      <Card variant="outlined" sx={{ borderRadius: 2, ...sectionSx }}>
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          <Typography sx={labelSx}>Report Signature Positions</Typography>
          <Typography sx={descSx}>
            Toggle which signature positions appear on the report.
            Staff signatories are assigned per department — toggle a position to hide/show that slot.
          </Typography>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, mt: 1.5 }}>
            {(settings.signatures || []).map((sig, idx) => (
              <FormControlLabel
                key={sig.id}
                control={
                  <Switch
                    checked={sig.active}
                    onChange={e => {
                      const sigs = [...(settings.signatures || [])];
                      sigs[idx] = { ...sigs[idx], active: e.target.checked };
                      updateSetting('signatures', sigs);
                    }}
                    size="small"
                  />
                }
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, width: '100%' }}>
                    {/* Position indicator dot */}
                    <Box sx={{
                      width: 20, height: 20, borderRadius: '50%',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      bgcolor: sig.active ? theme.palette.primary.main : theme.palette.divider,
                      color: '#fff', fontSize: '0.55rem', fontWeight: 700,
                      flexShrink: 0,
                    }}>
                      {sig.position === 'left' ? 'L' :
                       sig.position === 'center-left' ? 'CL' :
                       sig.position === 'center' ? 'C' :
                       sig.position === 'center-right' ? 'CR' :
                       sig.position === 'right' ? 'R' : '?'}
                    </Box>
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="body2" sx={{ fontSize: '0.8125rem', fontWeight: 500 }}>
                        {sig.label}
                      </Typography>
                      <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.625rem', display: 'block' }}>
                        Position: {(sig.position || 'Not assigned').replace('-', ' ')} · {sig.active ? 'Visible' : 'Hidden'}
                      </Typography>
                    </Box>
                  </Box>
                }
                sx={{ ml: 0 }}
              />
            ))}
          </Box>
        </CardContent>
      </Card>

      {/* ── Save / Reset Buttons ────────────────────────────── */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 2 }}>
        <Button
          variant="outlined"
          onClick={handleReset}
          sx={{
            textTransform: 'none', fontWeight: 600, fontSize: '0.8125rem',
            borderRadius: 1.5, color: theme.palette.text.secondary,
            borderColor: theme.palette.divider,
          }}
        >
          Reset to Defaults
        </Button>
        <Button
          variant="contained"
          onClick={handleSave}
          sx={{
            textTransform: 'none', fontWeight: 700, fontSize: '0.8125rem',
            borderRadius: 1.5, px: 4,
            bgcolor: '#0D9488', '&:hover': { bgcolor: '#0F766E' },
          }}
        >
          Save Settings
        </Button>
      </Box>

      <Snackbar
        open={saved !== null}
        autoHideDuration={2000}
        onClose={() => setSaved(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity={saved === true ? 'success' : 'error'}
          sx={{ borderRadius: 2, fontWeight: 500 }}
        >
          {saved === true
            ? 'Print settings saved successfully! Applied lab-wide.'
            : 'Saved locally, but failed to sync to the server. Rules are NOT enforced lab-wide yet.'}
        </Alert>
      </Snackbar>
    </Box>
  );
}
