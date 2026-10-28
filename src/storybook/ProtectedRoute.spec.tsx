import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';

import { ProtectedRoute } from './App';
import { AuthProvider } from './auth';

function renderAt(path: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <p>Settings</p>
              </ProtectedRoute>
            }
          />
          <Route path="/" element={<p>Home</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

afterEach(() => {
  window.localStorage.clear();
});

test('a signed in user stays on the page after a reload', async () => {
  window.localStorage.setItem(
    'user',
    JSON.stringify({ id: '1', name: 'kari', email: 'kari@example.com' }),
  );
  renderAt('/settings');

  expect(await screen.findByText('Settings')).toBeInTheDocument();
  expect(screen.queryByText('Home')).not.toBeInTheDocument();
});

test('a signed out user is sent to the home page', async () => {
  renderAt('/settings');

  expect(await screen.findByText('Home')).toBeInTheDocument();
  expect(screen.queryByText('Settings')).not.toBeInTheDocument();
});
