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

// Packages that only work in client code.
const clientPackages =
  /^(react|react-dom|@ariakit\/react|@dr\.pogodin\/react-helmet)(\/|$)/;

// Marks the built files that use React as client code, so React Server
// Components can import the library. Each source file is its own output
// file (preserveModules), and only the files that import React get
// 'use client'. So the index.js barrel, which only re-exports, does not,
// and a Server Component can import from it. The files it points to have
// the directive themselves. The helpers in src/format/ and plain data like
// texts.js stay usable on the server.
// Runs after esbuild, so minify keeps it. scripts/check-use-client.mjs
// checks the result.
const useClient = {
  name: 'use-client',
  renderChunk(code, chunk) {
    const usesReact = chunk.imports.some((id) => clientPackages.test(id));
    return usesReact ? { code: `'use client';\n${code}`, map: null } : null;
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

// Like "sideEffects" in package.json: only CSS changes anything when
// imported. Without it, rollup adds imports like `import './theme.js'` to
// keep the order, and bundlers warn about them.
const treeshake = {
  moduleSideEffects: (id, isExternal) => isExternal || /\.s?css$/.test(id),
};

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
    treeshake,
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
        // One file per source file, so bundlers can leave out the
        // components an app does not import. In one big file, they keep
        // every top-level call they can not prove is pure, like `memo()`
        // and `createContext()`, and what it uses.
        preserveModules: true,
        preserveModulesRoot: 'src',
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
