import dts from 'rollup-plugin-dts';
import esbuild from 'rollup-plugin-esbuild';
import fs from 'node:fs';
import postcss from 'rollup-plugin-postcss';
import postcssPresetEnv from 'postcss-preset-env';

const pkg = JSON.parse(fs.readFileSync('./package.json', 'utf-8'));

const external = [
  ...Object.keys(pkg.dependencies),
  ...Object.keys(pkg.peerDependencies || {}),
  'react-icons/io/index.js'
];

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
        entryFileNames: '[name].js',
        format: 'cjs',
        exports: 'named',
        dir: 'dist/cjs'
      },
      {
        entryFileNames: '[name].mjs',
        format: 'es',
        exports: 'named',
        preserveModules: true,
        dir: 'dist/es'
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
