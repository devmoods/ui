'use client';

import { createTheme, Stack, ThemeScope, Tooltip } from '@devmoods/ui';

// The same theme as the page, so a popup looks the same in and out of it.
const theme = createTheme({});

export default function PopupStylesPage() {
  return (
    <Stack spacing="l">
      <Tooltip title="Outside">
        <button type="button">Outside</button>
      </Tooltip>
      <ThemeScope theme={theme}>
        <Tooltip title="Inside">
          <button type="button">Inside</button>
        </Tooltip>
      </ThemeScope>
    </Stack>
  );
}
