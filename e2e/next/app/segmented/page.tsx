'use client';

import {
  Button,
  createTheme,
  SegmentedControl,
  Stack,
  ThemeScope,
} from '@devmoods/ui';
import { useState } from 'react';

// Small fields, like the wall-street theme.
const dense = createTheme({
  colors: { formsPadding: '6px' },
  typography: { scale: 0.9 },
});

const options = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B' },
  { value: 'c', label: 'C' },
];

// SegmentedControl in a real browser. jsdom has no layout, so
// tests/segmented.spec.ts checks taps, sizes, focus and the disabled look.
// Stacked controls in a Stack and long counts are on /touch-sizes.
export default function Page() {
  const [disabled, setDisabled] = useState(false);
  return (
    <Stack padding="m" spacing="l">
      <ThemeScope theme={dense}>
        {/* Blocks next to each other, where margins would collapse. */}
        <div>
          <SegmentedControl
            id="block-top"
            aria-label="Block top"
            size="s"
            fullWidth
            options={options}
          />
          <SegmentedControl
            id="block-bottom"
            aria-label="Block bottom"
            size="s"
            fullWidth
            options={options}
          />
        </div>
      </ThemeScope>
      <SegmentedControl
        id="short"
        aria-label="Short counts"
        options={[
          { value: 'day', label: 'Day', count: 4 },
          { value: 'week', label: 'Week', count: 18 },
        ]}
        defaultValue="week"
      />
      <Button>Before</Button>
      <SegmentedControl
        id="unselected"
        aria-label="Unselected"
        options={options}
      />
      <Button onClick={() => setDisabled((on) => !on)}>Toggle fieldset</Button>
      <fieldset disabled={disabled}>
        <SegmentedControl
          id="in-fieldset"
          aria-label="In fieldset"
          options={options}
          defaultValue="a"
        />
      </fieldset>
    </Stack>
  );
}
