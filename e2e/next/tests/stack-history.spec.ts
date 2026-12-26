import { expect, type Page, test } from '@playwright/test';

import { expectCleanHydration } from './helpers';

test.use({ viewport: { width: 390, height: 844 } });

async function expectPages(page: Page, ...paths: string[]) {
  await expect
    .poll(async () => JSON.parse((await page.locator('output').textContent())!))
    .toEqual({ path: paths.at(-1) ?? '', entries: paths });
  await expect(page).toHaveURL(`/stack-history${paths.at(-1) ?? ''}`);
}

const open = (page: Page, path: string, options = {}) =>
  page.evaluate(([to, how]) => window.stackHistory!.open(to, how), [
    path,
    options,
  ] as const);

const taps = (page: Page, path: string) =>
  page.getByTestId(`page ${path}`).getByRole('button', { name: 'Taps' });

test('Back, Forward and a reload keep the pages and their state', async ({
  page,
}) => {
  await expectCleanHydration(page, '/stack-history');
  await expectPages(page);

  await open(page, '#item/a');
  await expectPages(page, '#item/a');

  await taps(page, '#item/a').click();
  await open(page, '#item/b');
  await expectPages(page, '#item/a', '#item/b');

  await page.goBack();
  await expectPages(page, '#item/a');
  await expect(taps(page, '#item/a')).toHaveText('Taps 1');

  await page.goForward();
  await expectPages(page, '#item/a', '#item/b');

  await page.reload();
  await expectPages(page, '#item/a', '#item/b');

  await page.getByRole('button', { name: 'Back from #item/b' }).click();
  await expectPages(page, '#item/a');

  await page.getByRole('button', { name: 'Back from #item/a' }).click();
  await expectPages(page);
});

test('a link has the pages above it, and Back goes through them', async ({
  page,
}) => {
  await expectCleanHydration(page, '/stack-history#item/a/b/c');
  await expectPages(page, '#item/a', '#item/a/b', '#item/a/b/c');

  const length = await page.evaluate(() => window.history.length);
  const under = page.getByTestId('page #item/a/b');
  await under.evaluate((el) => (el.dataset.same = 'yes'));

  await page.evaluate(async () => {
    const { back } = window.stackHistory!;
    // Two fast taps.
    await Promise.all([back(), back()]);
  });
  await expectPages(page, '#item/a', '#item/a/b');
  // The page that was under it, and not a new one.
  await expect(under).toHaveAttribute('data-same', 'yes');

  await page.reload();
  await expectPages(page, '#item/a', '#item/a/b');

  await page.evaluate(() => window.stackHistory!.back());
  await page.evaluate(() => window.stackHistory!.back());
  await expectPages(page);
  expect(await page.evaluate(() => window.history.length)).toBe(length);
});

test('replace changes the top page, and reset starts a new trail', async ({
  page,
}) => {
  await expectCleanHydration(page, '/stack-history');
  await open(page, '#item/a');
  await open(page, '#item/b');
  await open(page, '#item/c', { replace: true });
  await expectPages(page, '#item/a', '#item/c');

  await open(page, '#item/d', { reset: true });
  await expectPages(page, '#item/d');

  await page.goBack();
  await expectPages(page, '#item/a', '#item/c');

  await page.evaluate(() => window.stackHistory!.back());
  await expectPages(page, '#item/a');
});

test('a quick Back turned around by Forward slides back in', async ({
  page,
}) => {
  await expectCleanHydration(page, '/stack-history');
  await open(page, '#item/a');
  await taps(page, '#item/a').click();
  const top = page.getByTestId('stack').locator(':scope > :last-child');
  await expect(top).not.toHaveAttribute('data-slide');

  // Slow slides, so the test does not depend on speed.
  await page.addStyleTag({
    content:
      '[data-slide], [data-along] { transition-duration: 60s !important }',
  });
  await page.evaluate(() => window.history.back());
  await expect(top).toHaveAttribute('data-slide', 'pop');
  // Turned around at once, it would only have a moment left.
  await page.getByTestId('stack').evaluate((el) => {
    for (const slide of el.getAnimations({ subtree: true })) {
      slide.currentTime = 10_000;
    }
  });
  await page.evaluate(() => window.history.forward());

  await expect(top).toHaveAttribute('data-slide', 'push');
  await expect(taps(page, '#item/a')).toHaveText('Taps 1');
});

test('the URL stays when the Next.js router renders again', async ({
  page,
}) => {
  // Next.js writes the URL it knows on each update of the router.
  const refresh = async () => {
    const done = page.waitForResponse(
      (response) => response.request().headers().rsc === '1',
    );
    await page.getByText('Refresh', { exact: true }).dispatchEvent('click');
    await (await done).finished();
  };
  await expectCleanHydration(page, '/stack-history#item/a/b');
  await expectPages(page, '#item/a', '#item/a/b');

  await open(page, '#item/c', { replace: true });
  await expectPages(page, '#item/a', '#item/c');
  await refresh();
  await page.waitForTimeout(300);
  await expectPages(page, '#item/a', '#item/c');

  await page.evaluate(() => window.stackHistory!.back());
  await expectPages(page, '#item/a');
  await refresh();
  await page.waitForTimeout(300);
  await expectPages(page, '#item/a');
});
