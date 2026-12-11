'use client';

import {
  Button,
  Combobox,
  createTheme,
  Popover,
  Stack,
  ThemeScope,
  Tooltip,
} from '@devmoods/ui';
import { useState } from 'react';

// The same theme as the page, so a popup looks the same in and out of it.
const theme = createTheme({});

const cities = ['Oslo', 'Bergen', 'Trondheim', 'Tromsø', 'Bodø'];

export default function PopupStylesPage() {
  const [city, setCity] = useState('');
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
      <Popover
        title="Filter"
        content={
          <Combobox
            label="City"
            suggestions={cities}
            value={city}
            onChange={setCity}
          />
        }
      >
        <Button>Filter</Button>
      </Popover>
    </Stack>
  );
}
