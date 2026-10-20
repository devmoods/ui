import { createContext, type ReactNode, use } from 'react';

const LocaleContext = createContext<string | undefined>(undefined);

export interface LocaleProviderProps {
  /**
   * A language tag, like `nb-NO`, `en-US` or `de`. `undefined` gives the
   * defaults, for example while the user's language is loading.
   */
  locale: string | undefined;
  children: ReactNode;
}

/**
 * Sets the language and region for the components inside, for example the
 * date format in `DatePicker`, month names in `Calendar`, 12 or 24 hours in
 * `TimePicker` and number format in `Money`. A `locale` prop on a component
 * wins over this.
 */
export function LocaleProvider({ locale, children }: LocaleProviderProps) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

/** The locale from the nearest `LocaleProvider`, or `undefined`. */
export function useLocale(): string | undefined {
  return use(LocaleContext);
}
