import { createContext } from 'react';

/** The locale from `LocaleProvider`. In its own file, so `useText` can read it. */
export const LocaleContext = createContext<string | undefined>(undefined);
