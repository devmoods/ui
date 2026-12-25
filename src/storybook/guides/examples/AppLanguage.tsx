import { type ReactNode } from 'react';

import { LocaleProvider, nbTexts, type ComponentTexts } from '../../../index';

// Outside the component, so it is the same object on every render.
const texts: ComponentTexts = {
  ...nbTexts,
  'pagination.perPage': '{count} varer per side',
};

export function AppLanguage({ children }: { children: ReactNode }) {
  return (
    <LocaleProvider locale="nb-NO" texts={texts}>
      {children}
    </LocaleProvider>
  );
}
