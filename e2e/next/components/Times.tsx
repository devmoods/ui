'use client';

import { Stack, TimePicker } from '@devmoods/ui';

// Locales that write 12 hours in different ways (#165).
// tests/times.spec.ts checks the text.
const locales = ['en-US', 'ko-KR', 'zh-TW', 'es-MX', 'ar-EG'];

export function Times() {
  return (
    <Stack padding="m" spacing="l">
      {locales.map((locale) => (
        <TimePicker key={locale} label={locale} locale={locale} value="14:30" />
      ))}
    </Stack>
  );
}
