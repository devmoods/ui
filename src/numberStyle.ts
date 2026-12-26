import { cacheGetOrSet } from './format/cache';
import { intlLocales, toLanguageTag } from './languageTag';

/** A JavaScript number as text, like `-1.5` or `1e3`. */
export const NUMERIC = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

/**
 * Writes a number as plain digits, like `0.0000001`. JavaScript writes very
 * small and very big numbers with an exponent, like `1e-7`, which the field
 * does not take.
 */
export function plainNumber(value: number) {
  const text = `${value}`;
  const match = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(text);
  if (!match) {
    return text;
  }
  const [, sign, whole, fraction = '', exponent] = match;
  const digits = whole! + fraction;
  const point = whole!.length + Number(exponent);
  // JavaScript uses an exponent only below 1e-6 and from 1e21 up, so the
  // point is before or after all the digits.
  return point <= 0
    ? `${sign}0.${'0'.repeat(-point)}${digits}`
    : `${sign}${digits}${'0'.repeat(point - digits.length)}`;
}

/**
 * A number in a form, like `1234.5` in every locale. Empty for text that is
 * not a number, like in a native number field.
 */
export function toFormNumber(value: number | '') {
  return Number.isFinite(value) ? plainNumber(value as number) : '';
}

/** How a language writes numbers, like `1 234,5` in Norwegian. */
export interface NumberStyle {
  /** The decimal mark, `.` or `,`. */
  decimal: '.' | ',';
  /** The marks read between groups of digits. Can be empty. */
  groups: string;
  /** The digits before the last mark, as a pattern for `RegExp` and HTML. */
  groupedDigits: string;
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
  pairs = false,
): NumberStyle {
  // A space between groups can be typed as a normal space too.
  const groups = (/\s/.test(group) ? [' ', '\u00a0', '\u202f'] : [group])
    .filter((mark) => mark !== decimal)
    .join('');
  const groupClass = escapeRegex(groups);
  // Groups of three, like `1,234,567`. In India also of two before the last
  // three, like `12,34,567`.
  const threes = `[0-9]{1,3}([${groupClass}][0-9]{3})+`;
  const groupedDigits = pairs
    ? `(${threes}|[0-9]{1,2}([${groupClass}][0-9]{2})*[${groupClass}][0-9]{3})`
    : threes;
  const point = escapeRegex(decimal);
  // Require the point before the second run of digits. Otherwise a long
  // invalid paste tries every way to split the digits between the runs.
  const plain = new RegExp(
    `^[+-]?(?:\\d+(?:${point}\\d*)?|${point}\\d+)(?:[eE][+-]?\\d+)?$`,
  );
  const grouped = new RegExp(`^[+-]?${groupedDigits}(?:${point}\\d+)?$`);
  const anyGroup = new RegExp(`[${groupClass}]`, 'g');
  // A `.` is also read as a decimal mark, like 1.5 from an API, unless the
  // language puts it between groups, like German 1.500.
  const dotToo = decimal === ',' && !groups.includes('.');
  return {
    decimal,
    groups,
    groupedDigits,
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
  return cacheGetOrSet(numberStyles, tag, () => {
    const parts = new Intl.NumberFormat(intlLocales(tag)).formatToParts(
      1234567.8,
    );
    const decimal = parts.find((part) => part.type === 'decimal')?.value;
    const group = parts.find((part) => part.type === 'group')?.value;
    // Without a group mark, numbers are read without groups.
    return makeNumberStyle(
      decimal === ',' ? ',' : '.',
      group ?? '',
      // `12,34,567`, as in India.
      parts.filter((part) => part.type === 'integer')[1]?.value.length === 2,
    );
  });
}
