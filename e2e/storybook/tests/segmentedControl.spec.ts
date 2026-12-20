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
    expect(segments.all.height).toBeCloseTo(38, 1);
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

// The contrast of each count with an intent, over what is seen behind it:
// the page, the track, the segment and the count's own background.
function intentCountContrasts(group: Locator) {
  return group.evaluate(async (node) => {
    await Promise.allSettled(
      node
        .getAnimations({ subtree: true })
        .map((animation) => animation.finished),
    );
    const context = document.createElement('canvas').getContext('2d', {
      willReadFrequently: true,
    })!;
    const paint = (...layers: string[]) => {
      context.clearRect(0, 0, 1, 1);
      for (const layer of layers) {
        context.fillStyle = layer;
        context.fillRect(0, 0, 1, 1);
      }
      return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    };
    const luminance = (rgb: number[]) => {
      const [r, g, b] = rgb.map((channel) => {
        const c = channel / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a: number[], b: number[]) => {
      const [x, y] = [luminance(a), luminance(b)];
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    };
    const alpha = (color: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return context.getImageData(0, 0, 1, 1).data[3];
    };
    // The first background around the control that can be seen.
    let page = 'white';
    for (
      let parent = node.parentElement;
      parent;
      parent = parent.parentElement
    ) {
      const color = getComputedStyle(parent).backgroundColor;
      if (alpha(color) > 0) {
        page = color;
        break;
      }
    }
    const track = getComputedStyle(node, '::before').backgroundColor;
    return Object.fromEntries(
      [...node.querySelectorAll('label[data-intent]')].map((label) => {
        const count = getComputedStyle(label.querySelector('span + span')!);
        const behind = [
          'white',
          page,
          track,
          getComputedStyle(label).backgroundColor,
          count.backgroundColor,
        ];
        return [
          label.getAttribute('data-intent'),
          contrast(paint(...behind), paint(...behind, count.color)),
        ];
      }),
    );
  });
}

for (const scheme of ['light', 'dark'] as const) {
  test(`counts with an intent are readable, chosen or not, in default ${scheme}`, async ({
    page,
  }) => {
    await storybookTheme('default', scheme)(page);
    await page.goto('/components/SegmentedControl');
    const group = page.getByRole('radiogroup', { name: 'Builds' });
    await group.scrollIntoViewIfNeeded();

    for (const name of ['Failing 2', 'Warnings 5', 'Passing 12', 'All 19']) {
      await group.getByRole('radio', { name }).check({ force: true });
      await expect(group.getByRole('radio', { name })).toBeChecked();
      const contrasts = await intentCountContrasts(group);
      expect(Object.keys(contrasts)).toHaveLength(3);
      for (const [intent, ratio] of Object.entries(contrasts)) {
        expect(ratio, `${intent} with ${name} chosen`).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    }
  });
}

test('the height token can make a control smaller, and keeps a 44px tap area on touch', async ({
  page,
  isMobile,
}) => {
  await open(page);
  // Icons only, so the segments are one line also on a phone.
  const group = page.getByRole('radiogroup', { name: 'View' });
  await group.scrollIntoViewIfNeeded();

  const size = await group.evaluate(async (node) => {
    // The theme token, on the control itself.
    node.style.setProperty('--segmented-control-height-m', '32px');
    // Two frames, so the new variables are applied before we measure.
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    const label = node.querySelector('label')!;
    const rect = label.getBoundingClientRect();
    const pill = getComputedStyle(node, '::before');
    // A point 21px above the middle of the first segment.
    const hit = document.elementFromPoint(
      rect.x + rect.width / 2,
      rect.y + rect.height / 2 - 21,
    );
    return {
      segment: rect.height,
      pill: parseFloat(pill.height),
      track: node.getBoundingClientRect().height,
      hitsSegment: hit?.closest('label') === label,
    };
  });
  // 32px with the 3px inset above and below.
  expect(size.segment).toBeCloseTo(26, 1);
  expect(size.pill).toBeCloseTo(32, 1);
  if (isMobile) {
    expect(size.hitsSegment).toBe(true);
    // The room for taps is inside the control, so a control above or below
    // does not get them.
    expect(size.track).toBeGreaterThanOrEqual(44);
  } else {
    expect(size.track).toBeCloseTo(32, 1);
  }
});

test('large text from the font size token is not cut', async ({ page }) => {
  await open(page);
  const group = page.getByRole('radiogroup', { name: 'Period' });
  await group.scrollIntoViewIfNeeded();

  const { box, ink } = await group.evaluate(async (node) => {
    node.style.setProperty('--segmented-control-font-size-m', '32px');
    node.style.setProperty('--segmented-control-height-m', '56px');
    // Two frames, so the new variables are applied before we measure.
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    const label = node.querySelector('label span')!;
    label.textContent = 'Åpne gy';
    const context = document.createElement('canvas').getContext('2d')!;
    context.font = getComputedStyle(label).font;
    const metrics = context.measureText(label.textContent);
    return {
      box: label.getBoundingClientRect().height,
      ink: metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent,
    };
  });
  expect(box).toBeGreaterThanOrEqual(ink);
});
