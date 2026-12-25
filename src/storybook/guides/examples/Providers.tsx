import { type ReactNode } from 'react';

import {
  ActionSheetProvider,
  ConfirmProvider,
  LocaleProvider,
  ThemeProvider,
  ToastProvider,
  createTheme,
} from '../../../index';

const theme = createTheme({ colors: { primary: '#2563eb' } });

export function Providers({ children }: { children: ReactNode }) {
  return (
    <LocaleProvider locale="en-US">
      <ThemeProvider theme={theme} allowDarkMode respectDefaultDarkMode>
        <ToastProvider>
          <ConfirmProvider>
            <ActionSheetProvider>{children}</ActionSheetProvider>
          </ConfirmProvider>
        </ToastProvider>
      </ThemeProvider>
    </LocaleProvider>
  );
}
