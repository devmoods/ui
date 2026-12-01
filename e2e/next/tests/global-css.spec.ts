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
// on html and body, which are one window tall, so it started over down a
// long page, with a hard line once per window height.
test('the page background does not repeat on a long page', async ({ page }) => {
  await page.goto('/');
  await page.addStyleTag({
    content: `
      :root {
        --theme-body-background: linear-gradient(rgb(255, 0, 0), rgb(0, 0, 255));
      }
      html { scrollbar-width: none; }
      body > * { visibility: hidden; }
    `,
  });
  await page.evaluate(() => {
    const spacer = document.createElement('div');
    spacer.style.height = '5000px';
    document.body.append(spacer);
  });

  // The same window, scrolled to a point that is not a whole number of
  // window heights, shows the same background.
  const top = await page.screenshot();
  const height = page.viewportSize()!.height;
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(height * 1.4));
  expect(await page.screenshot()).toEqual(top);
});
