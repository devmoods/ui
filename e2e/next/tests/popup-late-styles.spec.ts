import { expect, type Page, test } from '@playwright/test';

import { waitForHydration } from './helpers';

// A page can render before its CSS is there: Safari uses no stylesheet before
// all of them have loaded, like one with fonts on a slow network. Ariakit
// copies the z-index of a popup to its backdrop when the popup mounts, and it
// is `auto` then. The backdrop must still cover the header of the page.
const POPUPS = ['Sheet', 'Center', 'Drawer', 'Palette'];

async function openWithLateStyles(page: Page) {
  // Next.js waits for its CSS before it hydrates, so a slow file does not do
  // it here. This keeps the stylesheets off until the popups have mounted.
  await page.addInitScript(() => {
    const setMedia = (media: string) => {
      for (const link of document.querySelectorAll<HTMLLinkElement>(
        'link[rel="stylesheet"]',
      )) {
        link.media = media;
      }
    };
    const observer = new MutationObserver(() => setMedia('not all'));

    observer.observe(document, { childList: true, subtree: true });
    window.addEventListener('late-styles', () => {
      observer.disconnect();
      setMedia('all');
    });
  });

  await page.goto('/popup-bars');
  await waitForHydration(page);
  await expect(page.locator('[data-backdrop][style*="auto"]')).not.toHaveCount(
    0,
  );

  await page.evaluate(() => window.dispatchEvent(new Event('late-styles')));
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
    await openWithLateStyles(page);
    await expect.poll(() => isHeaderOnTop(page)).toBe(true);

    await page.getByRole('button', { name, exact: true }).click();

    await expect(
      page.locator('[data-backdrop][data-enter]:visible'),
    ).toBeVisible();
    await expect.poll(() => isHeaderOnTop(page)).toBe(false);
  });
}
