import { expect, test, type Page } from '@playwright/test';

/**
 * Marks a test for a bug that is still open as expected to fail, so CI stays
 * green. When the bug is fixed, the test passes and Playwright reports it as
 * an error. Then remove the call.
 *
 * Run with SHOW_KNOWN_BUGS=1 to see how the open bugs fail.
 */
export function knownBug(issue: number) {
  test.fail(!process.env.SHOW_KNOWN_BUGS, `#${issue} is not fixed yet`);
}

interface Options {
  // Console messages from these URLs are allowed, like a 404 on purpose.
  allowFailedRequests?: string[];
}

/** Collects console errors and warnings, and uncaught errors. */
export function watchErrors(page: Page, options: Options = {}) {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() !== 'error' && message.type() !== 'warning') {
      return;
    }
    const { url } = message.location();
    if (options.allowFailedRequests?.some((path) => url.endsWith(path))) {
      return;
    }
    errors.push(
      `${message.type()}: ${message.text()}${url ? ` (${url})` : ''}`,
    );
  });
  page.on('pageerror', (error) => {
    errors.push(`uncaught: ${error.message}`);
  });
  return errors;
}

/** Waits until the page has hydrated and the network is quiet. */
export async function waitForHydration(page: Page) {
  await page.waitForFunction(
    () => document.documentElement.dataset.hydrated === 'true',
  );
  await page.waitForLoadState('networkidle');
}

/**
 * Opens a page, waits for hydration, and checks that there were no errors
 * or warnings (like React error #418, "Hydration failed").
 */
export async function expectCleanHydration(
  page: Page,
  path: string,
  options?: Options,
) {
  const errors = watchErrors(page, options);
  await page.goto(path);
  await waitForHydration(page);
  expect(errors, `errors on ${path}`).toEqual([]);
}

/** The relative luminance (0 to 1) of a CSS rgb() color. */
export function luminance(color: string) {
  const [r, g, b] = (color.match(/[\d.]+/g) ?? []).map(Number);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/**
 * How light the page background is. global.css paints it on `body::before`,
 * not on body, so body's own background is transparent.
 */
export async function pageLuminance(page: Page) {
  return luminance(
    await page.evaluate(
      () => getComputedStyle(document.body, '::before').backgroundColor,
    ),
  );
}
