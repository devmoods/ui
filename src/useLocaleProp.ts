import { useMemo } from 'react';

import { toLanguageTag } from './languageTag';
import { useLocale } from './LocaleProvider';

/**
 * The locale of a component: its `locale` prop, or else the one from
 * `LocaleProvider`. A tag in the prop is cleaned like the provider does, so
 * `en_US` works and a tag that is not valid gives the defaults. Other values,
 * like a date-fns locale, are kept as they are.
 */
export function useLocaleProp(locale: string | undefined): string | undefined;
export function useLocaleProp<T extends object>(
  locale: string | T | undefined,
): string | T | undefined;
export function useLocaleProp<T extends object>(
  locale: string | T | undefined,
): string | T | undefined {
  const contextLocale = useLocale();
  const ownLocale = useMemo(
    () => (typeof locale === 'string' ? toLanguageTag(locale) : locale),
    [locale],
  );
  return locale === undefined ? contextLocale : ownLocale;
}
