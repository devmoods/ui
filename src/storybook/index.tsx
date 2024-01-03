import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter as Router } from 'react-router-dom';

import { App } from './App';
import { AuthProvider } from './auth';
import { GroupByCategoryStore } from './store';
import { ErrorBoundary } from '../ErrorBoundary';
import { ThemeProvider } from '../theme';
import { ToastProvider } from '../Toast';

function Root() {
  return (
    <StrictMode>
      <ErrorBoundary>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <Router>
                <GroupByCategoryStore.Provider>
                  <App />
                </GroupByCategoryStore.Provider>
              </Router>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </StrictMode>
  );
}

createRoot(document.getElementById('root')!).render(<Root />);
