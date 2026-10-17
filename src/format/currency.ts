const formatterCache = new Map<string, Intl.NumberFormat>();

function getFormatter(locale: string, currency: string): Intl.NumberFormat {
  const cacheKey = `${locale}-${currency}`;
  if (!formatterCache.has(cacheKey)) {
    formatterCache.set(
      cacheKey,
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
      }),
    );
  }
  return formatterCache.get(cacheKey)!;
}

export interface FormatCurrencyOptions {
  locale?: string;
  currency?: string;
}

export function formatCurrency(
  value: number,
  options: FormatCurrencyOptions = {},
): string {
  if (typeof Intl === 'undefined' || typeof Intl.NumberFormat === 'undefined') {
    return value.toString();
  }
  return getFormatter(options.locale ?? 'no', options.currency ?? 'NOK').format(
    value,
  );
}
