import { BrowserRouter as Router } from 'react-router-dom';

import { App } from './App';
import { AuthProvider } from './auth';
import { DefaultThemeStore, GroupByCategoryStore, LayoutStore } from './store';
import { themes } from './themes';

import { ErrorBoundary } from '../ErrorBoundary';
import { ThemeProvider } from '../theme';
import { ToastProvider } from '../Toast';

function Inner() {
  const themeKey = DefaultThemeStore.useValue();

  return (
    <ThemeProvider
      theme={themes[themeKey as keyof typeof themes]}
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
