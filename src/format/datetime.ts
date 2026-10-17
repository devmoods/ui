import { format, isValid, parseISO } from 'date-fns';

export type DateIsh = Date | string | undefined | null;

// Strings are read as ISO dates. A date only, like "2024-01-15", is that day
// in local time. `new Date()` would read it as midnight UTC, which is the day
// before west of UTC. Returns null for missing or invalid dates.
function toDate(date: DateIsh): Date | null {
  if (date == null) {
    return null;
  }
  const value = typeof date === 'string' ? parseISO(date) : date;
  return isValid(value) ? value : null;
}

export interface FormatDateTimeOptions {
  format?: string;
}

export function formatDateTime(
  date: DateIsh,
  options: FormatDateTimeOptions = {},
) {
  const value = toDate(date);
  return value ? format(value, options.format ?? 'yyyy-MM-dd HH:mm') : '';
}

export interface FormatDateOptions {
  format?: string;
}

export function formatDate(date: DateIsh, options: FormatDateOptions = {}) {
  const value = toDate(date);
  return value ? format(value, options.format ?? 'yyyy-MM-dd') : '';
}

export interface FormatTimeOptions {
  seconds?: boolean;
}

export function formatTime(date: DateIsh, options: FormatTimeOptions = {}) {
  const value = toDate(date);
  if (options.seconds) {
    return value ? format(value, 'HH:mm:ss') : '--:--:--';
  }
  return value ? format(value, 'HH:mm') : '--:--';
}
