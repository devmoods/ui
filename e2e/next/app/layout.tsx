import '@devmoods/ui/global.css';
import '@devmoods/ui/styles.css';
import {
  ActionSheetProvider,
  ConfirmProvider,
  enTexts,
  LocaleProvider,
  PromptProvider,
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
        {/* An English page with Norwegian dates. Server Components can pass
            the texts, as they are plain objects. */}
        <LocaleProvider locale="nb-NO" texts={enTexts}>
          <ThemeProvider allowDarkMode respectDefaultDarkMode>
            <ToastProvider>
              <ConfirmProvider>
                <PromptProvider>
                  <ActionSheetProvider>{children}</ActionSheetProvider>
                </PromptProvider>
              </ConfirmProvider>
            </ToastProvider>
          </ThemeProvider>
        </LocaleProvider>
        <HydrationMarker />
      </body>
    </html>
  );
}
