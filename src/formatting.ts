export type Locales = string | readonly string[];

function stableStringify(value: unknown): string {
  if (value == null) {
    return String(value);
  }
  if (typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((x) => stableStringify(x)).join(',')}]`;
  }

  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  const entries = keys.map((k) => `${JSON.stringify(k)}:${stableStringify(record[k])}`);
  return `{${entries.join(',')}}`;
}

function normalizeLocales(locales: Locales | undefined): string {
  if (!locales) {
    return '';
  }
  return Array.isArray(locales) ? locales.join(',') : locales;
}

function isValidDate(value: Date) {
  return Number.isFinite(value.getTime());
}

function toDate(value: Date | number | string): Date | null {
  const date =
    value instanceof Date ? value : typeof value === 'number' ? new Date(value) : new Date(value);
  return isValidDate(date) ? date : null;
}

const dateTimeFormatCache = new Map<string, Intl.DateTimeFormat>();
const numberFormatCache = new Map<string, Intl.NumberFormat>();

function getDateTimeFormat(locales: Locales | undefined, options: Intl.DateTimeFormatOptions) {
  const key = `${normalizeLocales(locales)}|${stableStringify(options)}`;
  const cached = dateTimeFormatCache.get(key);
  if (cached) {
    return cached;
  }
  const formatter = new Intl.DateTimeFormat(locales as any, options);
  dateTimeFormatCache.set(key, formatter);
  return formatter;
}

function getNumberFormat(locales: Locales | undefined, options: Intl.NumberFormatOptions) {
  const key = `${normalizeLocales(locales)}|${stableStringify(options)}`;
  const cached = numberFormatCache.get(key);
  if (cached) {
    return cached;
  }
  const formatter = new Intl.NumberFormat(locales as any, options);
  numberFormatCache.set(key, formatter);
  return formatter;
}

export interface FormatDateOptions extends Intl.DateTimeFormatOptions {
  locale?: Locales;
}

/**
 * Format a date using `Intl.DateTimeFormat` (localized).
 *
 * Returns an empty string for `null`/`undefined`/invalid dates.
 */
export function formatDate(
  value: Date | number | string | null | undefined,
  options: FormatDateOptions = {},
): string {
  if (value == null) {
    return '';
  }

  const date = toDate(value);
  if (!date) {
    return '';
  }

  const { locale, ...intlOptions } = options;
  const formatter = getDateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    ...intlOptions,
  });
  return formatter.format(date);
}

export interface FormatTimeOptions extends Intl.DateTimeFormatOptions {
  locale?: Locales;
}

/**
 * Format a time using `Intl.DateTimeFormat` (localized).
 *
 * Returns an empty string for `null`/`undefined`/invalid dates.
 */
export function formatTime(
  value: Date | number | string | null | undefined,
  options: FormatTimeOptions = {},
): string {
  if (value == null) {
    return '';
  }

  const date = toDate(value);
  if (!date) {
    return '';
  }

  const { locale, ...intlOptions } = options;
  const formatter = getDateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    ...intlOptions,
  });
  return formatter.format(date);
}

export interface FormatCurrencyOptions extends Omit<Intl.NumberFormatOptions, 'style' | 'currency'> {
  locale?: Locales;
  currency: string;
}

/**
 * Format a currency amount using `Intl.NumberFormat` (localized).
 *
 * Returns an empty string for `null`/`undefined`/non-finite numbers.
 */
export function formatCurrency(
  value: number | null | undefined,
  options: FormatCurrencyOptions,
): string {
  if (value == null || !Number.isFinite(value)) {
    return '';
  }

  const { locale, currency, ...intlOptions } = options;
  const formatter = getNumberFormat(locale, {
    style: 'currency',
    currency,
    ...intlOptions,
  });
  return formatter.format(value);
}

export interface FormatPercentageOptions
  extends Omit<Intl.NumberFormatOptions, 'style'> {
  locale?: Locales;
}

/**
 * Format a percentage (e.g. `0.15` => `15%`) using `Intl.NumberFormat` (localized).
 *
 * Returns an empty string for `null`/`undefined`/non-finite numbers.
 */
export function formatPercentage(
  value: number | null | undefined,
  options: FormatPercentageOptions = {},
): string {
  if (value == null || !Number.isFinite(value)) {
    return '';
  }

  const { locale, ...intlOptions } = options;
  const formatter = getNumberFormat(locale, {
    style: 'percent',
    ...intlOptions,
  });
  return formatter.format(value);
}

