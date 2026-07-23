import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Divider from '@mui/material/Divider';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import ToggleButton from '@mui/material/ToggleButton';
import Chip from '@mui/material/Chip';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import DeleteIcon from '@mui/icons-material/Delete';

import type { TemplateElement, TextFormatting } from '../../lib/templateTypes';
import { DYNAMIC_FIELDS } from '../../lib/templateTypes';

/* ─── Props ──────────────────────────────────────────────────── */

export interface PropertiesPanelProps {
  element: TemplateElement;
  templateType: string;
  onUpdate: (id: string, updates: Partial<TemplateElement>) => void;
}

/* ─── Component ──────────────────────────────────────────────── */

export function PropertiesPanel({ element, templateType, onUpdate }: PropertiesPanelProps) {
  const fields = DYNAMIC_FIELDS[templateType] || DYNAMIC_FIELDS.report;

  const update = (updates: Partial<TemplateElement>) => onUpdate(element.id, updates);

  const updateFormatting = (fmt: Partial<TextFormatting>) => {
    onUpdate(element.id, {
      formatting: {
        ...(element.formatting || {
          fontSize: 12, fontWeight: 'normal', fontStyle: 'normal',
          textDecoration: 'none', textAlign: 'left', color: '#000000', fontFamily: 'Arial',
        }),
        ...fmt,
      },
    });
  };

  const fmt = element.formatting || {
    fontSize: 12, fontWeight: 'normal', fontStyle: 'normal',
    textDecoration: 'none', textAlign: 'left', color: '#000000', fontFamily: 'Arial',
  };

  return (
    <Box sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 1.5, overflow: 'auto', maxHeight: '100%' }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', color: 'primary.main', letterSpacing: 0.5 }}>
        Element Properties
      </Typography>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
    <Chip label={`Type: ${element.type}`} size="small" color="primary" variant="outlined"
      sx={{ height: 20, fontSize: '0.65rem' }} />
    {(templateType === 'report' || templateType === 'bill') && (
      <FormControl size="small" sx={{ minWidth: 90 }}>
        <Select
          value={element.section || 'content'}
          onChange={e => update({ section: e.target.value as 'header' | 'content' | 'footer' })}
          sx={{ fontSize: '0.65rem', height: 22, '& .MuiSelect-select': { py: 0.25 } }}
        >
          <MenuItem value="header" sx={{ fontSize: '0.65rem' }}>Header</MenuItem>
          <MenuItem value="content" sx={{ fontSize: '0.65rem' }}>Content</MenuItem>
          <MenuItem value="footer" sx={{ fontSize: '0.65rem' }}>Footer</MenuItem>
        </Select>
      </FormControl>
    )}
  </Box>

      {/* ── Position / Size ─────────────────────────────────── */}
      <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>Position & Size</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0.75 }}>
        <TextField size="small" label="X (mm)" type="number" value={element.x}
          onChange={e => update({ x: parseFloat(e.target.value) || 0 })}
          slotProps={{ htmlInput: { step: 0.5, min: 0 } }} />
        <TextField size="small" label="Y (mm)" type="number" value={element.y}
          onChange={e => update({ y: parseFloat(e.target.value) || 0 })}
          slotProps={{ htmlInput: { step: 0.5, min: 0 } }} />
        <TextField size="small" label="Width (mm)" type="number" value={element.width}
          onChange={e => update({ width: parseFloat(e.target.value) || 10 })}
          slotProps={{ htmlInput: { step: 0.5, min: 5 } }} />
        <TextField size="small" label="Height (mm)" type="number" value={element.height}
          onChange={e => update({ height: parseFloat(e.target.value) || 10 })}
          slotProps={{ htmlInput: { step: 0.5, min: 5 } }} />
      </Box>

      <Divider />

      {/* ── Dynamic Field ─────────────────────────────────── */}
      <FormControl size="small" fullWidth>
        <InputLabel>Dynamic Field</InputLabel>
        <Select value={element.dynamicField || ''} label="Dynamic Field"
          onChange={e => update({ dynamicField: e.target.value || undefined })}>
          <MenuItem value=""><em>Static (no data)</em></MenuItem>
          {fields.map(f => (
            <MenuItem key={f.value} value={f.value}>{f.label}</MenuItem>
          ))}
        </Select>
      </FormControl>

      {/* ── Content (text) ──────────────────────────────────── */}
      {(element.type === 'text' || element.type === 'barcode') && (
        <TextField size="small" label="Content" value={element.content || ''}
          onChange={e => update({ content: e.target.value })}
          multiline={element.type === 'text'} rows={element.type === 'text' ? 2 : 1} />
      )}

      {/* ── Text Formatting ─────────────────────────────────── */}
      {element.type === 'text' && (
        <>
          <Divider />
          <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>Text Formatting</Typography>

          <Box sx={{ display: 'flex', gap: 0.5 }}>
            <FormControl size="small" sx={{ flex: 1 }}>
              <InputLabel>Font</InputLabel>
              <Select value={fmt.fontFamily} label="Font" onChange={e => updateFormatting({ fontFamily: e.target.value })}>
                {['Arial', 'Times New Roman', 'Courier New', 'Georgia', 'Verdana', 'Helvetica'].map(f => (
                  <MenuItem key={f} value={f} sx={{ fontFamily: f }}>{f}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField size="small" label="Size" type="number" value={fmt.fontSize}
              onChange={e => updateFormatting({ fontSize: parseInt(e.target.value) || 12 })}
              slotProps={{ htmlInput: { min: 6, max: 72 } }} sx={{ width: 70 }} />
          </Box>

          <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
            <ToggleButtonGroup size="small" value={fmt.fontWeight === 'bold' ? ['bold'] : []}
              onChange={(_, v) => updateFormatting({ fontWeight: v?.length ? 'bold' : 'normal' })}>
              <ToggleButton value="bold" sx={{ px: 1, py: 0.25 }}>
                <Typography sx={{ fontWeight: 700, fontSize: '0.7rem' }}>B</Typography>
              </ToggleButton>
            </ToggleButtonGroup>
            <ToggleButtonGroup size="small" value={fmt.fontStyle === 'italic' ? ['italic'] : []}
              onChange={(_, v) => updateFormatting({ fontStyle: v?.length ? 'italic' : 'normal' })}>
              <ToggleButton value="italic" sx={{ px: 1, py: 0.25 }}>
                <Typography sx={{ fontStyle: 'italic', fontSize: '0.7rem' }}>I</Typography>
              </ToggleButton>
            </ToggleButtonGroup>
            <ToggleButtonGroup size="small" value={fmt.textDecoration === 'underline' ? ['underline'] : []}
              onChange={(_, v) => updateFormatting({ textDecoration: v?.length ? 'underline' : 'none' })}>
              <ToggleButton value="underline" sx={{ px: 1, py: 0.25 }}>
                <Typography sx={{ textDecoration: 'underline', fontSize: '0.7rem' }}>U</Typography>
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>

          <ToggleButtonGroup size="small" value={fmt.textAlign} exclusive
            onChange={(_, v) => v && updateFormatting({ textAlign: v })} fullWidth>
            {(['left', 'center', 'right'] as const).map(align => (
              <ToggleButton key={align} value={align}
                sx={{ textTransform: 'capitalize', fontSize: '0.65rem', py: 0.25 }}>
                {align}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>

          <TextField size="small" label="Color" type="color" value={fmt.color}
            onChange={e => updateFormatting({ color: e.target.value })}
            sx={{ '& .MuiInputBase-root': { py: 0.25 } }} />
        </>
      )}

      {/* ── Image source ──────────────────────────────────── */}
      {element.type === 'image' && (
        <>
          <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>Image Source</Typography>
          <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.6rem', display: 'block' }}>
            Select a dynamic field that provides an image URL or data URI.
            For signatures, choose 'Signature Image 1' etc.
          </Typography>
        </>
      )}

      {/* ── Barcode format ────────────────────────────────── */}
      {element.type === 'barcode' && (
        <FormControl size="small" fullWidth>
          <InputLabel>Barcode Format</InputLabel>
          <Select value={element.barcodeFormat || 'CODE128'} label="Barcode Format"
            onChange={e => update({ barcodeFormat: e.target.value as any })}>
            <MenuItem value="CODE128">Code 128</MenuItem>
            <MenuItem value="CODE39">Code 39</MenuItem>
            <MenuItem value="EAN13">EAN-13</MenuItem>
          </Select>
        </FormControl>
      )}

      {/* ── Barcode Label Formatting ───────────────────────── */}
      {element.type === 'barcode' && (
        <>
          <Divider />
          <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
            Label Formatting
          </Typography>

          <Box sx={{ display: 'flex', gap: 0.5 }}>
            <FormControl size="small" sx={{ flex: 1 }}>
              <InputLabel>Font</InputLabel>
              <Select value={fmt.fontFamily} label="Font" onChange={e => updateFormatting({ fontFamily: e.target.value })}>
                {['Arial', 'monospace', 'Courier New', 'Helvetica', 'Verdana', 'Georgia'].map(f => (
                  <MenuItem key={f} value={f} sx={{ fontFamily: f }}>{f}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField size="small" label="Size" type="number" value={fmt.fontSize}
              onChange={e => updateFormatting({ fontSize: parseInt(e.target.value) || 8 })}
              slotProps={{ htmlInput: { min: 4, max: 24 } }} sx={{ width: 70 }} />
          </Box>

          <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
            <ToggleButtonGroup size="small" value={fmt.fontWeight === 'bold' ? ['bold'] : []}
              onChange={(_, v) => updateFormatting({ fontWeight: v?.length ? 'bold' : 'normal' })}>
              <ToggleButton value="bold" sx={{ px: 1, py: 0.25 }}>
                <Typography sx={{ fontWeight: 700, fontSize: '0.7rem' }}>B</Typography>
              </ToggleButton>
            </ToggleButtonGroup>
            <ToggleButtonGroup size="small" value={fmt.fontStyle === 'italic' ? ['italic'] : []}
              onChange={(_, v) => updateFormatting({ fontStyle: v?.length ? 'italic' : 'normal' })}>
              <ToggleButton value="italic" sx={{ px: 1, py: 0.25 }}>
                <Typography sx={{ fontStyle: 'italic', fontSize: '0.7rem' }}>I</Typography>
              </ToggleButton>
            </ToggleButtonGroup>
            <ToggleButtonGroup size="small" value={fmt.textDecoration === 'underline' ? ['underline'] : []}
              onChange={(_, v) => updateFormatting({ textDecoration: v?.length ? 'underline' : 'none' })}>
              <ToggleButton value="underline" sx={{ px: 1, py: 0.25 }}>
                <Typography sx={{ textDecoration: 'underline', fontSize: '0.7rem' }}>U</Typography>
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>

          <Box sx={{ display: 'flex', gap: 0.75, alignItems: 'center' }}>
            <ToggleButtonGroup size="small" value={fmt.textAlign} exclusive
              onChange={(_, v) => v && updateFormatting({ textAlign: v })}>
              {(['left', 'center', 'right'] as const).map(align => (
                <ToggleButton key={align} value={align}
                  sx={{ textTransform: 'capitalize', fontSize: '0.65rem', py: 0.25, px: 1 }}>
                  {align}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <TextField size="small" label="Color" type="color" value={fmt.color}
              onChange={e => updateFormatting({ color: e.target.value })}
              sx={{ flex: 1, '& .MuiInputBase-root': { py: 0.25 } }} />
          </Box>
        </>
      )}

      {/* ── Table columns ──────────────────────────────────── */}
      {element.type === 'table' && (
        <>
          <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>Table Columns</Typography>
          {(element.columns || []).map((col, i) => (
            <Box key={i} sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
              <TextField size="small" value={col.header} onChange={e => {
                const cols = [...(element.columns || [])];
                cols[i] = { ...cols[i], header: e.target.value };
                update({ columns: cols });
              }} sx={{ flex: 1 }} slotProps={{ htmlInput: { style: { fontSize: '0.75rem' } } }} />
              <TextField size="small" value={col.width} onChange={e => {
                const cols = [...(element.columns || [])];
                cols[i] = { ...cols[i], width: e.target.value };
                update({ columns: cols });
              }} sx={{ width: 60 }} slotProps={{ htmlInput: { style: { fontSize: '0.75rem' } } }} />
              <IconButton size="small" color="error" onClick={() => {
                const cols = (element.columns || []).filter((_, j) => j !== i);
                update({ columns: cols });
              }}>
                <DeleteIcon sx={{ fontSize: 14 }} />
              </IconButton>
            </Box>
          ))}
          <Button size="small" variant="outlined" sx={{ fontSize: '0.65rem', textTransform: 'none' }}
            onClick={() => update({ columns: [...(element.columns || []), { header: 'New', width: '20%', dynamicField: '' }] })}>
            + Add Column
          </Button>
        </>
      )}

      {/* ── Style for any element ───────────────────────────── */}
      <Divider />
      <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>Style</Typography>
      <Box sx={{ display: 'flex', gap: 0.75 }}>
        <TextField size="small" label="BG Color" type="color" value={element.backgroundColor || '#ffffff'}
          onChange={e => update({ backgroundColor: e.target.value === '#ffffff' ? undefined : e.target.value })}
          sx={{ flex: 1, '& .MuiInputBase-root': { py: 0.25 } }} />
        <TextField size="small" label="Border" type="color" value={element.borderColor || '#cccccc'}
          onChange={e => update({ borderColor: e.target.value === '#cccccc' ? undefined : e.target.value })}
          sx={{ flex: 1, '& .MuiInputBase-root': { py: 0.25 } }} />
      </Box>
      <Box sx={{ display: 'flex', gap: 0.75 }}>
        <TextField size="small" label="Border W" type="number" value={element.borderWidth || 0}
          onChange={e => update({ borderWidth: parseInt(e.target.value) || 0 })}
          slotProps={{ htmlInput: { min: 0, max: 10 } }} />
        <TextField size="small" label="Radius" type="number" value={element.borderRadius || 0}
          onChange={e => update({ borderRadius: parseInt(e.target.value) || 0 })}
          slotProps={{ htmlInput: { min: 0, max: 50 } }} />
      </Box>

      {/* ── Results Table Column Configuration ──────────── */}
      {element.dynamicField === 'resultsTable' && (
        <>
          <Divider />
          <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>Results Table Columns</Typography>
          <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.6rem', display: 'block', mb: 0.5 }}>
            Toggle which columns appear in the results table.
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            {[
              { key: 'test', label: 'Test' },
              { key: 'result', label: 'Result' },
              { key: 'unit', label: 'Unit' },
              { key: 'refRange', label: 'Reference Range' },
              { key: 'method', label: 'Method' },
              { key: 'flag', label: 'Flag' },
              { key: 'remarks', label: 'Remarks' },
            ].map(col => {
              const cols = element.resultsColumns || { test: true, result: true, unit: true, refRange: true, method: true, flag: true, remarks: false };
              const checked = (cols as any)[col.key] !== false;
              return (
                <Box key={col.key} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <input type="checkbox" checked={checked}
                    onChange={e => update({ resultsColumns: { ...cols, [col.key]: e.target.checked } })} />
                  <Typography variant="caption">{col.label}</Typography>
                </Box>
              );
            })}
          </Box>
        </>
      )}

      {/* ── Hide when empty ──────────────────────────────────── */}
      {element.dynamicField && element.dynamicField !== 'resultsTable' && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="caption">Hide when empty</Typography>
          <input type="checkbox" checked={element.hideWhenEmpty || false}
            onChange={e => update({ hideWhenEmpty: e.target.checked })} />
        </Box>
      )}
    </Box>
  );
}
