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
import { ThemeProvider } from '../theme';
import { ToastProvider } from '../Toast';

function Inner() {
  const themeKey = toThemeKey(DefaultThemeStore.useValue());
  const theme = themes[themeKey];
  const locale = LocaleStore.useValue();

  useThemeFonts(themeKey);

  return (
    // The texts follow the locale, like `nbTexts` for `nb-NO`.
    <LocaleProvider locale={locale || undefined}>
      <ThemeProvider
        theme={theme}
        darkTheme={getDarkTheme(themeKey)}
        allowDarkMode
        respectDefaultDarkMode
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
