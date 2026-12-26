import { useState } from 'react';

import { Button } from './Button';
import { Card } from './Card';
import { Stack } from './Layout';
import { createTheme } from './theme';
import { ThemePicker } from './ThemePicker';
import { ThemeScope } from './ThemeScope';

export const category = 'forms';

const OPTIONS = [
  {
    value: 'forest',
    label: 'Forest',
    theme: createTheme({ colors: { primary: '#2c6e49' } }),
  },
  {
    value: 'ocean',
    label: 'Ocean',
    theme: createTheme({ colors: { primary: '#1d4ed8' } }),
  },
  {
    value: 'berry',
    label: 'Berry',
    theme: createTheme({
      colors: { primary: '#be185d' },
      borderRadius: { s: '12px', m: '16px' },
    }),
  },
  {
    value: 'paper',
    label: 'Paper',
    theme: createTheme({
      colors: { primary: '#1f2937', surface: '#fbf7ef' },
      fonts: { heading: 'Georgia, serif' },
      borderRadius: { s: '0', m: '0' },
    }),
  },
];

/**
 * Let the user pick the look of their shop. `ThemeScope` shows a preview
 * of the picked theme without changing the rest of the page.
 * With `name` and `form`, the choice can be sent with a form elsewhere.
 * Canceling a radio click skips `onChange`. The form follows the value
 * the app chooses.
 */
export function ShopLook() {
  const [value, setValue] = useState('forest');
  const picked = OPTIONS.find((option) => option.value === value)!;

  return (
    <Stack spacing="l" style={{ maxWidth: 640 }}>
      <ThemePicker
        label="Look of your shop"
        options={OPTIONS}
        value={value}
        onChange={setValue}
      />
      <Stack spacing="xs">
        <span className="dmk-text-footnote dmk-text-muted">Preview</span>
        <ThemeScope theme={picked.theme}>
          <Card
            title="Oak dining table"
            description="Seats six. Some marks on the top. 4 900 kr."
            actions={<Button>Add to cart</Button>}
          />
        </ThemeScope>
      </Stack>
    </Stack>
  );
}
