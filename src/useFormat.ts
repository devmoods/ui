import { useMemo } from 'react';

import { formatCurrency, type FormatCurrencyOptions } from './format/currency';
import {
  type DateIsh,
  formatDate,
  formatDateTime,
  type FormatDateOptions,
  type FormatDateTimeOptions,
  formatRelativeTime,
  type FormatRelativeTimeOptions,
  formatTime,
  type FormatTimeOptions,
} from './format/datetime';
import { formatNumber, type FormatNumberOptions } from './format/number';
import { useLocale } from './LocaleProvider';

export interface Formatters {
  formatDate: (date: DateIsh, options?: FormatDateOptions) => string;
  formatDateTime: (date: DateIsh, options?: FormatDateTimeOptions) => string;
  formatTime: (date: DateIsh, options?: FormatTimeOptions) => string;
  formatCurrency: (value: number, options?: FormatCurrencyOptions) => string;
  formatNumber: (value: number, options?: FormatNumberOptions) => string;
  /** Optional here, so an object an app made before it was added still fits. */
  formatRelativeTime?: (
    date: DateIsh | number,
    options?: FormatRelativeTimeOptions,
  ) => string;
}

// A `locale` in the options wins. `undefined` there means "not given".
const withLocale = <T extends { locale?: string }>(
  options: T | undefined,
  locale: string | undefined,
): T => ({ ...options, locale: options?.locale ?? locale }) as T;

/**
 * The functions from `@devmoods/ui/format`, with the locale from the
 * nearest `LocaleProvider`. So a date in a card looks like the date in
 * `DatePicker`. A `locale` in the options wins. Without a provider, they
 * work like the plain functions.
 */
export function useFormat(): Required<Formatters> {
  const locale = useLocale();
  return useMemo(
    () => ({
      formatDate: (date, options) =>
        formatDate(date, withLocale(options, locale)),
      formatDateTime: (date, options) =>
        formatDateTime(date, withLocale(options, locale)),
      formatTime: (date, options) =>
        formatTime(date, withLocale(options, locale)),
      formatCurrency: (value, options) =>
        formatCurrency(value, withLocale(options, locale)),
      formatNumber: (value, options) =>
        formatNumber(value, withLocale(options, locale)),
      formatRelativeTime: (date, options) =>
        formatRelativeTime(date, withLocale(options, locale)),
    }),
    [locale],
  );
}
