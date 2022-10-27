import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter as Router } from 'react-router-dom';

import { ErrorBoundary } from '../ErrorBoundary';
import { ThemeProvider } from '../theme';
import { App } from './App';
import { AuthProvider } from './auth';

function Root() {
  return (
    <React.StrictMode>
      <ErrorBoundary>
        <ThemeProvider>
          <AuthProvider>
            <Router>
              <App />
            </Router>
          </AuthProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </React.StrictMode>
  );
}

createRoot(document.getElementById('root')!).render(<Root />);
