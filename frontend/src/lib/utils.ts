import NepaliDate from 'nepali-date-converter';

/**
 * Format a number as NPR currency
 */
export function formatNPR(amount: number): string {
  return new Intl.NumberFormat('ne-NP', {
    style: 'currency',
    currency: 'NPR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Format date to readable string
 */
export function formatDate(date: string | Date | null): string {
  if (!date) return '-';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date));
}

/**
 * Format date to short date string
 */
export function formatShortDate(date: string | Date | null): string {
  if (!date) return '-';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(date));
}

/**
 * Get full patient name
 */
export function getPatientName(patient: { title?: string | null; firstName: string; lastName: string; middleName?: string | null }): string {
  return [patient.title, patient.firstName, patient.middleName, patient.lastName]
    .filter(Boolean)
    .join(' ');
}

/**
 * Get initials from patient name
 */
export function getInitials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

/**
 * Truncate UUID for display
 */
export function truncateId(id: string, chars = 8): string {
  return id.slice(0, chars);
}

/**
 * Convert a Nepali (BS) date string (YYYY-MM-DD) to an AD date string (YYYY-MM-DD)
 * Returns undefined if the input is empty or invalid.
 */
export function bsToAdDate(bsDate: string): string | undefined {
  if (!bsDate) return undefined;
  const parsed = bsDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!parsed) return undefined;
  try {
    const jsDate = new NepaliDate(parseInt(parsed[1]), parseInt(parsed[2]) - 1, parseInt(parsed[3]))
      .toJsDate();
    // Use LOCAL date parts — toISOString() returns UTC which can be
    // the previous day for timezones ahead of UTC (e.g. Nepal UTC+5:45).
    const y = jsDate.getFullYear();
    const m = String(jsDate.getMonth() + 1).padStart(2, '0');
    const d = String(jsDate.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  } catch { return undefined; }
}

/**
 * Convert an AD date string (ISO or parseable) to a BS date string (YYYY-MM-DD).
 * Returns undefined if the input is empty or invalid.
 */
export function adToBsDate(adDate: string | Date | null): string | undefined {
  if (!adDate) return undefined;
  try {
    const jsDate = typeof adDate === 'string' ? new Date(adDate) : adDate;
    if (isNaN(jsDate.getTime())) return undefined;
    const nd = new NepaliDate(jsDate);
    const y = nd.getYear();
    const m = String(nd.getMonth() + 1).padStart(2, '0');
    const d = String(nd.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  } catch { return undefined; }
}
