import { expect, type Locator, type Page } from '@playwright/test';

// The contrast of each count with an intent, over what is seen behind it:
// the page, the track, the segment and the count's own background.
export function intentCountContrasts(group: Locator) {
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

/** Each segment with an intent that is not chosen, on hover and pressed. */
export async function expectReadableUnderMouse(
  page: Page,
  group: Locator,
  segments: number,
) {
  const labels = group.locator('label[data-intent]:not([data-checked="true"])');
  await expect(labels).toHaveCount(segments);

  for (const label of await labels.all()) {
    const intent = (await label.getAttribute('data-intent'))!;
    const read = async () => (await intentCountContrasts(group))[intent].count;
    const atRest = await label.evaluate(
      (el) => getComputedStyle(el).background,
    );

    await label.hover();
    await expect
      .poll(() => label.evaluate((el) => getComputedStyle(el).background))
      .not.toBe(atRest);
    expect(await read(), `${intent} on hover`).toBeGreaterThanOrEqual(4.5);

    await page.mouse.down();
    expect(await label.evaluate((el) => el.matches(':active'))).toBe(true);
    expect(await read(), `${intent} pressed`).toBeGreaterThanOrEqual(4.5);

    // Let go outside, so it is not chosen.
    await page.mouse.move(0, 0);
    await page.mouse.up();
  }
}
