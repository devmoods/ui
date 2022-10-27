import postcssPresetEnv from 'postcss-preset-env';
import dts from 'rollup-plugin-dts';
import esbuild from 'rollup-plugin-esbuild';
import postcss from 'rollup-plugin-postcss';

import pkg from './package.json';

const external = [...Object.keys(pkg.peerDependencies || {}), 'react-icons/io'];

const bundle = config => ({
  input: './src/index.ts',
  external,
  ...config
});

// eslint-disable-next-line no-restricted-syntax
export default [
  bundle({
    plugins: [
      esbuild({
        minify: true,
        target: 'es2015',
        define: {
          'process.env.NODE_ENV': JSON.stringify('production')
        }
      }),
      postcss({
        extract: 'styles.css',
        modules: {
          generateScopedName: '[hash:base64:5]',
          hashPrefix: 'prefix'
        },
        plugins: [
          postcssPresetEnv({
            stage: 2
          })
        ],
        minimize: true,
        config: true,
        use: ['sass']
      })
    ],
    output: [
      {
        file: pkg.main,
        format: 'cjs'
      },
      {
        file: pkg.module,
        format: 'es'
      }
    ]
  }),
  bundle({
    plugins: [dts()],
    output: {
      file: pkg.types,
      format: 'es'
    }
  }),
  {
    input: './src/global.scss',
    plugins: [
      postcss({
        extract: true,
        plugins: [
          postcssPresetEnv({
            stage: 2
          })
        ],
        minimize: true,
        use: ['sass']
      })
    ],
    output: [
      {
        file: 'dist/global.css',
        format: 'es'
      }
    ]
  }
];
