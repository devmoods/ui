import { oxlintConfig } from '@devmoods/oxc';
import { defineConfig } from 'oxlint';

export default defineConfig({
  ...oxlintConfig,
  overrides: [
    ...(oxlintConfig.overrides ?? []),
    {
      // Next.js needs default exports for pages and layouts.
      files: ['ssr/app/**/*.tsx', 'ssr/pages/**/*.tsx'],
      rules: { 'import/no-default-export': 'off' },
      plugins: ['import'],
    },
  ],
});
