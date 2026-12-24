import { createContext, Fragment, type ReactNode, use } from 'react';

import { cacheGetOrSet } from './format/cache';
import { LocaleContext } from './localeContext';
import { numberText } from './numberText';
import { type ComponentTexts, enTexts, type PluralText } from './texts';

type TextKey = keyof ComponentTexts;

// Texts with elements inside are never plural.
type RichTextKey = {
  [Key in TextKey]: PluralText extends ComponentTexts[Key] ? never : Key;
}[TextKey];

export interface FoundText {
  text: string | PluralText;
  /** The language of the text, for the plural rules. */
  locale: string;
}

export interface TextsContextValue {
  /** The texts set on a `LocaleProvider`. `undefined` when none has it. */
  find: (key: TextKey) => FoundText | undefined;
  /** The texts of the library in the language of the nearest locale. */
  builtIn: (key: TextKey) => FoundText;
}

// English without a `LocaleProvider`. The other languages are in
// `LocaleProvider`, so an app that does not use it does not get them.
export const TextsContext = createContext<TextsContextValue>({
  find: () => undefined,
  builtIn: (key) => ({ text: enTexts[key], locale: 'en' }),
});

/**
 * Finds a text: from the nearest `LocaleProvider` that sets it, or else
 * from the texts of the library in the language of the nearest locale.
 */
function useFindText(): (key: TextKey) => FoundText {
  const { find, builtIn } = use(TextsContext);
  return (key) => find(key) ?? builtIn(key);
}

const pluralRulesCache = new Map<string, Intl.PluralRules>();

function pluralCategory(locale: string, count: number) {
  // English for a language that is not known, and not the language of the
  // machine, so the server and the browser agree.
  const rules = cacheGetOrSet(
    pluralRulesCache,
    locale,
    () => new Intl.PluralRules([locale, 'en']),
  );
  return rules.select(count);
}

// Text, name, text, name and so on: "Use {value}" is `['Use ', 'value', '']`.
const splitText = (text: string) => text.split(/\{(\w+)\}/);

/**
 * Returns a function that gives the text from the nearest `LocaleProvider`
 * that has it, or else in the language of the locale (English when the
 * library has no texts for it). A `count` in the values picks the plural
 * form. A number in `count` is shown as the locale writes it, like `1 234`
 * in `nb`.
 */
export function useText() {
  const findText = useFindText();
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
        index % 2 === 0
          ? part
          : Object.hasOwn(shown, part)
            ? (shown[part] ?? `{${part}}`)
            : `{${part}}`,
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
  const text = useFindText()(id).text as string;
  return splitText(text).map((part, index) =>
    index % 2 === 0 ? (
      part
    ) : (
      // The parts of the text are in a fixed order, so the place is the key.
      // oxlint-disable-next-line react/no-array-index-key
      <Fragment key={index}>
        {Object.hasOwn(values, part)
          ? (values[part] ?? `{${part}}`)
          : `{${part}}`}
      </Fragment>
    ),
  );
}
