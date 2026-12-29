import { expect, type Page, test } from '@playwright/test';

import { waitForHydration } from './helpers';

// A page can render before its CSS is there: Safari uses no stylesheet before
// all of them have loaded, like one with fonts on a slow network. Ariakit
// copies the z-index of a popup to its backdrop when the popup mounts, and it
// is `auto` then. The backdrop must still cover the header of the page, and not
// the popup.
const POPUPS = ['Sheet', 'Center', 'Drawer', 'Palette'];

// Next.js waits for its CSS before it hydrates, so a slow file does not do it
// here. This keeps the stylesheets off until `loadStyles`.
async function openWithoutStyles(page: Page) {
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      for (const link of document.querySelectorAll<HTMLLinkElement>(
        'link[rel="stylesheet"]',
      )) {
        link.media = 'not all';
      }
    });

    observer.observe(document, { childList: true, subtree: true });
    window.addEventListener('late-styles', () => observer.disconnect());
  });

  await page.goto('/popup-bars');
  await waitForHydration(page);

  await expect(page.locator('[data-backdrop][style*="auto"]')).not.toHaveCount(
    0,
  );
}

// Loads each stylesheet again, so the browser tells when it is there. `css` is
// the app's own.
async function loadStyles(page: Page, css = '') {
  await page.evaluate(async (appCss) => {
    window.dispatchEvent(new Event('late-styles'));
    const style = document.createElement('style');
    style.textContent = appCss;
    document.head.append(style);

    await Promise.all(
      [
        ...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'),
      ].map((link) => {
        const loaded = link.cloneNode() as HTMLLinkElement;
        loaded.media = 'all';
        return new Promise((resolve) => {
          loaded.addEventListener('load', resolve);
          link.replaceWith(loaded);
        });
      }),
    );
  }, css);
}

// What is painted on top at the left end of the header. A hit test skips what
// is inert, like the page under a popup.
const isHeaderOnTop = (page: Page) =>
  page.evaluate(() => {
    const inert = [...document.querySelectorAll<HTMLElement>('[inert]')];

    for (const element of inert) {
      element.inert = false;
    }

    const top = document.elementFromPoint(4, 30);

    for (const element of inert) {
      element.inert = true;
    }
    return document.querySelector('main > header')!.contains(top);
  });

for (const name of POPUPS) {
  test(`the backdrop of ${name} covers the header when the CSS loads late`, async ({
    page,
  }) => {
    await openWithoutStyles(page);
    await loadStyles(page);

    await expect.poll(() => isHeaderOnTop(page)).toBe(true);

    await page.getByRole('button', { name, exact: true }).click();

    await expect(
      page.locator('[data-backdrop][data-enter]:visible'),
    ).toBeVisible();
    await expect.poll(() => isHeaderOnTop(page)).toBe(false);
  });
}

test('a modal that is open before its CSS loads can be used, on a layer of its own', async ({
  page,
}) => {
  await openWithoutStyles(page);
  await page.getByRole('button', { name: 'Center', exact: true }).click();
  const modal = page.getByRole('dialog', { name: 'Center' });

  await expect(modal).toBeVisible();

  // Between the header and the default layer of a backdrop.
  await loadStyles(
    page,
    'main > header { z-index: 600 !important } .app-modal.app-modal { z-index: 750 }',
  );

  await expect(modal).toHaveCSS('z-index', '750');
  await expect.poll(() => isHeaderOnTop(page)).toBe(false);

  // A click checks that nothing covers the button.
  await modal.getByRole('button', { name: 'Save' }).click();

  await expect(modal).toBeHidden();
});

test('a modal with `z-index: auto` is not under its own backdrop', async ({
  page,
}) => {
  await page.goto('/popup-bars');
  await waitForHydration(page);
  await page.getByRole('button', { name: 'Auto', exact: true }).click();
  const modal = page.getByRole('dialog', { name: 'Auto' });

  await modal.getByRole('button', { name: 'Save' }).click();

  await expect(modal).toBeHidden();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  // An app can have a layer of its own for every dialog, and the sheet is one.
  const APP_LAYER = 'body [role="dialog"] { z-index: 1200 }';

  const getField = (page: Page) =>
    page.getByRole('combobox', { name: 'City', exact: true });

  async function expectBergenCanBeTapped(page: Page) {
    await expect.poll(() => isHeaderOnTop(page)).toBe(false);

    await page.getByRole('option', { name: 'Bergen' }).tap();

    await expect(getField(page)).toContainText('Bergen');
  }

  for (const [layer, css] of [
    ['its own layer', ''],
    ['the layer of the app', APP_LAYER],
  ]) {
    test(`an option in a Picker that is open before its CSS loads can be tapped, on ${layer}`, async ({
      page,
    }) => {
      await openWithoutStyles(page);
      await getField(page).tap();

      await expect(page.getByRole('option', { name: 'Bergen' })).toBeVisible();

      // Ariakit copies the z-index again two frames after it opens.
      await page.waitForTimeout(500);

      await loadStyles(page, css);

      await expectBergenCanBeTapped(page);
    });
  }

  test('an option in a Picker can be tapped when the app sets the layer of dialogs', async ({
    page,
  }) => {
    await page.goto('/popup-bars');
    await waitForHydration(page);
    await page.addStyleTag({ content: APP_LAYER });

    await getField(page).tap();

    await expectBergenCanBeTapped(page);
  });
});
