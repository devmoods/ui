// The providers the storybook header needs, for its tests.
import { type ReactNode } from 'react';
import { MemoryRouter } from 'react-router';

import { AuthProvider } from './auth';
import {
  DefaultThemeStore,
  GroupByCategoryStore,
  LayoutStore,
  LocaleStore,
} from './store';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <DefaultThemeStore.Provider>
      <LocaleStore.Provider>
        <GroupByCategoryStore.Provider>
          <LayoutStore.Provider>
            <AuthProvider>
              <MemoryRouter initialEntries={['/components/Layout']}>
                {children}
              </MemoryRouter>
            </AuthProvider>
          </LayoutStore.Provider>
        </GroupByCategoryStore.Provider>
      </LocaleStore.Provider>
    </DefaultThemeStore.Provider>
  );
}
