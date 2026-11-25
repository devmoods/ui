import '@devmoods/ui/global.css';
import '@devmoods/ui/styles.css';
import {
  ConfirmProvider,
  LocaleProvider,
  ThemeProvider,
  ToastProvider,
} from '@devmoods/ui';
import { type ReactNode } from 'react';

import { HydrationMarker } from '../components/HydrationMarker';

// A Server Component layout. The providers are client components, used here
// directly with plain props (no theme object, since createTheme is a client
// function).
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <LocaleProvider locale="nb-NO">
          <ThemeProvider allowDarkMode respectDefaultDarkMode>
            <ToastProvider>
              <ConfirmProvider>{children}</ConfirmProvider>
            </ToastProvider>
          </ThemeProvider>
        </LocaleProvider>
        <HydrationMarker />
      </body>
    </html>
  );
}
