import { BrowserRouter as Router } from 'react-router';

import { App } from './App';
import { AuthProvider } from './auth';
import { DefaultThemeStore, GroupByCategoryStore, LayoutStore } from './store';
import { darkThemeKeys, themes, type ThemeKey } from './themes';

import { ErrorBoundary } from '../ErrorBoundary';
import { ThemeProvider } from '../theme';
import { ToastProvider } from '../Toast';

function Inner() {
  const themeKey = DefaultThemeStore.useValue() as ThemeKey;
  const theme = themes[themeKey];

  return (
    <ThemeProvider
      theme={theme}
      darkTheme={darkThemeKeys.has(themeKey) ? theme : undefined}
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
  );
}

export function Root() {
  return (
    <ErrorBoundary>
      <DefaultThemeStore.Provider>
        <GroupByCategoryStore.Provider>
          <LayoutStore.Provider>
            <Inner />
          </LayoutStore.Provider>
        </GroupByCategoryStore.Provider>
      </DefaultThemeStore.Provider>
    </ErrorBoundary>
  );
}
