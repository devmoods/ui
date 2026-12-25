// Takes the promo images in promo/: one for each scene in
// src/storybook/promo/scenes.tsx, and a collage of them all. Starts its own
// dev server. Needs Playwright from e2e/storybook, and the network for the
// fonts.
//
// `pnpm promo` takes all, `pnpm promo collage porcelain` only some.

/* eslint-disable no-console -- a command line script that prints results */

import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { createServer } from 'vite';

const outDir = new URL('../promo/', import.meta.url);

// 16:9, the shape X shows without cutting. Small pages in high resolution,
// so the components are big enough to read on a phone.
const sceneSize = { width: 960, height: 540 };
const collageSize = { width: 1600, height: 900 };
const imageWidth = 2400;

function loadChromium() {
  const require = createRequire(
    new URL('../e2e/storybook/package.json', import.meta.url),
  );
  try {
    return require('@playwright/test').chromium;
  } catch {
    throw new Error(
      'Playwright is missing. Run: cd e2e/storybook && pnpm install && pnpm exec playwright install chromium',
    );
  }
}

/** Waits for the scene in a page or a tile, with the fonts of its theme. */
async function waitForScene(frame) {
  await frame.waitForSelector('main');

  const missing = await frame.evaluate(async () => {
    const style = getComputedStyle(document.documentElement);
    const families = ['--fonts-base', '--fonts-heading']
      .map((name) => style.getPropertyValue(name).split(',')[0].trim())
      .filter(Boolean);
    // An unknown font gives an empty list, and a failed download throws.
    const loads = await Promise.all(
      families.map((family) =>
        document.fonts.load(`16px ${family}`).catch(() => []),
      ),
    );

    await document.fonts.ready;

    return families.filter((_, index) => loads[index].length === 0);
  });

  if (missing.length > 0) {
    throw new Error(
      `Fonts did not load: ${missing.join(', ')}. They come from fonts.googleapis.com, so check your network, and the links in promo/index.html.`,
    );
  }
}

async function takeImage(browser, url, name) {
  const isCollage = name === 'collage';
  const viewport = isCollage ? collageSize : sceneSize;
  const page = await browser.newPage({
    viewport,
    deviceScaleFactor: imageWidth / viewport.width,
    // No picture in the middle of an animation.
    reducedMotion: 'reduce',
  });

  // Else a scene that throws is only a timeout.
  page.on('pageerror', (error) => console.error(error));

  await page.goto(`${url}promo/?${isCollage ? 'collage' : `scene=${name}`}`);
  await page.waitForLoadState('networkidle');
  await Promise.all(page.frames().map(waitForScene));

  await page.screenshot({
    path: fileURLToPath(new URL(`${name}.png`, outDir)),
  });
  await page.close();
  console.log(`promo/${name}.png`);
}

const chromium = loadChromium();
const server = await createServer({
  // Not the cache of a dev server that may run at the same time.
  cacheDir: 'node_modules/.vite-promo',
  server: { port: 0, host: '127.0.0.1' },
});
let browser;

try {
  await server.listen();
  const url = `http://127.0.0.1:${server.httpServer.address().port}/`;
  const { scenes } = await server.ssrLoadModule(
    '/src/storybook/promo/scenes.tsx',
  );
  const all = ['collage', ...scenes.map((scene) => scene.theme)];
  const names = process.argv.length > 2 ? process.argv.slice(2) : all;
  const unknown = names.filter((name) => !all.includes(name));

  if (unknown.length > 0) {
    throw new Error(
      `No image called ${unknown.join(', ')}. Pick from: ${all.join(', ')}`,
    );
  }

  fs.mkdirSync(outDir, { recursive: true });
  browser = await chromium.launch();

  for (const name of names) {
    await takeImage(browser, url, name);
  }
} finally {
  await browser?.close();
  await server.close();
}
