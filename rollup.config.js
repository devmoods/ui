import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import postcssPresetEnv from 'postcss-preset-env';
import { dts } from 'rollup-plugin-dts';
import esbuild from 'rollup-plugin-esbuild';
import postcss from 'rollup-plugin-postcss';
import * as sass from 'sass';

const pkg = JSON.parse(fs.readFileSync('./package.json', 'utf-8'));

const modernSassLoader = {
  name: 'sass',
  test: /\.(sass|scss)$/,
  process({ code }) {
    const result = sass.compileString(code, {
      url: pathToFileURL(this.id),
      syntax: /\.sass$/.test(this.id) ? 'indented' : 'scss',
      loadPaths: [path.dirname(this.id)],
      sourceMap: Boolean(this.sourceMap),
      style: 'expanded',
    });

    for (const url of result.loadedUrls) {
      if (url.protocol === 'file:') {
        this.dependencies.add(url.pathname);
      }
    }

    return {
      code: result.css,
      map: result.sourceMap ? JSON.stringify(result.sourceMap) : undefined,
    };
  },
};

// Marks the built chunks as client code, so React Server Components can
// import the library. Only the helpers in src/format/ do not use React, and
// stay usable on the server. Runs after esbuild, so minify keeps it.
const useClient = {
  name: 'use-client',
  renderChunk(code, chunk) {
    const serverSafe = chunk.moduleIds.every((id) =>
      id.includes(`${path.sep}src${path.sep}format${path.sep}`),
    );
    return serverSafe ? null : { code: `'use client';\n${code}`, map: null };
  },
};

// Writes only the files of one type ('chunk' for JavaScript, 'asset' for
// CSS), for builds that make CSS and JavaScript from the same input but
// should only write one of them.
const emitOnly = (type) => ({
  name: 'emit-only',
  generateBundle(options, bundle) {
    for (const [fileName, file] of Object.entries(bundle)) {
      if (file.type !== type) {
        delete bundle[fileName];
      }
    }
  },
});

// PostCSS plugins for global.css. Exported for src/global.spec.mjs.
export const globalCssPlugins = () => [
  postcssPresetEnv({
    stage: 2,
    // Keep `@layer` as is. The polyfill turns layered rules into selectors
    // with `:not(#\#)`, which are stronger than app CSS.
    features: { 'cascade-layers': false },
  }),
];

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
    helmet: './src/helmet/index.ts',
  },
  external,
  ...config,
});

// CSS Modules. The JavaScript build and the styles.css build use the same
// settings, so the class names match.
const cssModules = () =>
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
    loaders: [modernSassLoader],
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
      cssModules(),
      // styles.css comes from the build below.
      emitOnly('chunk'),
      useClient,
    ],
    output: [
      {
        entryFileNames: '[name].js',
        format: 'es',
        exports: 'named',
        dir: 'dist',
      },
    ],
  }),
  // styles.css. rollup-plugin-postcss puts the CSS in the import order of
  // the first entry in the build. With index.ts as the only entry, the
  // order is the same in every build.
  {
    input: './src/index.ts',
    external,
    plugins: [esbuild({ target: 'es2020' }), cssModules(), emitOnly('asset')],
    output: [
      {
        dir: 'dist',
      },
    ],
  },
  bundle({
    plugins: [dts()],
    output: [
      {
        entryFileNames: '[name].d.ts',
        format: 'es',
        dir: 'dist',
      },
    ],
  }),
  {
    input: './src/global.scss',
    plugins: [
      postcss({
        extract: 'global.css',
        plugins: globalCssPlugins(),
        minimize: true,
        use: ['sass'],
        loaders: [modernSassLoader],
      }),
      emitOnly('asset'),
    ],
    output: [
      {
        dir: 'dist',
      },
    ],
  },
];
