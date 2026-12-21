// global.css puts its reset and element defaults in the layer `dmk`, so app
// CSS without a layer wins over them. Checks that this holds after the
// Next.js build, which runs the CSS through its own tools.
import { expect, test } from '@playwright/test';

test('app CSS without a layer wins over the global defaults', async ({
  page,
}) => {
  await page.goto('/');
  // `:where` makes the app rules weaker than the ones in global.css. They
  // win only because they are not in a layer.
  await page.addStyleTag({
    content: `
      :where(a) { color: rgb(1, 2, 3); }
      :where(button) { background-color: rgb(4, 5, 6); }
      :where(td) { padding: 7px; }
      :where(pre) { overflow-x: hidden; }
      .app-margin { margin-top: 9px; }
    `,
  });

  const styles = await page.evaluate(() => {
    const host = document.createElement('div');
    host.innerHTML = `
      <a href="#x">Link</a>
      <button type="button">Button</button>
      <table><tbody><tr><td>Cell</td></tr></tbody></table>
      <pre>code</pre>
      <p class="app-margin dmk-margin-top-xl">Text</p>
      <ul class="dmk-padding-left-l"><li>Item</li></ul>
    `;
    document.body.append(host);
    const style = (selector: string) =>
      getComputedStyle(host.querySelector(selector)!);
    return {
      link: style('a').color,
      button: style('button').backgroundColor,
      cell: style('td').paddingTop,
      pre: style('pre').overflowX,
      utility: style('p').marginTop,
      list: style('ul').paddingLeft,
      listStyle: style('ul').listStyleType,
      // Next.js drops the `@layer dmk.reset, dmk.base;` line, but keeps the
      // blocks in that order.
      layers: [...document.styleSheets].flatMap((sheet) =>
        [...sheet.cssRules]
          .filter((rule) => rule instanceof CSSLayerBlockRule)
          .map((rule) => rule.name),
      ),
    };
  });

  expect(styles.layers).toEqual(
    expect.arrayContaining(['dmk.reset', 'dmk.base']),
  );
  expect(styles.layers.indexOf('dmk.reset')).toBeLessThan(
    styles.layers.indexOf('dmk.base'),
  );
  expect(styles.link).toBe('rgb(1, 2, 3)');
  expect(styles.button).toBe('rgb(4, 5, 6)');
  expect(styles.cell).toBe('7px');
  expect(styles.pre).toBe('hidden');
  // The `dmk-` classes are not in a layer, and still win over the reset
  // and over app classes (they use !important).
  expect(styles.utility).not.toBe('9px');
  expect(styles.utility).not.toBe('0px');
  expect(styles.list).not.toBe('0px');
  // The reset itself still works.
  expect(styles.listStyle).toBe('none');
});

// A theme can set a page background, like a gradient. It once was painted
// on html and body, and in the phone layout on its content box. All are one
// window tall, so the gradient started over or ended down a long page, with
// a hard line.
for (const { path, mobile } of [
  { path: '/', mobile: false },
  { path: '/mobile-layout', mobile: true },
]) {
  test.describe(path, () => {
    if (mobile) {
      test.use({ viewport: { width: 390, height: 844 }, isMobile: true });
    }

    test('the page background does not repeat on a long page', async ({
      page,
    }) => {
      await page.goto(path);
      // Only the backgrounds are shown, not the content. The phone layout's
      // content box keeps its own background, if it has one.
      await page.addStyleTag({
        content: `
          :root {
            --theme-body-background: linear-gradient(rgb(255, 0, 0), rgb(0, 0, 255));
          }
          html { scrollbar-width: none; }
          body * { visibility: hidden; }
          [data-content-container] { visibility: visible; }
          [data-content-container] * { visibility: hidden; }
        `,
      });
      await page.evaluate(() => {
        const spacer = document.createElement('div');
        spacer.style.height = '5000px';
        document.body.append(spacer);
      });

      // Half a window down, a line at one window height is on screen.
      const atTop = await page.screenshot();
      const y = Math.round(page.viewportSize()!.height / 2);
      await page.evaluate(
        (top) => window.scrollTo({ top, behavior: 'instant' }),
        y,
      );

      expect(await page.evaluate(() => window.scrollY)).toBe(y);
      expect(await page.screenshot()).toEqual(atTop);
    });
  });
}

// An app in an iframe can clear the page background to show the page around
// it. With a theme without its own page background, nothing else paints.
test('html and body can be made see-through', async ({ page }) => {
  await page.goto('/');
  await page.addStyleTag({
    content: 'html, body { background: transparent; }',
  });
  const styles = await page.evaluate(() => {
    const layer = getComputedStyle(document.documentElement, '::before');
    return {
      html: getComputedStyle(document.documentElement).backgroundColor,
      body: getComputedStyle(document.body).backgroundColor,
      layerColor: layer.backgroundColor,
      layerImage: layer.backgroundImage,
    };
  });

  expect(styles).toEqual({
    html: 'rgba(0, 0, 0, 0)',
    body: 'rgba(0, 0, 0, 0)',
    layerColor: 'rgba(0, 0, 0, 0)',
    layerImage: 'none',
  });
});

// The background layer is on html, so an app's own body::before is not
// changed by it.
test("an app's own body::before keeps its own layout", async ({ page }) => {
  await page.goto('/');
  await page.addStyleTag({ content: "body::before { content: 'x'; }" });
  const layer = await page.evaluate(() => {
    const style = getComputedStyle(document.body, '::before');
    return { position: style.position, zIndex: style.zIndex };
  });

  expect(layer).toEqual({ position: 'static', zIndex: 'auto' });
});
