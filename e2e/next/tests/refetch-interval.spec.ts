// The ImportStatus example in llms.txt: useQuery with refetchInterval, with
// the timers, the fetch and the online event of a real browser.
import { expect, test, type Page } from '@playwright/test';

import { waitForHydration } from './helpers';

import manifest from '../examples/manifest.json' with { type: 'json' };

const example = manifest.find(({ names }) => names.includes('ImportStatus'))!;

// The clock stands still from the start, so only the test moves it.
async function open(page: Page) {
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 1000);
  await page.goto(example.path);
  await waitForHydration(page);
}

test('loads again until the job is done, and keeps the data on an error', async ({
  page,
}) => {
  let requests = 0;
  let answer: { status: number; json: object } = {
    status: 200,
    json: { done: false, progress: 0.2 },
  };
  await page.route('**/api/imports/*', (route) => {
    requests++;
    return route.fulfill(answer);
  });
  await open(page);
  const bar = page.getByRole('progressbar', { name: 'Import' });
  const error = page.getByText('Could not get the status');

  await expect(bar).toHaveAttribute('aria-valuenow', '20');

  answer = { status: 500, json: {} };

  // Again if the page had not set its timer yet.
  await expect(async () => {
    await page.clock.runFor(5000);

    await expect(error).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(bar).toBeVisible();

  answer = { status: 200, json: { done: true, progress: 1 } };

  await expect(async () => {
    await page.clock.runFor(5000);

    await expect(page.getByText('Import done')).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(error).toBeHidden();

  const before = requests;
  await page.clock.runFor(60_000);

  expect(requests).toBe(before);
});

test('loads at once when the network is back', async ({ page, context }) => {
  let progress = 0.2;
  await page.route('**/api/imports/*', (route) =>
    route.fulfill({ json: { done: false, progress } }),
  );
  await open(page);
  const bar = page.getByRole('progressbar', { name: 'Import' });

  await expect(bar).toHaveAttribute('aria-valuenow', '20');

  progress = 0.6;

  await expect(async () => {
    await context.setOffline(true);
    await context.setOffline(false);
    // Far from the 5 seconds of the interval.
    await page.clock.runFor(10);

    await expect(bar).toHaveAttribute('aria-valuenow', '60', { timeout: 1000 });
  }).toPass();
});
