// Takes the images for posts in promo/ and the link preview in public/.
// Starts its own dev server. Needs Playwright from e2e/storybook, and
// the network for the fonts.
//
// `pnpm promo` takes all, `pnpm promo collage porcelain` only some.

/* eslint-disable no-console -- a command line script that prints results */

import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { createServer } from 'vite';

const root = new URL('../', import.meta.url);

// Posts are 16:9. The 1200 x 630 link preview has shorter rows so all
// three fit without cutting off the top and bottom of the collage.
const sceneSize = { width: 960, height: 540 };
const collageSize = { width: 1600, height: 900 };
const cardSize = { width: 1600, height: 840 };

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
  const card = name === 'card';
  const scene = !card && name !== 'collage';
  const viewport = scene ? sceneSize : card ? cardSize : collageSize;
  const imageWidth = card ? 1200 : 2400;
  const file = card ? 'public/social-card.png' : `promo/${name}.png`;

  const page = await browser.newPage({
    viewport,
    deviceScaleFactor: imageWidth / viewport.width,
    // No picture in the middle of an animation.
    reducedMotion: 'reduce',
  });

  // Else a scene that throws is only a timeout.
  page.on('pageerror', (error) => console.error(error));

  await page.goto(`${url}promo/?${scene ? `scene=${name}` : name}`);
  await page.waitForLoadState('networkidle');
  await Promise.all(page.frames().map(waitForScene));

  if (card) {
    await page.locator('h1 img').evaluate((logo) => logo.decode());
  }

  await page.screenshot({ path: fileURLToPath(new URL(file, root)) });
  await page.close();
  console.log(file);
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
  const all = ['collage', 'card', ...scenes.map((scene) => scene.theme)];
  const names = process.argv.length > 2 ? process.argv.slice(2) : all;
  const unknown = names.filter((name) => !all.includes(name));

  if (unknown.length > 0) {
    throw new Error(
      `No image called ${unknown.join(', ')}. Pick from: ${all.join(', ')}`,
    );
  }

  fs.mkdirSync(new URL('promo/', root), { recursive: true });
  browser = await chromium.launch();

  for (const name of names) {
    await takeImage(browser, url, name);
  }
} finally {
  await browser?.close();
  await server.close();
}
