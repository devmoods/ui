import { readdirSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import { expectCleanHydration, waitForHydration, watchErrors } from './helpers';

import manifest from '../examples/manifest.json' with { type: 'json' };

test.describe('llms.txt examples hydrate', () => {
  for (const example of manifest) {
    test(`${example.path} (${example.names.join(', ')})`, async ({ page }) => {
      await expectCleanHydration(page, example.path);
    });
  }
});

// An example that reads today's date in the first render, like a default
// range, shows another day in a browser 25 hours behind the server (see
// dates.spec.ts), and fails to hydrate.
test.describe('llms.txt examples hydrate when the browser is on another day', () => {
  test.use({ timezoneId: 'Pacific/Pago_Pago' });
  for (const example of manifest) {
    test(`${example.path} (${example.names.join(', ')})`, async ({ page }) => {
      await expectCleanHydration(page, example.path);
    });
  }
});

test('the index page hydrates', async ({ page }) => {
  await expectCleanHydration(page, '/');
});

// The index lists every page of the app, so each can be found by hand.
// `app/docs` holds the pages made from llms.txt, listed from the manifest.
test('the index page links to every page', async ({ page }) => {
  const app = new URL('../app/', import.meta.url);
  const pages = readdirSync(app, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() && entry.name !== 'api' && entry.name !== 'docs',
    )
    .map((entry) => `/${entry.name}`)
    .sort();
  await page.goto('/');
  const links = await page
    .getByRole('link')
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('href') ?? ''),
    );
  expect(pages.filter((path) => !links.includes(path))).toEqual([]);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the phone layout hydrates', async ({ page }) => {
    await expectCleanHydration(page, '/mobile-layout');
  });
});

test('a Server Component renders library components and format (#17)', async ({
  page,
}) => {
  await expectCleanHydration(page, '/server');
  await expect(
    page.getByRole('heading', { name: 'Server page' }),
  ).toBeVisible();
  await expect(page.locator('#format')).toContainText('2026-10-20');
  await expect(
    page.getByRole('button', { name: 'Server button' }),
  ).toBeVisible();
  // Library functions are client references, so a Server Component can
  // pass them to a Client Component.
  await expect(page.locator('#deep-equal')).toHaveText('equal');
});

test('a Server Component sets the texts (#74)', async ({ page }) => {
  await expectCleanHydration(page, '/server');
  await expect(page.getByRole('button', { name: 'Meny' })).toBeVisible();
  for (const name of ['Ingen vurdering', '1 fisk', '2 fisker']) {
    await expect(page.getByRole('radio', { name, exact: true })).toBeAttached();
  }
  // The texts are plain data, not client code, so the server can read them.
  await expect(page.locator('#server-texts')).toHaveText('Lukk');
});

test('the page with most components hydrates', async ({ page }) => {
  await expectCleanHydration(page, '/kitchen');
  await expect(page.locator('#hooks')).toContainText('locale=nb-NO');
});

test('client components streamed in Suspense hydrate', async ({ page }) => {
  await expectCleanHydration(page, '/stream');
  await expect(page.locator('#streamed')).toBeVisible();
  await page.getByRole('tab', { name: 'B' }).click();
  await expect(page.getByRole('tabpanel', { name: 'B' })).toBeVisible();
});

test('a Pages Router page hydrates', async ({ page }) => {
  await expectCleanHydration(page, '/legacy');
  await expect(page.locator('#legacy')).toContainText('server, count=0');
  await page.getByRole('button', { name: '+1' }).click();
  await expect(page.locator('#legacy')).toContainText('count=1');
  await expect(page).toHaveTitle('Pages Router');
});

test('a Server Component uses a client LinkButton with as={Link} (#23)', async ({
  page,
}) => {
  await expectCleanHydration(page, '/links');
  const link = page.getByRole('link', { name: 'To the server page' });
  await expect(link).toHaveAttribute('href', '/server');
  // The same classes as a Button rendered as a plain <a>.
  const plainClass = await page.locator('#plain-link').getAttribute('class');
  expect(plainClass).toBeTruthy();
  await expect(link).toHaveAttribute('class', plainClass!);
  await link.click();
  await expect(page).toHaveURL('/server');
  await expect(
    page.getByRole('heading', { name: 'Server page' }),
  ).toBeVisible();
});

test('the Helmet example sets the title in the browser (#23)', async ({
  page,
}) => {
  const example = manifest.find((e) => e.names.includes('InvoicesApp'));
  await expectCleanHydration(page, example!.path);
  await expect(page).toHaveTitle('Invoices | Acme');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    'All invoices for Acme',
  );
});

test('printing after hydration keeps the page working', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/responsive');
  await waitForHydration(page);
  // No breakpoint matches in print, and useResponsiveValue used to throw.
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#row')).toHaveCSS('flex-direction', 'row');
  await expect(page.locator('#content')).toBeVisible();
  expect(errors).toEqual([]);
});
