import fs from 'node:fs';

import postcssPresetEnv from 'postcss-preset-env';
import { dts } from 'rollup-plugin-dts';
import esbuild from 'rollup-plugin-esbuild';
import postcss from 'rollup-plugin-postcss';

const pkg = JSON.parse(fs.readFileSync('./package.json', 'utf-8'));

const external = [
  ...Object.keys(pkg.dependencies),
  ...Object.keys(pkg.peerDependencies || {}),
  'react-dom/client',
  'react-icons/io',
  'react-icons/hi2',
  'react/jsx-runtime',
];

const bundle = (config) => ({
  input: {
    index: './src/index.ts',
    format: './src/format/index.ts',
    forms: './src/forms/index.ts',
    'forms-widgets': './src/forms/widgets-ui/index.ts',
    helmet: './src/helmet/index.ts',
  },
  external,
  ...config,
});

export default [
  bundle({
    plugins: [
      esbuild({
        minify: true,
        target: 'es2020',
        define: {
          'process.env.NODE_ENV': JSON.stringify('production'),
        },
      }),
      postcss({
        extract: 'styles.css',
        modules: {
          generateScopedName: '[hash:base64:5]',
          hashPrefix: 'prefix',
        },
        plugins: [
          postcssPresetEnv({
            stage: 2,
          }),
        ],
        minimize: true,
        config: true,
        use: ['sass'],
      }),
    ],
    output: [
      {
        entryFileNames: '[name].js',
        format: 'cjs',
        exports: 'named',
        dir: 'dist/cjs',
      },
      {
        entryFileNames: '[name].mjs',
        format: 'es',
        exports: 'named',
        preserveModules: true,
        dir: 'dist/es',
      },
    ],
  }),
  bundle({
    plugins: [dts()],
    output: [
      {
        entryFileNames: '[name].d.ts',
        format: 'cjs',
        dir: 'dist/cjs',
      },
      {
        entryFileNames: '[name].d.mts',
        format: 'es',
        dir: 'dist/es',
      },
    ],
  }),
  {
    input: './src/global.scss',
    plugins: [
      postcss({
        extract: true,
        plugins: [
          postcssPresetEnv({
            stage: 2,
          }),
        ],
        minimize: true,
        use: ['sass'],
      }),
    ],
    output: [
      {
        file: 'dist/global.css',
      },
    ],
  },
];
