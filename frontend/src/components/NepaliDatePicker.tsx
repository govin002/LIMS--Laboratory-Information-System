import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Popover from '@mui/material/Popover';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import { useTheme } from '@mui/material/styles';
import type { SxProps, Theme } from '@mui/material/styles';
import NepaliDate from 'nepali-date-converter';

// ─── Constants ─────────────────────────────────────────────────────

const NEPALI_MONTHS = [
  'Baisakh', 'Jestha', 'Ashad', 'Shrawan', 'Bhadra',
  'Ashwin', 'Kartik', 'Mangshir', 'Poush', 'Magh', 'Falgun', 'Chaitra',
];

const NEPALI_MONTHS_NE = [
  'बैशाख', 'जेठ', 'असार', 'श्रावण', 'भाद्र',
  'आश्विन', 'कार्तिक', 'मंसिर', 'पौष', 'माघ', 'फाल्गुन', 'चैत्र',
];

const DAYS_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

interface NepaliDatePickerProps {
  /** Current value as BS date string in YYYY-MM-DD format, or empty */
  value?: string;
  /** Called with the new BS date string (YYYY-MM-DD) or empty string when cleared */
  onChange?: (bsDate: string) => void;
  /** MUI TextField label */
  label?: string;
  /** Show error state */
  error?: boolean;
  /** Error/helper text */
  helperText?: string;
  /** Full width */
  fullWidth?: boolean;
  /** Size variant */
  size?: 'small' | 'medium';
  /** Extra styles applied to the underlying TextField */
  sx?: SxProps<Theme>;
  /** Placeholder text */
  placeholder?: string;
  /** Disabled state */
  disabled?: boolean;
  /** Required state */
  required?: boolean;
  /** Use Nepali month names */
  nepaliLanguage?: boolean;
  /**
   * Maximum selectable date as BS string (YYYY-MM-DD).
   * Defaults to today — users cannot pick future dates.
   * Pass `undefined` to allow any date.
   */
  maxDate?: string;
}

// ─── Helper Functions ─────────────────────────────────────────────

/** Get the number of days in a BS month/year */
function getDaysInBSMonth(year: number, month: number): number {
  // Try days 1 through 32, find where it wraps to next month
  const firstOfNextMonth = month === 11
    ? new NepaliDate(year + 1, 0, 1)
    : new NepaliDate(year, month + 1, 1);
  const firstOfThisMonth = new NepaliDate(year, month, 1);
  const diffMs = firstOfNextMonth.toJsDate().getTime() - firstOfThisMonth.toJsDate().getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

/** Get the day of week (0=Sunday) for the first day of a BS month */
function getFirstDayOfWeek(year: number, month: number): number {
  const adDate = new NepaliDate(year, month, 1).toJsDate();
  return adDate.getDay(); // 0=Sun, 1=Mon, ... 6=Sat
}

/** Parse a BS date string (YYYY-MM-DD) into components, or null */
function parseBSDate(str: string): { year: number; month: number; day: number } | null {
  if (!str) return null;
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = parseInt(match[1]);
  const month = parseInt(match[2]) - 1; // 0-indexed
  const day = parseInt(match[3]);
  if (year < 1970 || year > 2100 || month < 0 || month > 11 || day < 1 || day > 32) return null;
  return { year, month, day };
}

/** Format BS date components to YYYY-MM-DD string */
function formatBSDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// ─── Component ─────────────────────────────────────────────────────

export default function NepaliDatePicker({
  value, onChange, label, error, helperText,
  fullWidth, size = 'small', placeholder = 'YYYY-MM-DD (BS)',
  disabled, required, nepaliLanguage = false,
  maxDate, sx,
}: NepaliDatePickerProps) {
  const theme = useTheme();
  const anchorRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  // Calendar navigation state
  const parsed = useMemo(() => parseBSDate(value || ''), [value]);
  const todayBS = useMemo(() => NepaliDate.now(), []);
  const todayStr = useMemo(() => todayBS.format('YYYY-MM-DD'), [todayBS]);

  // Resolve max date — default to today so future dates are blocked
  const maxDateResolved = useMemo(() => {
    if (maxDate === undefined) {
      // Default: today (no future dates allowed)
      return { year: todayBS.getYear(), month: todayBS.getMonth(), day: todayBS.getDate() };
    }
    return maxDate ? parseBSDate(maxDate) || null : null;
  }, [maxDate, todayBS]);

  const [viewYear, setViewYear] = useState(parsed?.year || todayBS.getYear());
  const [viewMonth, setViewMonth] = useState(parsed?.month || todayBS.getMonth());
  const [selectedDay, setSelectedDay] = useState(parsed?.day || null);

  // Sync view when value changes externally
  useEffect(() => {
    if (parsed) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
      setSelectedDay(parsed.day);
    } else {
      setViewYear(todayBS.getYear());
      setViewMonth(todayBS.getMonth());
      setSelectedDay(null);
    }
  }, [value, todayBS]);

  /** Check if a BS date is disabled (greater than maxDate) */
  const isDisabled = useCallback((y: number, m: number, d: number): boolean => {
    if (!maxDateResolved) return false; // no limit
    if (y > maxDateResolved.year) return true;
    if (y < maxDateResolved.year) return false;
    if (m > maxDateResolved.month) return true;
    if (m < maxDateResolved.month) return false;
    return d > maxDateResolved.day;
  }, [maxDateResolved]);

  // Calendar grid data
  const daysInMonth = useMemo(() => getDaysInBSMonth(viewYear, viewMonth), [viewYear, viewMonth]);
  const firstDayOfWeek = useMemo(() => getFirstDayOfWeek(viewYear, viewMonth), [viewYear, viewMonth]);

  const calendarDays = useMemo(() => {
    const cells: (number | null)[] = [];
    // Leading blanks
    for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
    // Days
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    // Trailing blanks to complete the last week
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [daysInMonth, firstDayOfWeek]);

  const months = nepaliLanguage ? NEPALI_MONTHS_NE : NEPALI_MONTHS;

  // Generate year options (current year - 100 to current year + 20)
  const yearOptions = useMemo(() => {
    const currentYear = todayBS.getYear();
    const years: number[] = [];
    for (let y = currentYear - 100; y <= currentYear + 20; y++) years.push(y);
    return years;
  }, [todayBS]);

  const handleDayClick = (day: number) => {
    if (isDisabled(viewYear, viewMonth, day)) return; // don't select future dates
    const bsStr = formatBSDate(viewYear, viewMonth, day);
    setSelectedDay(day);
    setOpen(false);
    // Use setTimeout to ensure popover closes before parent state updates
    setTimeout(() => onChange?.(bsStr), 10);
  };

  const handleToday = () => {
    const today = NepaliDate.now();
    const bsStr = today.format('YYYY-MM-DD');
    setViewYear(today.getYear());
    setViewMonth(today.getMonth());
    setSelectedDay(today.getDate());
    setOpen(false);
    setTimeout(() => onChange?.(bsStr), 10);
  };

  const handleClear = () => {
    setSelectedDay(null);
    setOpen(false);
    setTimeout(() => onChange?.(''), 10);
  };

  const isToday = (day: number) => todayStr === formatBSDate(viewYear, viewMonth, day);
  const isSelected = (day: number) => selectedDay === day && value === formatBSDate(viewYear, viewMonth, day);

  return (
    <>
      <TextField
        ref={anchorRef}
        label={label}
        value={value || ''}
        placeholder={placeholder}
        error={error}
        helperText={helperText}
        fullWidth={fullWidth}
        size={size}
        disabled={disabled}
        required={required}
        onClick={() => !disabled && setOpen(true)}
        onChange={() => {}} // read-only via click
        slotProps={{
          input: {
            readOnly: true,
            sx: { cursor: 'pointer', '& fieldset': { borderColor: error ? theme.palette.error.main : theme.palette.divider } },
            endAdornment: (
              <Box component="span" sx={{ color: theme.palette.text.disabled, fontSize: '1rem', mr: -0.5 }}>📅</Box>
            ),
          },
        }}
        sx={[
          { '& .MuiOutlinedInput-root': { borderRadius: 1.5, bgcolor: disabled ? theme.palette.action.hover : theme.palette.background.paper } },
          ...(sx ? [sx] : []),
        ] as SxProps<Theme>}
      />

      <Popover
        open={open}
        anchorEl={anchorRef.current}
        onClose={() => setOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: { borderRadius: 2.5, p: 1.5, boxShadow: theme.palette.mode === 'dark' ? '0 8px 32px rgba(0,0,0,0.5)' : '0 8px 32px rgba(0,0,0,0.12)', width: 320 },
          },
        }}
      >
        {/* Header: Month/Year navigation */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
          <IconButton
            size="small"
            onClick={() => {
              if (viewMonth === 0) { setViewMonth(11); setViewYear(viewYear - 1); }
              else { setViewMonth(viewMonth - 1); }
            }}
            sx={{ color: theme.palette.text.secondary, '&:hover': { bgcolor: theme.palette.action.hover } }}
          >
            ◀
          </IconButton>

          <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
            {/* Month select */}
            <TextField
              select
              size="small"
              value={viewMonth}
              onChange={(e) => setViewMonth(parseInt(e.target.value))}
              sx={{
                width: 110,
                '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.8125rem', fontWeight: 600 },
                '& fieldset': { borderColor: theme.palette.divider },
              }}
            >
              {months.map((m, i) => (
                <MenuItem key={i} value={i} sx={{ fontSize: '0.8125rem' }}>{m}</MenuItem>
              ))}
            </TextField>

            {/* Year select */}
            <TextField
              select
              size="small"
              value={viewYear}
              onChange={(e) => setViewYear(parseInt(e.target.value))}
              sx={{
                width: 90,
                '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.8125rem', fontWeight: 600 },
                '& fieldset': { borderColor: theme.palette.divider },
              }}
            >
              {yearOptions.map((y) => (
                <MenuItem key={y} value={y} sx={{ fontSize: '0.8125rem' }}>{y}</MenuItem>
              ))}
            </TextField>
          </Box>

          <IconButton
            size="small"
            onClick={() => {
              if (viewMonth === 11) { setViewMonth(0); setViewYear(viewYear + 1); }
              else { setViewMonth(viewMonth + 1); }
            }}
            sx={{ color: theme.palette.text.secondary, '&:hover': { bgcolor: theme.palette.action.hover } }}
          >
            ▶
          </IconButton>
        </Box>

        {/* Day headers */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', mb: 0.5 }}>
          {DAYS_SHORT.map((d) => (
            <Box key={d} sx={{ textAlign: 'center', py: 0.5 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, color: theme.palette.text.disabled, fontSize: '0.6875rem' }}>
                {d}
              </Typography>
            </Box>
          ))}
        </Box>

        {/* Day grid */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.25 }}>
          {calendarDays.map((day, idx) => {
            if (day === null) {
              return <Box key={`blank-${idx}`} sx={{ height: 36 }} />;
            }
            const isSel = isSelected(day);
            const isT = isToday(day);
            const disabled = isDisabled(viewYear, viewMonth, day);
            const isDark = theme.palette.mode === 'dark';
            return (
              <Box
                key={`day-${day}`}
                onClick={() => handleDayClick(day)}
                sx={{
                  height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  borderRadius: 1.5,
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  userSelect: 'none',
                  bgcolor: isSel ? theme.palette.primary.main : isT ? (isDark ? theme.palette.primary.dark : '#EFF6FF') : 'transparent',
                  color: disabled
                    ? theme.palette.text.disabled
                    : isSel
                      ? theme.palette.common.white
                      : isT
                        ? (isDark ? theme.palette.text.primary : theme.palette.primary.main)
                        : theme.palette.text.primary,
                  fontWeight: isSel || isT ? 700 : 400,
                  fontSize: '0.8125rem',
                  transition: 'all 0.1s ease',
                  opacity: disabled ? 0.35 : 1,
                  '&:hover': disabled ? {} : { bgcolor: isSel ? theme.palette.primary.dark : theme.palette.action.hover },
                }}
              >
                {day}
              </Box>
            );
          })}
        </Box>

        {/* Today / Clear buttons */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1.5, pt: 1, borderTop: '1px solid', borderColor: theme.palette.divider }}>
          <Button size="small" onClick={handleClear}
            sx={{ color: theme.palette.text.secondary, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>
            Clear
          </Button>
          <Button size="small" onClick={handleToday}
            sx={{ color: theme.palette.mode === 'dark' ? theme.palette.text.primary : theme.palette.primary.main, textTransform: 'none', fontWeight: 600, fontSize: '0.75rem' }}>
            Today
          </Button>
        </Box>
      </Popover>
    </>
  );
}
