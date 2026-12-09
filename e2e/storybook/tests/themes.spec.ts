// Opens every story page in the canary themes from AGENTS.md, on a desktop
// and on a phone, and checks:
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
  knownProblems,
  type Problems,
  saveProblems,
  storyPages,
} from './helpers';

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

for (const theme of canaryThemes) {
  for (const story of storyPages) {
    test(`${story} in ${theme.name}`, async ({ page }, testInfo) => {
      const phone = testInfo.project.name === 'phone';
      await theme.use(page);
      await page.goto(`/components/${story}`);
      await expect(page.locator('main h1').first()).toHaveText(story);
      await page.waitForLoadState('networkidle');

      const key = `${testInfo.project.name} ${theme.name} ${story}`;
      const known = knownProblems[key] ?? {};
      const newProblems = (problems: Problems) =>
        Object.entries(problems)
          .filter(([rule, count]) => count > (known[rule] ?? 0))
          .map(
            ([rule, count]) => `${rule}: ${count} (known: ${known[rule] ?? 0})`,
          );

      let { problems, details } = await findProblems(page, phone);
      // On a phone, some stories change their layout after hydration. Look
      // again when they are done, before calling a problem new.
      if (
        process.env.UPDATE_KNOWN_PROBLEMS ||
        newProblems(problems).length > 0
      ) {
        await page.waitForTimeout(1000);
        ({ problems, details } = await findProblems(page, phone));
      }
      if (process.env.UPDATE_KNOWN_PROBLEMS) {
        saveProblems(key, problems);
        return;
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
    expect(heights).toHaveLength(7);
    const first = heights[0].split(': ')[1];
    expect(heights).toEqual(
      heights.map((height) => `${height.split(': ')[0]}: ${first}`),
    );
  });
}
