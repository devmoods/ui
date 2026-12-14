import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { expect, type Page, test } from '@playwright/test';
import { createServer } from 'vite';

async function copyShop(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Get the code' }).click();
  const dialog = page.getByRole('dialog', { name: 'Build this shop' });
  // Capture the clipboard write without changing the developer's clipboard.
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: (value: string) => sessionStorage.setItem('copy', value),
      },
    });
  });
  await dialog.getByRole('button', { name: 'Copy code' }).click();
  const app = await page.evaluate(() => sessionStorage.getItem('copy'));
  expect(app).toContain("import '@devmoods/ui/styles.css'");
  return app!;
}

function typeCheck(dir: string) {
  fs.writeFileSync(
    path.join(dir, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        noEmit: true,
        noUncheckedSideEffectImports: true,
        module: 'esnext',
        moduleResolution: 'bundler',
        target: 'es2022',
        jsx: 'react-jsx',
        types: [],
        skipLibCheck: true,
      },
    }),
  );
  execFileSync('pnpm', ['exec', 'tsc', '-p', dir], { stdio: 'inherit' });
}

test('the copied shop type-checks against the packed library without framework types', async ({
  page,
}, testInfo) => {
  const app = await copyShop(page);
  // Use a clean project so neither Vite's CSS types nor src/global.d.ts
  // can make a missing stylesheet declaration pass. The package has the
  // types for its CSS (#309).
  const root = path.resolve(import.meta.dirname, '../../..');
  const dir = testInfo.outputPath('shop');
  const library = path.join(dir, 'node_modules/@devmoods/ui');
  fs.mkdirSync(library, { recursive: true });
  const archive = path.join(dir, 'ui.tgz');
  execFileSync('pnpm', ['pack', '--out', archive], { cwd: root });
  execFileSync('tar', ['-xzf', archive, '--strip-components=1', '-C', library]);
  fs.writeFileSync(path.join(dir, 'App.tsx'), app);
  typeCheck(dir);
});

test('the copied shop saves a grouped price with the published library', async ({
  page,
}, testInfo) => {
  const app = await copyShop(page);
  // Version 2.26.0 relies on the app's CSS declarations. Use the ones
  // shown in the dialog, without Vite's ambient types.
  await page.getByRole('button', { name: /TS2882/ }).click();
  const help = page.getByRole('region', { name: /TS2882/ });
  await expect(help.getByText('styles.d.ts')).toBeVisible();
  const dir = testInfo.outputPath('published');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'App.tsx'), app);
  fs.writeFileSync(
    path.join(dir, 'styles.d.ts'),
    await help.locator('pre').innerText(),
  );
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    '<div id="root"></div><script type="module" src="/main.tsx"></script>',
  );
  fs.writeFileSync(
    path.join(dir, 'main.tsx'),
    `
    import { createRoot } from 'react-dom/client';
    import App from './App';
    createRoot(document.getElementById('root')!).render(<App />);
  `,
  );
  typeCheck(dir);

  const server = await createServer({
    configFile: false,
    root: dir,
    resolve: { dedupe: ['react', 'react-dom'] },
    server: { host: '127.0.0.1', port: 0 },
  });
  try {
    await server.listen();
    await page.goto(server.resolvedUrls!.local[0]);
    await page.getByRole('button', { name: 'Edit Film camera' }).click();
    const price = page.getByLabel('Price (USD)');
    await expect(price).toBeFocused();
    await expect(page.getByText('USD', { exact: true })).toBeVisible();
    await price.fill('100000');
    await price.press('Enter');
    await expect(price).toBeVisible();
    await price.fill('99,999');
    await price.press('Enter');
    await expect(page.getByText('$99,999', { exact: true })).toBeVisible();
  } finally {
    await server.close();
  }
});
