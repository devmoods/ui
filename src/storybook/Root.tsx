import { lazy, Suspense } from 'react';
import { BrowserRouter as Router } from 'react-router';

import { App } from './App';
import { AuthProvider } from './auth';
import { dark as nativeDark, light as nativeLight } from './nativeApp/themes';
import {
  DefaultThemeStore,
  GroupByCategoryStore,
  LayoutStore,
  LocaleStore,
} from './store';
import { useThemeFonts } from './themeFonts';
import { getDarkTheme, themes, toThemeKey } from './themes';

import { CircularProgress } from '../CircularProgress';
import { ErrorBoundary } from '../ErrorBoundary';
import { LocaleProvider } from '../LocaleProvider';
import { ThemeProvider } from '../theme';
import { ToastProvider } from '../Toast';

const NativeApp = lazy(() =>
  import('./nativeApp/NativeApp').then((module) => ({
    default: module.NativeApp,
  })),
);

// With the theme, so the page is not white in dark mode while the app loads.
const nativeAppLoading = (
  <ThemeProvider
    theme={nativeLight}
    darkTheme={nativeDark}
    allowDarkMode
    respectDefaultDarkMode
  >
    <div style={{ display: 'grid', placeItems: 'center', minHeight: '100svh' }}>
      <CircularProgress color="var(--colors-primary)" />
    </div>
  </ThemeProvider>
);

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
  // The demo of a phone app has the whole page, and a theme of its own. The
  // NativeApp story shows it in a frame.
  if (/^\/native-app\/?$/.test(window.location.pathname)) {
    return (
      <ErrorBoundary>
        <Suspense fallback={nativeAppLoading}>
          <NativeApp />
        </Suspense>
      </ErrorBoundary>
    );
  }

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
