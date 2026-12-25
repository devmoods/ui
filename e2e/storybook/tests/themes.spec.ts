// Opens Home, every guide and every story page in the canary themes from
// AGENTS.md, on a desktop and on a phone, and checks:
// - accessibility and color contrast with axe-core
// - that the page does not scroll sideways on a phone
// - that fields next to each other have the same height
//
// Problems that are already known are in known-problems.json, so the test
// fails only on new ones. Fix them and run with UPDATE_KNOWN_PROBLEMS=1 to
// make the list shorter (see README.md).
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

import {
  canaryThemes,
  guidePages,
  knownProblems,
  type Problems,
  saveProblems,
  storyPages,
} from './helpers';

/**
 * Waits until the story has not changed for half a second, at most 5
 * seconds. Some stories load their content after a timer, and the problems
 * in it count too. Animations in CSS do not count as changes.
 */
async function waitUntilStill(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const main = document.querySelector('main')!;
        let quiet = setTimeout(done, 500);
        const giveUp = setTimeout(done, 5000);
        const observer = new MutationObserver(() => {
          clearTimeout(quiet);
          quiet = setTimeout(done, 500);
        });
        observer.observe(main, {
          subtree: true,
          childList: true,
          attributes: true,
          characterData: true,
        });
        function done() {
          observer.disconnect();
          clearTimeout(quiet);
          clearTimeout(giveUp);
          resolve();
        }
      }),
  );
}

// What a page can have, by WCAG 2.1 A and AA.
const axeTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function findProblems(page: Page, phone: boolean) {
  // Only the stories, not the menu of the Storybook around them.
  const { violations } = await new AxeBuilder({ page })
    .include('main')
    .withTags(axeTags)
    .analyze();

  const problems: Problems = {};
  const details: string[] = [];

  for (const violation of violations) {
    problems[violation.id] = violation.nodes.length;
    for (const node of violation.nodes.slice(0, 5)) {
      details.push(
        `${violation.id}: ${node.target.join(' ')}\n  ${node.failureSummary?.split('\n').slice(1).join(' ').trim()}`,
      );
    }
  }

  if (phone) {
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    if (overflow > 0) {
      problems['horizontal-overflow'] = 1;
      details.push(`horizontal-overflow: the page is ${overflow}px too wide`);
    }
  }
  return { problems, details };
}

const pages = [
  { story: 'Home', path: '/', heading: 'A UI kit for React' },
  ...guidePages.map(({ title, path }) => ({
    story: title,
    path,
    heading: title,
  })),
  ...storyPages.map((story) => ({
    story,
    path: `/components/${story}`,
    heading: story,
  })),
];

for (const theme of canaryThemes) {
  for (const { story, path, heading } of pages) {
    test(`${story} in ${theme.name}`, async ({ page }, testInfo) => {
      const phone = testInfo.project.name === 'phone';
      const mode = await theme.use(page);
      await page.goto(path);

      await expect(page.locator('main h1').first()).toHaveText(heading);
      // A fresh visit should follow the system without touching the switch.
      await expect(page.locator('body')).toHaveAttribute('data-mode', mode);

      await page.waitForLoadState('networkidle');

      const key = `${testInfo.project.name} ${theme.name} ${story}`;
      const known = knownProblems[key] ?? {};
      const newProblems = (problems: Problems) =>
        Object.entries(problems)
          .filter(([rule, count]) => count > (known[rule] ?? 0))
          .map(
            ([rule, count]) => `${rule}: ${count} (known: ${known[rule] ?? 0})`,
          );

      await waitUntilStill(page);
      let { problems, details } = await findProblems(page, phone);
      if (process.env.UPDATE_KNOWN_PROBLEMS) {
        // Look twice, and keep the most of each, so a normal run that sees
        // the page a little earlier or later does not fail.
        await page.waitForTimeout(1000);
        const again = (await findProblems(page, phone)).problems;

        for (const [rule, count] of Object.entries(again)) {
          problems[rule] = Math.max(problems[rule] ?? 0, count);
        }
        saveProblems(key, problems);
        return;
      }
      // A page can still change after it was still for a moment, like a
      // phone layout after hydration, or content that loads after a timer.
      // Look again when the counts are not the known ones, so a problem is
      // not called new too early, and new problems in content that loads
      // later are not missed.
      const rules = new Set([...Object.keys(problems), ...Object.keys(known)]);
      if ([...rules].some((rule) => problems[rule] !== known[rule])) {
        await page.waitForTimeout(1000);
        ({ problems, details } = await findProblems(page, phone));
      }

      const added = newProblems(problems);

      expect(added, `New problems:\n${details.join('\n')}`).toEqual([]);
    });
  }

  // Input, Select and the pickers have the same height, so they line up in
  // a row. The height comes from the forms tokens of the theme.
  test(`fields have the same height in ${theme.name}`, async ({ page }) => {
    await theme.use(page);
    await page.goto('/components/Forms');
    const row = page.getByTestId('field-row');

    await expect(row).toBeVisible();

    const heights = await row.evaluate((element) =>
      [...element.children].map((field) => {
        // The box with the border: around the input, or the select, or
        // the button of a Picker.
        const box =
          field.querySelector('[class*="_inputContainer_"]') ??
          field.querySelector('select:not([aria-hidden="true"])') ??
          field.querySelector('button[role="combobox"]');
        const label = field.querySelector('label')?.textContent;
        return `${label}: ${box ? Math.round(box.getBoundingClientRect().height) : 'no field'}`;
      }),
    );

    expect(heights).toHaveLength(8);

    const first = heights[0].split(': ')[1];

    expect(heights).toEqual(
      heights.map((height) => `${height.split(': ')[0]}: ${first}`),
    );
  });
}
