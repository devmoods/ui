import config from '@devmoods/eslint-config/react.js';

// eslint-disable-next-line import/no-default-export
export default [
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
