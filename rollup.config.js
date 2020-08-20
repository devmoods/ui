import commonjs from 'rollup-plugin-commonjs';
import resolve from 'rollup-plugin-node-resolve';
import babel from 'rollup-plugin-babel';
import postcss from 'rollup-plugin-postcss';
import replace from 'rollup-plugin-replace';
import { terser } from 'rollup-plugin-terser';
import size from 'rollup-plugin-size';
import postcssPresetEnv from 'postcss-preset-env';
import pkg from './package.json';

const extensions = ['.js', '.jsx', '.ts', '.tsx'];

const isProduction = process.env.NODE_ENV === 'production';

export default [
  {
    input: './src/index.ts',
    external: Object.keys(pkg.peerDependencies || {}).concat(['prop-types']),
    plugins: [
      resolve({ extensions }),
      postcss({
        extract: 'styles.css',
        modules: {
          generateScopedName: '[hash:base64:5]',
          hashPrefix: 'prefix'
        },
        config: true,
        minimize: true,
        use: ['sass']
      }),
      commonjs(),
      babel({
        extensions,
        include: ['src/**/*']
      }),
      replace({
        'process.env.NODE_ENV': isProduction ? "'production'" : "'development'"
      }),
      isProduction && terser(),
      size()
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
  },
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
