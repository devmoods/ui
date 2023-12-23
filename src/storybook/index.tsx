import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter as Router } from 'react-router-dom';

import { App } from './App';
import { AuthProvider } from './auth';
import { ErrorBoundary } from '../ErrorBoundary';
import { ThemeProvider } from '../theme';
import { ToastProvider } from '../Toast';

function Root() {
  return (
    <React.StrictMode>
      <ErrorBoundary>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <Router>
                <App />
              </Router>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </React.StrictMode>
  );
}

createRoot(document.getElementById('root')!).render(<Root />);
