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
              backgroundImage: style.backgroundImage,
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
  await settle(page);
}

// Opens the page and waits until nothing above the controls loads and
// moves them, so a click at a measured point lands there.
async function settle(page: Page) {
  await page.goto('/components/SegmentedControl', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
}

// Picks an option by a click on its segment, as a user does.
async function pick(group: Locator, name: string) {
  const radio = group.getByRole('radio', { name });
  await radio.locator('xpath=ancestor::label[1]').click();

  await expect(radio).toBeChecked();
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
  // The intent, over the surface.
  expect(segments.blocked.backgroundImage).toContain('rgb(255, 182, 30)');
  expect(segments.blocked.background).toBe('rgb(255, 255, 255)');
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
  expect(segments.blocked.backgroundImage).toBe('none');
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
    // The color and the one-color gradient over it, like the intent fill.
    const fill = (style: CSSStyleDeclaration) => [
      style.backgroundColor,
      ...(style.backgroundImage
        .match(/^linear-gradient\((rgba?\([^)]*\)|[^,()]+)/)
        ?.slice(1) ?? []),
    ];
    return Object.fromEntries(
      [...node.querySelectorAll('label[data-intent]')].map((label) => {
        const segment = getComputedStyle(label);
        const count = getComputedStyle(label.querySelector('span + span')!);
        const under = ['white', page, track, ...fill(segment)];
        const behind = [...under, count.backgroundColor];
        return [
          label.getAttribute('data-intent')!,
          {
            count: contrast(paint(...behind), paint(...behind, count.color)),
            label: contrast(paint(...under), paint(...under, segment.color)),
          },
        ] as const;
      }),
    );
  });
}

// In iOS the count sits directly on the track, without its own tint.
for (const theme of ['default', 'ios']) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`counts with an intent are readable, chosen or not, in ${theme} ${scheme}`, async ({
      page,
    }) => {
      await storybookTheme(theme, scheme)(page);
      await settle(page);
      const group = page.getByRole('radiogroup', { name: 'Builds' });
      await group.scrollIntoViewIfNeeded();

      for (const name of ['Failing 2', 'Warnings 5', 'Passing 12', 'All 19']) {
        await pick(group, name);
        const contrasts = await intentCountContrasts(group);

        expect(Object.keys(contrasts)).toHaveLength(3);

        for (const [intent, { count }] of Object.entries(contrasts)) {
          expect(count, `${intent} with ${name} chosen`).toBeGreaterThanOrEqual(
            4.5,
          );
        }
      }
    });
  }
}

// A theme that sets its own count background, like ThemedLook, keeps the
// intent's text color on it. These themes are checked to be readable.
test('counts with an intent are readable in the themed looks, chosen or not', async ({
  page,
}) => {
  await open(page);
  for (const name of ['Show work, light', 'Show work, dark']) {
    const group = page.getByRole('radiogroup', { name });
    await group.scrollIntoViewIfNeeded();
    for (const option of ['All', 'Needs you 2']) {
      await pick(group, option);
      const { warning } = await intentCountContrasts(group);

      expect(warning.count, `${name}, ${option} chosen`).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(warning.label, `${name}, ${option} chosen`).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  }
});

// createTheme picks `onDanger` for a see-through danger over the surface,
// so the fill must be seen over the surface too, not over the gray track.
test('a see-through intent fill keeps its text readable over the track', async ({
  page,
}) => {
  await open(page);
  const group = page.getByRole('radiogroup', { name: 'Builds' });
  await group.scrollIntoViewIfNeeded();
  // What createTheme({ colors: { danger: '#99000099' } }) gives.
  await group.evaluate((node) => {
    node.style.setProperty('--colors-danger', '#99000099');
    node.style.setProperty('--colors-on-danger', '#111827');
  });
  await pick(group, 'Failing 2');

  const { danger } = await intentCountContrasts(group);

  expect(danger.label).toBeGreaterThanOrEqual(4.5);
  expect(danger.count).toBeGreaterThanOrEqual(4.5);
});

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

test('large count digits are not cut', async ({ page, isMobile }) => {
  await open(page);
  const group = page.getByRole('radiogroup', { name: 'Builds' });
  await group.scrollIntoViewIfNeeded();

  const { box, ink, segment } = await group.evaluate(async (node) => {
    node.style.setProperty('--segmented-control-count-font-size', '32px');
    node.style.setProperty('--segmented-control-height-m', '56px');
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    const count = node.querySelector('label span + span')!;
    const context = document.createElement('canvas').getContext('2d')!;
    context.font = getComputedStyle(count).font;
    const metrics = context.measureText(count.textContent!);
    return {
      box: count.getBoundingClientRect().height,
      ink: metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent,
      segment: node.querySelector('label')!.getBoundingClientRect().height,
    };
  });

  expect(box).toBeGreaterThanOrEqual(ink);

  // The count's line (1.6 × 32px) is taller than 56px less the inset, so
  // the padding is 0 and the segment is just as tall as the count. On a
  // phone the count goes under the label.
  if (!isMobile) {
    expect(segment).toBeCloseTo(51.2, 1);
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

// A relative font size counts once, from the font size around the
// control, so it gives the same control as the same size in px. On touch
// screens each control keeps its own 44px tap area.
test('stacked controls with a relative font size keep their own taps', async ({
  page,
  isMobile,
}) => {
  await open(page);
  const layer = page.getByRole('radiogroup', { name: 'Layer' });
  const places = page.getByRole('radiogroup', { name: 'Places' });
  await layer.scrollIntoViewIfNeeded();

  const tap = async (x: number, y: number) => {
    if (isMobile) {
      // Separate taps, as a person makes them. Chrome takes two taps close
      // together within its double tap time as one gesture, and drops one.
      await page.waitForTimeout(500);
      await page.touchscreen.tap(x, y);
    } else {
      await page.mouse.click(x, y);
    }
  };

  const middle = async (group: typeof layer, label: string) => {
    const box = (await group
      .getByRole('radio', { name: label })
      .locator('xpath=ancestor::label[1]')
      .boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };

  const checked = (group: typeof layer, label: string) =>
    expect(group.getByRole('radio', { name: label })).toBeChecked();

  const heights: Record<string, number[]> = {};

  for (const fontSize of ['12px', '0.75em', '75%']) {
    await layer.evaluate(async (node, value) => {
      const wrapper = node.parentElement!;
      wrapper.style.fontSize = '16px';
      for (const size of ['s', 'm']) {
        wrapper.style.setProperty(
          `--segmented-control-font-size-${size}`,
          value,
        );
        wrapper.style.setProperty(`--segmented-control-height-${size}`, '32px');
      }
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
    }, fontSize);
    heights[fontSize] = [
      (await layer.boundingBox())!.height,
      (await places.boundingBox())!.height,
    ];

    // The middle of a segment picks it, and not in the other control.
    const satellite = await middle(layer, 'Satellite');
    await tap(satellite.x, satellite.y);
    await checked(layer, 'Satellite');
    await checked(places, 'Cafés');
    const parks = await middle(places, 'Parks');
    await tap(parks.x, parks.y);
    await checked(places, 'Parks');
    await checked(layer, 'Satellite');

    if (isMobile) {
      // 20px from the middle, toward the other control, is still inside
      // the 44px tap area of the segment.
      const map = await middle(layer, 'Map');
      await tap(map.x, map.y + 20);
      await checked(layer, 'Map');
      await checked(places, 'Parks');
      const shops = await middle(places, 'Shops');
      await tap(shops.x, shops.y - 20);
      await checked(places, 'Shops');
      await checked(layer, 'Map');
    }

    await pick(layer, 'Map');
    await pick(places, 'Cafés');
  }

  expect(heights['0.75em']).toEqual(heights['12px']);
  expect(heights['75%']).toEqual(heights['12px']);

  if (isMobile) {
    for (const height of heights['12px']) {
      expect(height).toBeGreaterThanOrEqual(44);
    }
  } else {
    expect(heights['12px'][0]).toBeCloseTo(32, 1);
  }
});
