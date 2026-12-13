import { type ReactNode, use, useMemo } from 'react';

import { toLanguageTag } from './languageTag';
import { LocaleContext } from './localeContext';
import { type ComponentTexts, enTexts, nbTexts, nnTexts } from './texts';
import { type FoundText, TextsContext } from './useText';

type TextKey = keyof ComponentTexts;

const languages = [
  { texts: enTexts, locale: 'en' },
  { texts: nbTexts, locale: 'nb' },
  { texts: nnTexts, locale: 'nn' },
];

/**
 * The texts of the library in the language of `locale`, like `nbTexts` for
 * `nb-NO`, or English.
 */
function builtInTexts(locale: string | undefined) {
  const language = locale?.split('-')[0].toLowerCase();
  // `no` is Norwegian, and most write bokmål.
  if (language === 'nb' || language === 'no') {
    return languages[1];
  }
  if (language === 'nn') {
    return languages[2];
  }
  return languages[0];
}

/**
 * The language of a text, for the plural rules. A plural text from the
 * library, also from a spread like `{ ...nbTexts }`, is the same object, and
 * has the rules of its own language: `enTexts` with `locale="ja"` says
 * "1 star". Other texts follow the locale of the provider.
 */
function textLocale(key: TextKey, text: FoundText['text'], locale: string) {
  if (typeof text !== 'string') {
    for (const language of languages) {
      if (language.texts[key] === text) {
        return language.locale;
      }
    }
  }
  return locale;
}

export interface LocaleProviderProps {
  /**
   * A language tag, like `nb-NO`, `en-US` or `de`. `en_US` works too. A tag
   * that is not valid, or `undefined`, gives the defaults, for example while
   * the user's language is loading.
   */
  locale: string | undefined;
  /**
   * The texts in the components, for your own words or a language the
   * library has no texts for. A text that is left out comes from the
   * `LocaleProvider` around this one, or else from the texts of the library
   * in the language of `locale`. Keep the object outside the component, so
   * it is the same on every render.
   */
  texts?: Partial<ComponentTexts>;
  children: ReactNode;
}

/**
 * Sets the language and region for the components inside, for example the
 * date format in `DatePicker`, month names in `Calendar`, 12 or 24 hours in
 * `TimePicker`, number format in `Money`, `NumberInput`, `Counter` and
 * `PaginationControls`, and counts in the texts. A `locale`
 * prop on a component wins over this.
 *
 * The words in the components, like "Close", follow the language of
 * `locale`: `nb` (and `no`) gives `nbTexts`, `nn` gives `nnTexts`, and other
 * languages English. `texts` changes them. `texts={enTexts}` keeps English
 * with the dates and numbers of another locale. A prop on a component, like
 * `confirmLabel` on `Dialog`, wins.
 */
export function LocaleProvider({
  locale,
  texts,
  children,
}: LocaleProviderProps) {
  const tag = useMemo(() => toLanguageTag(locale), [locale]);
  const parentFind = use(TextsContext).find;
  const value = useMemo(() => {
    const builtIn = builtInTexts(tag);
    return {
      // A text set here, or else on a provider around this one.
      find: texts
        ? (key: TextKey): FoundText | undefined => {
            const text = texts[key];
            return text == null
              ? parentFind(key)
              : { text, locale: textLocale(key, text, tag ?? 'en') };
          }
        : parentFind,
      builtIn: (key: TextKey): FoundText => ({
        text: builtIn.texts[key],
        locale: builtIn.locale,
      }),
    };
  }, [texts, tag, parentFind]);
  return (
    <LocaleContext value={tag}>
      <TextsContext value={value}>{children}</TextsContext>
    </LocaleContext>
  );
}

/** The locale from the nearest `LocaleProvider`, or `undefined`. */
export function useLocale(): string | undefined {
  return use(LocaleContext);
}
