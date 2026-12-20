import { expect, type Locator, type Page, test } from '@playwright/test';

import { storybookTheme } from './helpers';

// The rendered look of a SegmentedControl: the track (its ::before), and
// each segment with its count, after its transitions have ended.
function look(group: Locator) {
  return group.evaluate(async (node) => {
    await Promise.allSettled(
      node
        .getAnimations({ subtree: true })
        .map((animation) => animation.finished),
    );
    const track = getComputedStyle(node, '::before');
    return {
      track: {
        background: track.backgroundColor,
        radius: track.borderTopLeftRadius,
        shadow: track.boxShadow,
      },
      segments: Object.fromEntries(
        [...node.querySelectorAll('label')].map((label) => {
          const style = getComputedStyle(label);
          const count = label.querySelector('span + span');
          const countStyle = count && getComputedStyle(count);
          return [
            label.querySelector('input')!.value,
            {
              background: style.backgroundColor,
              color: style.color,
              fontWeight: style.fontWeight,
              radius: style.borderTopLeftRadius,
              height: label.getBoundingClientRect().height,
              count: countStyle && {
                background: countStyle.backgroundColor,
                color: countStyle.color,
                fontSize: countStyle.fontSize,
              },
            },
          ];
        }),
      ),
    };
  });
}

async function open(page: Page) {
  await storybookTheme('default', 'light')(page);
  await page.goto('/components/SegmentedControl');
}

test('a theme sets the look of SegmentedControl, and intent fills the chosen segment', async ({
  page,
  isMobile,
}) => {
  await open(page);
  const group = page.getByRole('radiogroup', { name: 'Show work, light' });
  await group.scrollIntoViewIfNeeded();

  // "Needs you" is chosen and has `intent="warning"`.
  const first = await look(group);
  const { track } = first;
  let { segments } = first;
  expect(track).toEqual({
    background: 'rgb(231, 234, 239)',
    radius: '15px',
    shadow: 'none',
  });
  expect(segments.blocked.background).toBe('rgb(255, 182, 30)');
  // The corners of the track, less the 3px inset.
  expect(segments.all.radius).toBe('12px');
  // The control is 44px: the segment and 3px above and below. On a phone
  // the story is too narrow, and counts go under the labels.
  if (!isMobile) {
    expect(segments.all.height).toBe(38);
  }
  expect(segments.working).toMatchObject({
    background: 'rgba(0, 0, 0, 0)',
    color: 'rgb(85, 94, 112)',
    fontWeight: '500',
    count: { background: 'rgba(0, 0, 0, 0)', fontSize: '12px' },
  });

  await group.getByText('Working').click();
  await expect(group.getByRole('radio', { name: 'Working 5' })).toBeChecked();
  ({ segments } = await look(group));
  expect(segments.working).toMatchObject({
    background: 'rgb(255, 255, 255)',
    fontWeight: '600',
  });
  // Not chosen, the warning segment keeps its color in the count only.
  expect(segments.blocked.background).toBe('rgba(0, 0, 0, 0)');
  expect(segments.blocked.count!.color).not.toBe(segments.blocked.color);
});

test('a SegmentedControl outside the themed scopes keeps the default look', async ({
  page,
}) => {
  await open(page);
  const group = page.getByRole('radiogroup', {
    name: 'Show work',
    exact: true,
  });
  await group.scrollIntoViewIfNeeded();
  await group.getByText('Working').click();
  await expect(group.getByRole('radio', { name: 'Working 5' })).toBeChecked();

  const { track, segments } = await look(group);
  // A pill: ten times the 10px field radius of the default theme.
  expect(track.radius).toBe('1000px');
  expect(track.background).not.toBe('rgb(231, 234, 239)');
  expect(segments.working).toMatchObject({
    background: 'rgb(255, 255, 255)',
    fontWeight: '500',
  });
  expect(segments.working.count!.background).not.toBe('rgba(0, 0, 0, 0)');
});
