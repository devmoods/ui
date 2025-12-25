import config from '@devmoods/eslint-config/react.js';

export default [
  {
    ignores: ['dist/**', 'dist-storybook/**', 'coverage/**', 'node_modules/**'],
  },
  ...config,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          varsIgnorePattern: 'Assertions',
        },
      ],
    },
  },
];
