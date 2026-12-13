import { type ComponentTexts, enTexts, nbTexts, nnTexts } from './texts';
import { type FoundText } from './useText';

type TextKey = keyof ComponentTexts;

const languages = [
  { texts: enTexts, locale: 'en' },
  { texts: nbTexts, locale: 'nb' },
  { texts: nnTexts, locale: 'nn' },
] as const;

const finders = languages.map(
  ({ texts, locale }) =>
    (key: TextKey): FoundText => ({ text: texts[key], locale }),
);

/**
 * Finds the texts of the library in the language of `locale`, like
 * `nbTexts` for `nb-NO`, or English. Kept out of `useText`, so an app that
 * never sets a locale does not get the other languages.
 */
export function builtInTexts(locale: string | undefined) {
  const language = locale?.split('-')[0].toLowerCase();
  // `no` is Norwegian, and most write bokmål.
  if (language === 'nb' || language === 'no') {
    return finders[1];
  }
  if (language === 'nn') {
    return finders[2];
  }
  return finders[0];
}

const samePlural = (a: object, b: unknown) =>
  typeof b === 'object' &&
  b !== null &&
  Object.keys(a).length === Object.keys(b).length &&
  Object.entries(a).every(
    ([category, text]) => (b as Record<string, unknown>)[category] === text,
  );

/**
 * The language of a text, for the plural rules. A plural text of the
 * library has the rules of its own language, also when it was spread or
 * sent from a Server Component: `enTexts` with `locale="ja"` says
 * "1 star". Other texts follow the locale of the provider.
 */
export function textLocale(
  key: TextKey,
  text: FoundText['text'],
  locale: string,
) {
  if (typeof text !== 'string') {
    for (const language of languages) {
      if (samePlural(text, language.texts[key])) {
        return language.locale;
      }
    }
  }
  return locale;
}
