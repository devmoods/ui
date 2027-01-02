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
  const [r, g, b, alpha = 1] = (color.match(/[\d.]+/g) ?? []).map(Number);
  // A transparent color has no luminance of its own. Reading it as black
  // would make every "dark" check pass.
  if ([r, g, b].some(Number.isNaN) || alpha === 0) {
    throw new Error(`Not a visible color: ${color}`);
  }
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/**
 * How light the page background is. global.css paints the surface color on
 * html, not on body, so body's own background is transparent.
 */
export async function pageLuminance(page: Page) {
  return luminance(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).backgroundColor,
    ),
  );
}

/**
 * The keyboard in iOS covers the window and does not make it smaller. Only
 * the visual viewport tells.
 */
export async function openKeyboard(
  page: Page,
  keyboard: number,
  scale = 1,
  offsetTop = 0,
) {
  await page.evaluate(
    (viewport) => {
      for (const [key, value] of Object.entries(viewport)) {
        Object.defineProperty(window.visualViewport!, key, {
          configurable: true,
          value,
        });
      }
      Object.defineProperty(window.visualViewport!, 'pageTop', {
        configurable: true,
        get: () => window.scrollY + window.visualViewport!.offsetTop,
      });
      window.visualViewport!.dispatchEvent(new Event('resize'));
    },
    { height: page.viewportSize()!.height - keyboard, offsetTop, scale },
  );
}
