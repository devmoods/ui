// @vitest-environment node
import { fileURLToPath } from 'node:url';

import postcss, {
  type AtRule,
  type ChildNode,
  type Node,
  type Root,
  type Rule,
} from 'postcss';
import * as sass from 'sass';

// @ts-expect-error rollup.config.js is untyped JS
import { globalCssPlugins } from '../rollup.config.js';

// Compiles global.scss like `pnpm build` does for dist/global.css.
async function buildGlobalCss(): Promise<Root> {
  const file = fileURLToPath(new URL('./global.scss', import.meta.url));
  const { css } = sass.compile(file, { style: 'expanded' });
  const result = await postcss(globalCssPlugins()).process(css, {
    from: file,
  });
  return result.root;
}

let root: Root;

// Sass and postcss-preset-env are slow, so build once.
beforeAll(async () => {
  root = await buildGlobalCss();
}, 30_000);

const layerOf = (node: ChildNode): string | null => {
  for (
    let parent: Node | undefined = node.parent;
    parent;
    parent = parent.parent
  ) {
    if (parent.type === 'atrule' && (parent as AtRule).name === 'layer') {
      return (parent as AtRule).params;
    }
  }
  return null;
};

const rules = (): Rule[] => {
  const list: Rule[] = [];
  root.walkRules((rule) => {
    // Steps in @keyframes are not selectors.
    if (
      rule.parent?.type !== 'atrule' ||
      !(rule.parent as AtRule).name.endsWith('keyframes')
    ) {
      list.push(rule);
    }
  });
  return list;
};

test('declares the layer order before any rule', () => {
  const first = root.nodes.find((node) => node.type !== 'comment') as AtRule;

  expect(first.type).toBe('atrule');
  expect(first.name).toBe('layer');
  expect(first.params).toBe('dmk.reset, dmk.base');
  expect(first.nodes).toBeUndefined();
});

test('puts the reset and element defaults in layers', () => {
  const layered = new Map<string, string>();

  for (const rule of rules()) {
    const layer = layerOf(rule);
    if (layer) {
      layered.set(rule.selector, layer);
    }
  }

  expect(layered.get('ul')).toBe('dmk.reset');
  expect(layered.get('iframe')).toBe('dmk.reset');
  expect(layered.get('html')).toBe('dmk.base');
  expect(layered.get('body')).toBe('dmk.base');
  expect(layered.get('a')).toBe('dmk.base');
  expect(layered.get('button')).toBe('dmk.base');
  expect(layered.get('#root')).toBe('dmk.base');
  expect(layered.get('article > p + p')).toBe('dmk.base');
  expect(layered.get('[data-table-container]')).toBe('dmk.base');
});

test('keeps utility classes and reduced motion out of layers', () => {
  const unlayered = rules().filter((rule) => !layerOf(rule));
  const selectors = unlayered.map((rule) => rule.selector);

  // Every rule outside a layer is a class, or the reduced motion override.
  for (const rule of unlayered) {
    const inReducedMotion =
      rule.parent?.type === 'atrule' &&
      (rule.parent as AtRule).params.includes('prefers-reduced-motion');
    if (!inReducedMotion) {
      expect(rule.selector).toMatch(/^\./);
    }
  }

  expect(selectors).toContain('.dmk-text-muted');
  expect(selectors).toContain('.dmk-mt-m,\n.dmk-margin-top-m');
  expect(selectors).toContain('.z-1');
  expect(selectors).toContain('.dmk-animate-spin');
  expect(selectors.join('\n')).toContain('.dmk-visually-hidden');

  // And no class rule ended up in a layer.
  for (const rule of rules().filter(layerOf)) {
    expect(rule.selector).not.toMatch(/\.(dmk|z|tx)-/);
  }
});

// In a layer, the override would lose to animations set by components.
test('turns off animations for reduced motion, outside any layer', () => {
  const media: AtRule[] = [];
  root.walkAtRules('media', (rule) => {
    if (rule.params.includes('prefers-reduced-motion: reduce')) {
      media.push(rule);
    }
  });

  expect(media).toHaveLength(1);
  expect(layerOf(media[0])).toBeNull();

  const overrides: Record<string, string> = {};
  media[0].walkDecls((decl) => {
    const selector = (decl.parent as Rule).selector.replace(/\s+/g, '');
    overrides[`${selector} ${decl.prop}`] =
      `${decl.value}${decl.important ? ' !important' : ''}`;
  });
  const all = '*,*::before,*::after';

  expect(overrides).toMatchObject({
    [`${all} animation-duration`]: '0.01ms !important',
    [`${all} animation-iteration-count`]: '1 !important',
    [`${all} transition-duration`]: '0.01ms !important',
    [`${all} scroll-behavior`]: 'auto !important',
    'html:focus-within scroll-behavior': 'auto',
  });
});

test('is not rewritten by the cascade layers polyfill', () => {
  expect(root.toString()).not.toContain(':not(#\\#)');
});

test('scrolls tables and code only when they overflow', () => {
  const overflow: Record<string, string> = {};
  root.walkDecls('overflow-x', (decl) => {
    overflow[(decl.parent as Rule).selector] = decl.value;
  });

  expect(overflow['[data-table-container]']).toBe('auto');
  expect(overflow.pre).toBe('auto');
});

// A long press on a phone, or a double click, must not select the label.
// iOS Safari only reads the -webkit- prefix.
test('stops text selection on buttons, weaker than any class', () => {
  const values: Record<string, Record<string, string>> = {};
  root.walkDecls(/user-select$/, (decl) => {
    const selector = (decl.parent as Rule).selector.replace(/\s+/g, '');
    (values[selector] ??= {})[decl.prop] = decl.value;
  });

  const selector =
    ':where(button,summary,[role=button],[role=tab],[role=menuitem],[role=menuitemcheckbox],[role=menuitemradio])';

  expect(values[selector]).toEqual({
    '-webkit-user-select': 'none',
    '-moz-user-select': 'none',
    'user-select': 'none',
  });
});
