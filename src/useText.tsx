import { createContext, Fragment, type ReactNode, use } from 'react';

import { LocaleContext } from './localeContext';
import { numberText } from './numberText';
import { type ComponentTexts, enTexts, type PluralText } from './texts';

type TextKey = keyof ComponentTexts;

// Texts with elements inside are never plural.
type RichTextKey = {
  [Key in TextKey]: PluralText extends ComponentTexts[Key] ? never : Key;
}[TextKey];

interface FoundText {
  text: string | PluralText;
  /** The locale of the provider the text is from, for the plural rules. */
  locale: string;
}

export type FindText = (key: TextKey) => FoundText;

/** Finds the text in `texts`, or else in the provider around it. */
export function createFindText(
  texts: Partial<ComponentTexts>,
  locale: string,
  parent: FindText,
): FindText {
  return (key) => {
    const text = texts[key];
    return text == null ? parent(key) : { text, locale };
  };
}

export const TextsContext = createContext<FindText>((key) => ({
  text: enTexts[key],
  locale: 'en',
}));

const pluralRulesCache = new Map<string, Intl.PluralRules>();

function pluralCategory(locale: string, count: number) {
  let rules = pluralRulesCache.get(locale);
  if (rules == null) {
    // English for a language that is not known, and not the language of the
    // machine, so the server and the browser agree.
    rules = new Intl.PluralRules([locale, 'en']);
    pluralRulesCache.set(locale, rules);
  }
  return rules.select(count);
}

// Text, name, text, name and so on: "Use {value}" is `['Use ', 'value', '']`.
const splitText = (text: string) => text.split(/\{(\w+)\}/);

/**
 * Returns a function that gives the text from the nearest `LocaleProvider`
 * that has it. A `count` in the values picks the plural form. A number in
 * `count` is shown as the locale writes it, like `1 234` in `nb`.
 */
export function useText() {
  const findText = use(TextsContext);
  const numberLocale = use(LocaleContext);

  return (key: TextKey, values: Record<string, string | number> = {}) => {
    const { text, locale } = findText(key);
    const template =
      typeof text === 'string'
        ? text
        : (text[pluralCategory(locale, Number(values.count))] ?? text.other);
    const shown =
      typeof values.count === 'number'
        ? { ...values, count: numberText(values.count, numberLocale) }
        : values;
    return splitText(template)
      .map((part, index) =>
        index % 2 === 0 ? part : (shown[part] ?? `{${part}}`),
      )
      .join('');
  };
}

interface RichTextProps {
  id: RichTextKey;
  values: Record<string, ReactNode>;
}

/** A text where the values are elements. */
export function RichText({ id, values }: RichTextProps) {
  const text = use(TextsContext)(id).text as string;
  return splitText(text).map((part, index) =>
    index % 2 === 0 ? (
      part
    ) : (
      // The parts of the text are in a fixed order, so the place is the key.
      // oxlint-disable-next-line react/no-array-index-key
      <Fragment key={index}>{values[part] ?? `{${part}}`}</Fragment>
    ),
  );
}
