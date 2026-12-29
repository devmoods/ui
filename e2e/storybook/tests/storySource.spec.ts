import { expect, test } from '@playwright/test';

// The "View source" blocks show plain text until the summary is clicked,
// so story pages stay small (StorySource in src/storybook/StorySource.tsx).
// A text fragment link opens the block without a click. The browser marks
// the text node it found, and highlighting would replace that node and
// lose the mark. The page records in `window.__replaced` when a text node
// in a source block, or the block's `<pre>`, is removed.
test('a text fragment link keeps its match marked in a source block', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __replaced: boolean };
    w.__replaced = false;
    new MutationObserver((records) => {
      for (const record of records) {
        // A removed node has no parent any more: check where it was.
        const target = record.target as Element;
        const inDetails = target.closest?.('details');
        const inPre = target.closest?.('details pre');

        for (const node of record.removedNodes) {
          const isPre = inDetails && node.nodeName === 'PRE';
          if (isPre || (inPre && node.nodeType === Node.TEXT_NODE)) {
            w.__replaced = true;
          }
        }
      }
    }).observe(document, { childList: true, subtree: true });
  });

  // Chromium looks for the text when the document has loaded, and not
  // again. The story comes in a chunk, which can come after the load. Then
  // no block opens: a known gap for real visitors, which this test does
  // not cover. So the deferred analytics script, which the load waits for,
  // is held until the source is on the page. The story chunk is slowed
  // down, so the test does not pass only on a fast run.
  await page.route('**/assets/Accordion.stories-*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.continue();
  });
  await page.route('**/analytics.js', async (route) => {
    await page.waitForFunction(() =>
      [...document.querySelectorAll('details pre')].some((pre) =>
        pre.textContent?.includes('HiOutlineTruck'),
      ),
    );
    await route.fulfill({ contentType: 'text/javascript', body: '' });
  });

  await page.goto('/components/Accordion#:~:text=HiOutlineTruck');

  await expect(page.locator('details[open]')).toHaveCount(1);

  // The block the browser opened, found again by its place on the page.
  const index = await page
    .locator('details')
    .evaluateAll((blocks) =>
      blocks.findIndex((block) => (block as HTMLDetailsElement).open),
    );
  const block = page.locator('details').nth(index);
  const pre = block.locator('pre');

  await expect(pre).toContainText('HiOutlineTruck');
  await expect(pre).toBeInViewport();

  // Give React time to replace the text, as it did before.
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => setTimeout(resolve, 200)),
      ),
  );

  expect(
    await page.evaluate(
      () => (window as unknown as { __replaced: boolean }).__replaced,
    ),
  ).toBe(false);
  await expect(pre.locator('.token')).toHaveCount(0);

  // Clicking the summary twice (close, open) gives the highlighted code.
  const summary = block.locator('summary');
  await summary.click();

  await expect(block).not.toHaveAttribute('open');

  await summary.click();

  await expect(pre.locator('.token').first()).toBeVisible();
});

// Enter on a summary clicks it in the browser, so the keyboard gets the
// highlighted code too. jsdom does not do that, so it is tested here.
test('a source block opened with the keyboard is highlighted', async ({
  page,
}) => {
  await page.goto('/components/Accordion');
  const block = page.locator('details').first();
  await block.locator('summary').focus();
  await page.keyboard.press('Enter');

  await expect(block).toHaveAttribute('open');
  await expect(block.locator('pre .token').first()).toBeVisible();
});
