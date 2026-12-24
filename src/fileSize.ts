import { formatNumber } from './format/number';

const sizeUnits = ['byte', 'kilobyte', 'megabyte', 'gigabyte'];

/** A size like "20 MB", as the locale writes it. */
export function sizeText(bytes: number, locale: string | undefined) {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < sizeUnits.length - 1) {
    value /= 1024;
    unit++;
  }

  return formatNumber(value, {
    locale,
    style: 'unit',
    unit: sizeUnits[unit],
    maximumFractionDigits: 1,
  });
}
