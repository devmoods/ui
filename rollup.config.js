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

// Files that stay plain modules, without 'use client', so Server
// Components can use them: the index.js barrel, the helpers in src/format/,
// the texts and the CSS class names. Paths are relative to src/.
const serverFiles = /^(index\.ts|texts\.ts|format\/.*|.*\.module\.scss)$/;

// Marks the built files as client code, so React Server Components can
// import the library. Each source file is its own output file
// (preserveModules), and all of them get 'use client' except serverFiles.
// The barrel does not, so a Server Component can import from it, and gets
// client references from the files it points to.
// Runs after esbuild, so minify keeps it. scripts/check-use-client.mjs
// checks the result.
const useClient = {
  name: 'use-client',
  renderChunk(code, chunk) {
    const file = path
      .relative(path.resolve('src'), chunk.facadeModuleId)
      .split(path.sep)
      .join('/');
    return serverFiles.test(file)
      ? null
      : { code: `'use client';\n${code}`, map: null };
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

// PostCSS plugins for global.css. Exported for src/global.spec.ts.
export const globalCssPlugins = () => [
  postcssPresetEnv({
    stage: 2,
    // Keep `@layer` as is. The polyfill turns layered rules into selectors
    // with `:not(#\#)`, which are stronger than app CSS.
    features: { 'cascade-layers': false },
  }),
];

// Types for a CSS entry point, like dist/styles.css.d.ts, so TypeScript
// finds `import '@devmoods/ui/styles.css'` in apps without CSS
// declarations of their own. The `types` in the exports of package.json
// point to it. scripts/check-package-types.mjs checks it.
const cssTypes = (cssFile) => ({
  name: 'css-types',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: `${cssFile}.d.ts`,
      source: `// \`import '@devmoods/ui/${cssFile}'\` adds the styles. It exports nothing.\nexport {};\n`,
    });
  },
});

const externalPackages = [
  ...Object.keys(pkg.dependencies),
  ...Object.keys(pkg.peerDependencies || {}),
];

const external = (id) =>
  externalPackages.some((dep) => id === dep || id.startsWith(`${dep}/`));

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
// imported. This also holds for the packages we use. Without it, rollup
// keeps imports with nothing used, like `import './theme.js'` or
// `import 'react-fast-compare'`, to keep the order, and bundlers warn about
// them or keep the package.
const treeshake = {
  moduleSideEffects: (id) => /\.s?css$/.test(id),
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
        // Keep `process.env.NODE_ENV` for the app's bundler to decide, so
        // dev warnings reach apps in development and are dropped in
        // production. With the browser platform, esbuild's minify would
        // set it to 'production' here.
        platform: 'neutral',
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
    plugins: [
      esbuild({ target: 'es2020' }),
      cssModules(),
      emitOnly('asset'),
      cssTypes('styles.css'),
    ],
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
      cssTypes('global.css'),
    ],
    output: [
      {
        dir: 'dist',
      },
    ],
  },
];
