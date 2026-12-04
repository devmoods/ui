import { BrowserRouter as Router } from 'react-router';

import { App } from './App';
import { AuthProvider } from './auth';
import {
  DefaultThemeStore,
  GroupByCategoryStore,
  LayoutStore,
  LocaleStore,
} from './store';
import { useThemeFonts } from './themeFonts';
import { getDarkTheme, themes, toThemeKey } from './themes';

import { ErrorBoundary } from '../ErrorBoundary';
import { LocaleProvider } from '../LocaleProvider';
import { nbTexts, nnTexts } from '../texts';
import { ThemeProvider } from '../theme';
import { ToastProvider } from '../Toast';

function Inner() {
  const themeKey = toThemeKey(DefaultThemeStore.useValue());
  const theme = themes[themeKey];
  const locale = LocaleStore.useValue();

  useThemeFonts(themeKey);

  return (
    <LocaleProvider
      locale={locale || undefined}
      texts={
        locale === 'nb-NO' ? nbTexts : locale === 'nn-NO' ? nnTexts : undefined
      }
    >
      <ThemeProvider
        theme={theme}
        darkTheme={getDarkTheme(themeKey)}
        allowDarkMode
      >
        <ToastProvider>
          <AuthProvider>
            <Router>
              <App />
            </Router>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </LocaleProvider>
  );
}

export function Root() {
  return (
    <ErrorBoundary>
      <DefaultThemeStore.Provider>
        <LocaleStore.Provider>
          <GroupByCategoryStore.Provider>
            <LayoutStore.Provider>
              <Inner />
            </LayoutStore.Provider>
          </GroupByCategoryStore.Provider>
        </LocaleStore.Provider>
      </DefaultThemeStore.Provider>
    </ErrorBoundary>
  );
}
