import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { expect, test } from '@playwright/test';

test('the copied shop type-checks against the packed library without framework types', async ({
  page,
}, testInfo) => {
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
  await dialog.getByRole('button', { name: /TS2882/ }).click();
  const help = dialog.getByRole('region', { name: /TS2882/ });
  await expect(help.getByText('styles.d.ts')).toBeVisible();
  const declarations = await help.locator('pre').innerText();

  // Use a clean project so neither Vite's CSS types nor src/global.d.ts
  // can make a missing stylesheet declaration pass.
  const root = path.resolve(import.meta.dirname, '../../..');
  const dir = testInfo.outputPath('shop');
  const library = path.join(dir, 'node_modules/@devmoods/ui');
  fs.mkdirSync(library, { recursive: true });
  const archive = path.join(dir, 'ui.tgz');
  execFileSync('pnpm', ['pack', '--out', archive], { cwd: root });
  execFileSync('tar', ['-xzf', archive, '--strip-components=1', '-C', library]);
  fs.writeFileSync(path.join(dir, 'App.tsx'), app!);
  fs.writeFileSync(path.join(dir, 'styles.d.ts'), declarations);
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
});
