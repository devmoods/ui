import { format } from 'date-fns';

export type DateIsh = Date | string | undefined | null;

export interface FormatDateTimeOptions {
  format?: string;
}

export function formatDateTime(
  date: DateIsh,
  options: FormatDateTimeOptions = {},
) {
  if (date == null) {
    return '';
  }
  return format(date, options.format ?? 'yyyy-MM-dd HH:mm:ss');
}

export interface FormatDateOptions {
  format?: string;
}

export function formatDate(date: DateIsh, options: FormatDateOptions = {}) {
  if (date == null) {
    return '';
  }
  return format(date, options.format ?? 'yyyy-MM-dd');
}

export interface FormatTimeOptions {
  seconds?: boolean;
}

export function formatTime(date: DateIsh, options: FormatTimeOptions = {}) {
  if (options.seconds) {
    return date != null ? format(date, 'HH:mm:ss') : '--:--:--';
  }
  return date != null ? format(date, 'HH:mm') : '--:--';
}
