import { intlLocales, toLanguageTag } from './languageTag';

/** A JavaScript number as text, like `-1.5` or `1e3`. */
export const NUMERIC = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

/** How a language writes numbers, like `1 234,5` in Norwegian. */
export interface NumberStyle {
  /** The decimal mark, `.` or `,`. */
  decimal: '.' | ',';
  /** The marks read between groups of three digits. Can be empty. */
  groups: string;
  /** True when a `.` is read as a decimal mark too, like 1.5 from an API. */
  dotToo: boolean;
  /** Reads a number in this style, or gives `null`. */
  read: (text: string) => number | null;
}

const escapeRegex = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function makeNumberStyle(
  decimal: '.' | ',',
  group: string,
): NumberStyle {
  // A space between groups can be typed as a normal space too.
  const groups = (/\s/.test(group) ? [' ', '\u00a0', '\u202f'] : [group])
    .filter((mark) => mark !== decimal)
    .join('');
  const groupClass = escapeRegex(groups);
  const point = escapeRegex(decimal);
  const plain = new RegExp(
    `^[+-]?(?:\\d+${point}?\\d*|${point}\\d+)(?:[eE][+-]?\\d+)?$`,
  );
  const grouped = new RegExp(
    `^[+-]?\\d{1,3}(?:[${groupClass}]\\d{3})+(?:${point}\\d+)?$`,
  );
  const anyGroup = new RegExp(`[${groupClass}]`, 'g');
  // A `.` is also read as a decimal mark, like 1.5 from an API, unless the
  // language puts it between groups, like German 1.500.
  const dotToo = decimal === ',' && !groups.includes('.');
  return {
    decimal,
    groups,
    dotToo,
    read: (text) => {
      if (plain.test(text)) {
        return Number(text.replace(decimal, '.'));
      }
      if (groups && grouped.test(text)) {
        return Number(text.replace(anyGroup, '').replace(decimal, '.'));
      }
      return dotToo && NUMERIC.test(text) ? Number(text) : null;
    },
  };
}

/** Numbers like `1,234.5`, as in English. */
export const DOT_STYLE = makeNumberStyle('.', ',');
const numberStyles = new Map<string, NumberStyle>();

/**
 * The number style of a language, like `nb`, from `Intl`. A tag like `de_DE`
 * is read as `de-DE`. A tag that is not valid writes numbers like English.
 */
export function numberStyleFor(locale: string | undefined): NumberStyle {
  const tag = toLanguageTag(locale);
  if (!tag) {
    return DOT_STYLE;
  }
  let style = numberStyles.get(tag);
  if (!style) {
    const parts = new Intl.NumberFormat(intlLocales(tag)).formatToParts(
      12345.6,
    );
    const decimal = parts.find((part) => part.type === 'decimal')?.value;
    const group = parts.find((part) => part.type === 'group')?.value;
    // Without a group mark, numbers are read without groups.
    style = makeNumberStyle(decimal === ',' ? ',' : '.', group ?? '');
    numberStyles.set(tag, style);
  }
  return style;
}
