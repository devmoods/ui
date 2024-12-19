import config from '@devmoods/eslint-config/react.js';

 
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
