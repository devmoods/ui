import { type ReactNode, use, useMemo } from 'react';

import { builtInTexts, textLocale } from './builtInTexts';
import { toLanguageTag } from './languageTag';
import { LocaleContext } from './localeContext';
import { type ComponentTexts } from './texts';
import { type FoundText, TextsContext } from './useText';

type TextKey = keyof ComponentTexts;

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
  const value = useMemo(
    () => ({
      // A text set here, or else on a provider around this one.
      find: texts
        ? (key: TextKey): FoundText | undefined => {
            const text = texts[key];
            return text == null
              ? parentFind(key)
              : { text, locale: textLocale(key, text, tag ?? 'en') };
          }
        : parentFind,
      builtIn: builtInTexts(tag),
    }),
    [texts, tag, parentFind],
  );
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
