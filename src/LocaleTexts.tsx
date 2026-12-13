import { type ReactNode, use, useMemo } from 'react';

import { builtInTexts } from './builtInTexts';
import { toLanguageTag } from './languageTag';
import { TextsContext } from './useText';

/**
 * Gives the components inside the texts of the library in the language of
 * `locale`, for a component with its own `locale` prop, like
 * `<DatePicker locale="nb-NO">`. Texts set on a `LocaleProvider` still win.
 * Without a locale, it changes nothing.
 */
export function LocaleTexts({
  locale,
  children,
}: {
  /** A language tag, or a date-fns locale with a `code`. */
  locale: string | { code?: string } | undefined;
  children: ReactNode;
}) {
  const parent = use(TextsContext);
  const code = typeof locale === 'string' ? locale : locale?.code;
  const value = useMemo(
    () =>
      code === undefined
        ? parent
        : { find: parent.find, builtIn: builtInTexts(toLanguageTag(code)) },
    [code, parent],
  );
  return <TextsContext value={value}>{children}</TextsContext>;
}
