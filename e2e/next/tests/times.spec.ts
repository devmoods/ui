// TimePicker in locales that write 12 hours in different ways (#165). The
// field text comes from `Intl` on the server, and must be the same in the
// browser.
import { expect, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

// 14:30 in each locale on the page.
const timeLocales = {
  'en-US': '2:30 PM',
  'ko-KR': '오후 2:30',
  'zh-TW': '下午2:30',
  'es-MX': '2:30 p.m.',
  'ar-EG': '2:30 م',
};

test('the server renders the time as the locale writes it', async ({
  page,
}) => {
  // Without JavaScript, the server HTML stays.
  await page.route('**/*.js', (route) => route.abort());
  await page.goto('/times');
  for (const [locale, text] of Object.entries(timeLocales)) {
    await expect(page.getByLabel(locale)).toHaveValue(text);
  }
});

test('the times hydrate without a difference', async ({ page }) => {
  await expectCleanHydration(page, '/times');
  for (const [locale, text] of Object.entries(timeLocales)) {
    await expect(page.getByLabel(locale)).toHaveValue(text);
  }
});
