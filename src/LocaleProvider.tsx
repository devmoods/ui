import { type ReactNode, use, useMemo } from 'react';

import { toLanguageTag } from './languageTag';
import { LocaleContext } from './localeContext';
import { type ComponentTexts } from './texts';
import { createFindText, TextsContext } from './useText';

export interface LocaleProviderProps {
  /**
   * A language tag, like `nb-NO`, `en-US` or `de`. `en_US` works too. A tag
   * that is not valid, or `undefined`, gives the defaults, for example while
   * the user's language is loading.
   */
  locale: string | undefined;
  /**
   * The texts in the components, like `nbTexts`. A text that is left out
   * comes from the `LocaleProvider` around this one, or is English. Keep the
   * object outside the component, so it is the same on every render.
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
 * `texts` sets the words in the components, like "Close". They are English
 * until you set them, also with another `locale`. A prop on a component, like
 * `confirmLabel` on `Dialog`, wins.
 */
export function LocaleProvider({
  locale,
  texts,
  children,
}: LocaleProviderProps) {
  const tag = useMemo(() => toLanguageTag(locale), [locale]);
  const parentFindText = use(TextsContext);
  const findText = useMemo(
    () =>
      texts
        ? createFindText(texts, tag ?? 'en', parentFindText)
        : parentFindText,
    [texts, tag, parentFindText],
  );
  return (
    <LocaleContext value={tag}>
      <TextsContext value={findText}>{children}</TextsContext>
    </LocaleContext>
  );
}

/** The locale from the nearest `LocaleProvider`, or `undefined`. */
export function useLocale(): string | undefined {
  return use(LocaleContext);
}
