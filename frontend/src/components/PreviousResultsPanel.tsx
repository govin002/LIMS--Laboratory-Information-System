import { useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Chip from '@mui/material/Chip';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';
import HistoryIcon from '@mui/icons-material/History';
import { useTheme } from '@mui/material/styles';
import { getResultsByPatient } from '../lib/api';
import { formatShortDate } from '../lib/utils';

/** Shape returned by GET /results/patient/:patientId (backend findByPatient). */
interface HistoryBillItem {
  id: string;
  testId: string;
  status: string;
  test: { id: string; name: string };
  bill: { id: string; billNo: string; labNo: string | null; billedAt: string };
  specimen: {
    testResults?: {
      parameterResults?: {
        parameterId: string;
        value: string | null;
        parameter?: {
          name?: string;
          unit?: string | null;
          referenceRange?: string | null;
        } | null;
      }[];
    }[] | null;
  } | null;
}

interface HistoryRow {
  key: string;
  label: string;
  value: string;
  unit: string;
  flag: 'high' | 'low' | null;
}

interface HistoryGroup {
  key: string;
  date: string;
  labNo: string | null;
  rows: HistoryRow[];
}

const MAX_GROUPS = 8;

/** Minimal numeric flag derivation from a reference range like "70 - 100",
    "< 200", "<= 200", "> 40" or ">= 40". Non-numeric values get no flag. */
function deriveFlag(value: string | null, refRange: string | null | undefined): 'high' | 'low' | null {
  if (!value) return null;
  const v = parseFloat(value);
  if (isNaN(v) || !refRange) return null;
  const range = refRange.trim();
  const span = range.match(/^(-?\d+(?:\.\d+)?)\s*[-–]\s*(-?\d+(?:\.\d+)?)/);
  if (span) {
    const lo = parseFloat(span[1]);
    const hi = parseFloat(span[2]);
    if (v > hi) return 'high';
    if (v < lo) return 'low';
    return null;
  }
  const upper = range.match(/^<=?\s*(-?\d+(?:\.\d+)?)/);
  if (upper && v > parseFloat(upper[1])) return 'high';
  const lower = range.match(/^>=?\s*(-?\d+(?:\.\d+)?)/);
  if (lower && v < parseFloat(lower[1])) return 'low';
  return null;
}

interface PreviousResultsPanelProps {
  patientId: string;
  /** The item currently being entered — excluded from its own history. */
  currentItemId: string;
  currentTestId: string;
  currentTestName: string;
  onClose: () => void;
}

/**
 * Shows a patient's previous results for the current test (optionally for all
 * tests), grouped by visit (bill) with the newest first — e.g. today's fasting
 * glucose next to the value from two days ago — while entering results.
 */
export default function PreviousResultsPanel({
  patientId,
  currentItemId,
  currentTestId,
  currentTestName,
  onClose,
}: PreviousResultsPanelProps) {
  const theme = useTheme();
  const [items, setItems] = useState<HistoryBillItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [allTests, setAllTests] = useState(false);

  useEffect(() => {
    if (!patientId) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    getResultsByPatient(patientId)
      .then((data: unknown) => {
        if (cancelled) return;
        setItems(Array.isArray(data) ? (data as HistoryBillItem[]) : []);
      })
      .catch(() => {
        if (cancelled) return;
        setError('Could not load previous results');
        setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [patientId, currentItemId]);

  /** Matching items (same test, or everything when the toggle is on) with
      saved parameter results, newest visit first. */
  const matched = useMemo(() => {
    return items.filter((i) => {
      if (i.id === currentItemId) return false;
      if (i.status === 'cancelled' || i.status === 'pending') return false;
      const prs = i.specimen?.testResults?.[0]?.parameterResults;
      if (!prs || prs.length === 0) return false;
      if (allTests) return true;
      return i.testId === currentTestId || i.test?.name === currentTestName;
    });
  }, [items, currentItemId, currentTestId, currentTestName, allTests]);

  /** Group matched items by visit (bill) and flatten their parameter rows. */
  const groups = useMemo<HistoryGroup[]>(() => {
    const byBill = new Map<string, HistoryBillItem[]>();
    for (const item of matched) {
      const billKey = item.bill?.id || item.id;
      const list = byBill.get(billKey) || [];
      list.push(item);
      byBill.set(billKey, list);
    }
    const result: HistoryGroup[] = [];
    for (const [billKey, groupItems] of byBill) {
      const first = groupItems[0];
      const multiTest =
        allTests || new Set(groupItems.map((i) => i.testId)).size > 1;
      const rows: HistoryRow[] = [];
      for (const item of groupItems) {
        const prs = item.specimen?.testResults?.[0]?.parameterResults || [];
        for (const pr of prs) {
          if (!pr.value) continue;
          rows.push({
            key: `${item.id}-${pr.parameterId}`,
            label: multiTest
              ? `${item.test?.name || 'Test'} — ${pr.parameter?.name || pr.parameterId}`
              : pr.parameter?.name || pr.parameterId,
            value: pr.value,
            unit: pr.parameter?.unit || '',
            flag: deriveFlag(pr.value, pr.parameter?.referenceRange),
          });
        }
      }
      if (rows.length === 0) continue;
      result.push({
        key: billKey,
        date: formatShortDate(first.bill?.billedAt || ''),
        labNo: first.bill?.labNo || null,
        rows,
      });
    }
    return result;
  }, [matched, allTests]);

  return (
    <Box
      sx={{
        mb: 2.5,
        p: 1.25,
        borderRadius: 1.5,
        border: '1px solid',
        borderColor: theme.palette.primary.main + '40',
        bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.02)' : '#F8FAFC',
      }}
    >
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <HistoryIcon sx={{ fontSize: 16, color: theme.palette.primary.main }} />
        <Typography sx={{ fontWeight: 700, fontSize: '0.8125rem' }}>
          Previous Results
        </Typography>
        <Typography
          variant="caption"
          sx={{ color: theme.palette.text.secondary, fontSize: '0.6875rem' }}
        >
          {allTests ? 'all tests' : currentTestName} · newest first
        </Typography>
        <Box sx={{ flex: 1 }} />
        <FormControlLabel
          control={
            <Checkbox
              size="small"
              checked={allTests}
              onChange={(e) => setAllTests(e.target.checked)}
              sx={{ p: 0.25 }}
            />
          }
          label="All tests"
          sx={{ m: 0, '& .MuiFormControlLabel-label': { fontSize: '0.6875rem' } }}
        />
        <IconButton size="small" onClick={onClose} sx={{ color: theme.palette.text.secondary }}>
          <CloseIcon sx={{ fontSize: 16 }} />
        </IconButton>
      </Box>

      {/* Body */}
      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
          <CircularProgress size={18} />
        </Box>
      ) : error ? (
        <Typography variant="body2" sx={{ color: theme.palette.error.main, fontSize: '0.75rem' }}>
          {error}
        </Typography>
      ) : groups.length === 0 ? (
        <Typography variant="body2" sx={{ color: theme.palette.text.secondary, fontSize: '0.75rem', py: 1 }}>
          No previous results found for this patient{allTests ? '' : ` — ${currentTestName}`}.
        </Typography>
      ) : (
        <>
          {groups.slice(0, MAX_GROUPS).map((group) => (
            <Box key={group.key} sx={{ mb: 1.25 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                <Typography sx={{ fontWeight: 700, fontSize: '0.6875rem', color: theme.palette.text.primary }}>
                  {group.date}
                </Typography>
                {group.labNo && (
                  <Chip
                    label={`Lab ${group.labNo}`}
                    size="small"
                    sx={{ height: 16, fontSize: '0.5625rem', fontWeight: 700, bgcolor: theme.palette.divider }}
                  />
                )}
                <Box sx={{ flex: 1, borderBottom: '1px dashed', borderColor: theme.palette.divider }} />
              </Box>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(140px, 2fr) minmax(80px, 1fr) minmax(60px, 0.7fr)',
                  gap: '2px 8px',
                  alignItems: 'center',
                }}
              >
                {['Parameter', 'Value', 'Unit'].map((h) => (
                  <Typography
                    key={h}
                    variant="caption"
                    sx={{ fontWeight: 600, color: theme.palette.text.disabled, fontSize: '0.5625rem', textTransform: 'uppercase' }}
                  >
                    {h}
                  </Typography>
                ))}
                {group.rows.map((row) => (
                  <Box key={row.key} sx={{ display: 'contents' }}>
                    <Typography variant="body2" sx={{ fontSize: '0.75rem' }}>
                      {row.label}
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Typography variant="body2" sx={{ fontSize: '0.75rem', fontWeight: 600 }}>
                        {row.value}
                      </Typography>
                      {row.flag && (
                        <Typography
                          sx={{
                            fontSize: '0.5625rem',
                            fontWeight: 800,
                            color: row.flag === 'high' ? '#DC2626' : '#2563EB',
                          }}
                        >
                          {row.flag === 'high' ? '↑H' : '↓L'}
                        </Typography>
                      )}
                    </Box>
                    <Typography variant="body2" sx={{ fontSize: '0.75rem', color: theme.palette.text.secondary }}>
                      {row.unit}
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          ))}
          {groups.length > MAX_GROUPS && (
            <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontSize: '0.625rem' }}>
              + {groups.length - MAX_GROUPS} older visits not shown
            </Typography>
          )}
        </>
      )}
    </Box>
  );
}
