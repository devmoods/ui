// @vitest-environment node
//
// Rules for the published styles that are easy to break and hard to see
// in one theme. See "Styling and theming" in AGENTS.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import postcss, {
  type AtRule,
  type Container,
  type Declaration,
  type Node,
  type Root,
  type Rule,
} from 'postcss';
import * as sass from 'sass';

const src = fileURLToPath(new URL('.', import.meta.url));

// The published styles: not the storybook, and not the styles of stories.
const files = (fs.readdirSync(src, { recursive: true }) as string[]).filter(
  (file) =>
    file.endsWith('.scss') &&
    !file.startsWith('storybook') &&
    !file.endsWith('.stories.module.scss'),
);

let sheets: Array<{ file: string; root: Root }>;

// Sass is slow, so compile once.
beforeAll(() => {
  sheets = files.map((file) => {
    const { css } = sass.compile(path.join(src, file), { loadPaths: [src] });
    return { file, root: postcss.parse(css) };
  });
}, 30_000);

const getSheet = (file: string) => {
  const sheet = sheets.find((item) => item.file === file);
  if (!sheet) {
    throw new Error(`Missing stylesheet: ${file}`);
  }
  return sheet;
};

const selectorOf = (node: Container | undefined) =>
  node?.type === 'rule' ? (node as Rule).selector : '';

const where = (file: string, node: Container | undefined) =>
  `${file}: ${selectorOf(node).replace(/\s+/g, ' ')}`;

const inAtRule = (node: Node, name: string, query: RegExp) => {
  for (
    let parent: Node | undefined = node.parent;
    parent;
    parent = parent.parent
  ) {
    if (
      parent.type === 'atrule' &&
      (parent as AtRule).name === name &&
      query.test((parent as AtRule).params)
    ) {
      return true;
    }
  }
  return false;
};

const inMedia = (rule: Rule, query: RegExp) => inAtRule(rule, 'media', query);

const inForcedColors = (rule: Rule) =>
  inMedia(rule, /\(forced-colors:\s*active\)/);

const inHoverMedia = (rule: Rule) => inMedia(rule, /\(hover:\s*hover\)/);

test('finds the published styles', () => {
  expect(files.length).toBeGreaterThan(50);
  expect(files).toContain('Button.module.scss');
  expect(files).toContain('global.scss');
});

// A touch screen keeps :hover after a tap, so a hover style stays on until
// the user taps somewhere else.
test('hover styles are only for devices that can hover', () => {
  const outside: string[] = [];

  for (const { file, root } of sheets) {
    root.walkRules((rule) => {
      if (rule.selector.includes(':hover') && !inHoverMedia(rule)) {
        outside.push(where(file, rule));
      }
    });
  }

  expect(outside).toEqual([]);
});

// After :active in pressed styles (see _press.scss).
const notDragged = ':not(:where([data-dmk-dragged]))';

// Rules with :active that are the same while a finger scrolls or swipes.
const pressedWhileDragged = [
  // A drag moves the thumb.
  'Slider.module.scss: .root[type=range]:is(:active, [data-touching]):not(:disabled)::-webkit-slider-thumb',
  'Slider.module.scss: .root[type=range]:is(:active, [data-touching]):not(:disabled)::-moz-range-thumb',
  // Only a cursor.
  'ImageLightbox.module.scss: .container[data-zoomed] .stage > .image:active',
  // These take a pressed look away.
  'Avatar.module.scss: a.avatar:active',
  'Calendar.module.scss: .dayCellButton[data-disabled=true]:active',
];

// iOS Safari keeps :active on the element where a finger landed for the
// whole scroll. See _press.scss.
test('pressed styles go away while a finger scrolls or swipes', () => {
  const found: string[] = [];

  for (const { file, root } of sheets) {
    root.walkRules((rule) => {
      for (const selector of rule.selectors) {
        if (
          selector.includes(':active') &&
          !selector.includes(notDragged) &&
          // These take it away in a disabled <fieldset>.
          !/:has\([^)]*:disabled\):active/.test(selector)
        ) {
          found.push(`${file}: ${selector.replace(/\s+/g, ' ')}`);
        }
      }
    });
  }

  expect([...new Set(found)].sort()).toEqual([...pressedWhileDragged].sort());
});

// A fast tap ends before the pressed look comes, so only lists that show a
// choice in another way wait.
test('lists that scroll wait before an item looks pressed, only on touch', () => {
  const waiting: string[] = [];

  for (const { file, root } of sheets) {
    root.walkDecls('transition', (decl) => {
      if (decl.value === 'all 0s 150ms') {
        expect(inMedia(decl.parent as Rule, /\(hover:\s*none\)/)).toBe(true);

        waiting.push(`${file}: ${selectorOf(decl.parent).split(':')[0]}`);
      }
    });
  }

  expect(waiting.sort()).toEqual([
    'ActionSheet.module.scss: .action',
    'Combobox.module.scss: .item',
    'CommandPalette.module.scss: .item',
    'DropdownMenu.module.scss: .listItem',
    'Picker.module.scss: .item',
    'TimePicker.module.scss: .timeOption',
  ]);
});

// Icons, not text. They need less contrast than text, and the colors look
// like what they mean.
const statusColorIcons = [
  'Rating.module.scss: .rating label',
  'Rating.module.scss: .rating:not([data-disabled=true]):hover input ~ label',
];

// --colors-danger and the others are hard to read as text in some themes.
// Text uses --colors-danger-text and so on.
test('text uses the -text tokens for status colors', () => {
  const found: string[] = [];

  for (const { file, root } of sheets) {
    root.walkDecls('color', (decl) => {
      // The status color is fine as the fallback of its -text token, for
      // themes made before the -text tokens.
      // Only the same status: not --colors-success for danger text.
      const value = decl.value.replace(
        /^var\(--colors-(danger|warning|success|info)-text,(.*)\)$/s,
        (_, status: string, fallback: string) =>
          fallback.replace(new RegExp(`--colors-${status}\\b(?!-)`, 'g'), ''),
      );
      if (/--colors-(danger|warning|success|info)\b(?!-)/.test(value)) {
        found.push(where(file, decl.parent));
      }
    });
  }

  expect(found.filter((rule) => !statusColorIcons.includes(rule))).toEqual([]);
  // Remove a rule from the list when it is gone.
  expect(statusColorIcons.filter((rule) => !found.includes(rule))).toEqual([]);
});

// Some themes map --colors-white to a dark color, and in others it is not
// the surface color. Backgrounds use --colors-surface.
test('backgrounds do not use --colors-white', () => {
  const found: string[] = [];

  for (const { file, root } of sheets) {
    root.walkDecls(/^background(-color)?$/, (decl) => {
      if (/--colors-white\b(?!-)/.test(decl.value)) {
        found.push(`${where(file, decl.parent)} { ${decl} }`);
      }
    });
  }

  expect(found).toEqual([]);
});

// Text hidden in a 1px box wraps to one word per line, and some screen
// readers then read the words with pauses or run them together.
test('visually hidden text stays on one line', () => {
  const found: string[] = [];
  const missing: string[] = [];

  for (const { file, root } of sheets) {
    root.walkRules((rule) => {
      let hides = false;
      let nowrap = false;
      rule.walkDecls((decl) => {
        hides ||=
          (decl.prop === 'clip' && /rect\(0/.test(decl.value)) ||
          (decl.prop === 'clip-path' && decl.value === 'inset(50%)');
        nowrap ||= decl.prop === 'white-space' && decl.value === 'nowrap';
      });
      if (hides) {
        found.push(where(file, rule));
        if (!nowrap) {
          missing.push(where(file, rule));
        }
      }
    });
  }

  expect(found).toContain(
    'VisuallyHidden.module.scss: .visuallyHidden, .focusable:not(:focus):not(:focus-within)',
  );
  expect(found).toContain(
    'global.scss: .dmk-visually-hidden, .dmk-visually-hidden-focusable:not(:focus):not(:focus-within)',
  );
  // Not read (aria-hidden). It holds rows for Ctrl+C, and nowrap would
  // copy its line breaks as spaces.
  expect(missing).toEqual(['Spreadsheet/Spreadsheet.module.scss: .copyTarget']);
});

// {a && <p />}{b && <p />} gives Alert children that render nothing.
test('an empty Alert content box is hidden', () => {
  const display: string[] = [];
  getSheet('Alert.module.scss').root.walkRules('.content:empty', (rule) => {
    rule.walkDecls('display', (decl) => {
      display.push(decl.value);
    });
  });

  expect(display).toEqual(['none']);
});

// Without a title, the text sits next to the icon, with no margin above.
test('an Alert without a title puts the text next to the icon', () => {
  const decls: Record<string, string> = {};
  getSheet('Alert.module.scss').root.walkRules(/^\.noTitle/, (rule) => {
    rule.walkDecls((decl) => {
      decls[`${rule.selector} ${decl.prop}`] = decl.value;
    });
  });

  expect(decls).toMatchObject({
    '.noTitle display': 'flex',
    '.noTitle .content margin-top': '0',
  });
});

// In a flex box, each text run and inline element is its own item: it
// goes on its own line, or loses the spaces at its edges. Boxes that take
// free text, like `Posted <RelativeTime /> ago`, must not be flex.
test('ListGroupItem content is not a flex box, so text flows', () => {
  const display: string[] = [];
  getSheet('ListGroup.module.scss').root.walkRules('.content', (rule) => {
    rule.walkDecls('display', (decl) => {
      display.push(decl.value);
    });
  });

  expect(display).not.toContain('flex');
});

// Only the Alert's own icon. An svg in the title is part of the text.
test('Alert styles its own icon by class, not every svg in the title', () => {
  const selectors: string[] = [];
  getSheet('Alert.module.scss').root.walkRules((rule) => {
    selectors.push(rule.selector);
  });

  expect(selectors.filter((selector) => /\bsvg\b/.test(selector))).toEqual([]);
  expect(selectors).toContain('.icon');
});

// A URL, a token or an id in the text has no spaces. Without wrapping it
// sticks out of the component and the page scrolls sideways on a phone.
test.each([
  ['Alert.module.scss', '.content'],
  ['EmptyState.module.scss', '.title'],
  ['EmptyState.module.scss', '.description'],
  ['Stat.module.scss', '.label'],
  ['Stat.module.scss', '.description'],
  ['ListGroup.module.scss', '.description'],
  ['Card.module.scss', '.description'],
  ['DescriptionList.module.scss', '.label'],
  ['DropdownMenu.module.scss', '.listItem'],
])('%s: %s wraps long words', (file, selector) => {
  const values: string[] = [];
  getSheet(file).root.walkRules((rule) => {
    if (rule.selector === selector) {
      rule.walkDecls('overflow-wrap', (decl) => {
        values.push(decl.value);
      });
    }
  });

  expect(values).toContain('anywhere');
});

// Fields that sit next to each other must have the same height, so a
// Counter in a form lines up with an Input. Only `compact` is fixed.
test('Counter is as tall as Input, from the forms tokens', () => {
  const declarations: Record<string, string> = {};
  getSheet('Counter.module.scss').root.walkDecls((decl) => {
    declarations[`${selectorOf(decl.parent)} { ${decl.prop} }`] = decl.value;
  });
  const height = declarations['.root { --Counter-height }'].replace(
    /\s+/g,
    ' ',
  );

  expect(height).toContain('22px * var(--typography-scale, 1)');
  expect(height).toContain('var(--colors-forms-padding, 12px)');
  expect(height).toContain('var(--colors-forms-border-width)');
  expect(declarations['.value { height }']).toBe('var(--Counter-height)');
  expect(declarations['.button { height }']).toBe('var(--Counter-height)');
});

// A field with an error keeps its error look while it has focus, so the
// user still sees what to fix. The focus ring is added to it.
test('Input keeps the error border and background with focus', () => {
  const rules: Array<{ selectors: string[]; props: Record<string, string> }> =
    [];
  getSheet('Input.module.scss').root.walkRules((rule) => {
    const props: Record<string, string> = {};
    rule.each((decl) => {
      if (decl.type === 'decl') {
        props[decl.prop] = decl.value;
      }
    });
    // Sass leaves out the quotes.
    rules.push({
      selectors: rule.selectors.map((item) => item.replace(/\s+/g, ' ')),
      props,
    });
  });
  const error = rules.find(({ selectors }) =>
    selectors.includes('.root[data-error=true] .inputContainer'),
  );

  expect(error?.props).toMatchObject({
    'border-color': 'var(--colors-forms-border-error)',
    background: 'var(--colors-forms-background-error)',
  });

  const focus = rules.find(({ selectors }) =>
    selectors.includes('.inputContainer:focus-within'),
  );

  expect(focus?.props['box-shadow']).toContain('var(--focus-ring-color)');

  // No focus rule for an error field takes the error look away.
  for (const { selectors, props } of rules) {
    if (selectors.some((item) => /data-error.*:focus/.test(item))) {
      expect(props).not.toHaveProperty('background');
      expect(props).not.toHaveProperty('border-color');
    }
  }
});

// Input and FileInput must let disabled styles win over error styles, like
// Select, Picker, OtpInput, Checkbox, RadioGroup, Switch and Chip.
test('disabled styles win over error styles in Input and FileInput', () => {
  const indexOf = (file: string, selector: string) => {
    let found = -1;
    let index = 0;
    getSheet(file).root.walkRules((rule) => {
      if (
        !inForcedColors(rule) &&
        rule.selectors.some((s) => s.replace(/\s+/g, ' ') === selector)
      ) {
        found = index;
      }
      index += 1;
    });
    return found;
  };

  expect(
    indexOf('Input.module.scss', '.root[data-disabled=true] .inputContainer'),
  ).toBeGreaterThan(
    indexOf('Input.module.scss', '.root[data-error=true] .inputContainer'),
  );
  expect(
    indexOf('Input.module.scss', '.inputContainer:has(.input:disabled)'),
  ).toBeGreaterThan(
    indexOf('Input.module.scss', '.root[data-error=true] .inputContainer'),
  );
  expect(
    indexOf('Input.module.scss', '.root[data-disabled=true] .input'),
  ).toBeGreaterThan(
    indexOf('Input.module.scss', '.root[data-error=true] .input'),
  );
  expect(
    indexOf('FileInput.module.scss', '.root .dropArea[data-disabled=true]'),
  ).toBeGreaterThan(
    indexOf('FileInput.module.scss', '.root .dropArea[data-error=true]'),
  );
});

// A toggle group sits next to fields in a form, so it is as tall as Input:
// the same line height, padding and borders. On touch screens each option
// is still a 44px tap target, from the min-height of every option there.
// The group border takes 2px, so the group can be 2px taller than Input.
test('RadioGroup toggleGroup is as tall as Input', () => {
  const declarations: Record<string, string> = {};

  for (const file of ['RadioGroup.module.scss', 'Input.module.scss']) {
    getSheet(file).root.walkDecls((decl) => {
      if (decl.parent?.parent?.type !== 'root') {
        return;
      }
      // Sass leaves out the quotes.
      const selector = selectorOf(decl.parent).replace(/\s+/g, ' ');
      declarations[`${file} ${selector} { ${decl.prop} }`] = decl.value;
    });
  }

  expect(
    declarations[
      'RadioGroup.module.scss .radioGroup[data-variant=toggleGroup] .root { line-height }'
    ],
  ).toBe(declarations['Input.module.scss .input { line-height }']);

  expect(
    declarations[
      'RadioGroup.module.scss .radioGroup[data-variant=toggleGroup] .root { min-height }'
    ],
  ).toBeUndefined();

  const touch: string[] = [];
  getSheet('RadioGroup.module.scss').root.walkAtRules('media', (media) => {
    if (media.params.includes('pointer: coarse')) {
      media.walkDecls('min-height', (decl) => {
        touch.push(`${selectorOf(decl.parent)} { ${decl.value} }`);
      });
    }
  });

  expect(touch).toEqual(['.root { 44px }']);
});

// A disabled option of a toggle group looks disabled, also when checked,
// like a disabled Chip. An option in a disabled <fieldset> looks disabled
// too, in browsers with :has().
test('RadioGroup toggleGroup has a disabled style, also when checked', () => {
  const { root } = getSheet('RadioGroup.module.scss');
  const declarations: Record<string, string> = {};
  root.walkDecls((decl) => {
    if (decl.parent?.parent?.type !== 'root') {
      return;
    }
    // Sass leaves out the quotes.
    const selector = selectorOf(decl.parent).replace(/\s+/g, ' ');
    declarations[`${selector} { ${decl.prop} }`] = decl.value.replace(
      /\s+/g,
      ' ',
    );
  });
  const option = '.radioGroup[data-variant=toggleGroup] .root';

  for (const disabled of [
    `${option}[data-disabled=true]`,
    `${option}:has(.input:disabled)`,
  ]) {
    expect(declarations[`${disabled} { color }`]).toBe(
      'var(--colors-forms-text-disabled)',
    );
    expect(
      declarations[`${disabled}:not([data-checked=true]) { background }`],
    ).toBe('var(--colors-forms-background-disabled)');

    const checked =
      declarations[`${disabled}[data-checked=true] { background }`];

    expect(checked).toContain('color-mix(');
    expect(checked).not.toContain('linear-gradient');
    expect(checked).toContain('var(--colors-forms-text-disabled)');
    expect(checked).toContain('var(--colors-forms-background-disabled)');
    expect(declarations[`${disabled}[data-checked=true] { box-shadow }`]).toBe(
      'inset 0 0 0 2px var(--colors-forms-text-disabled)',
    );
  }

  expect(declarations['.root[data-disabled=true] { cursor }']).toBe(
    'not-allowed',
  );
  expect(declarations['.root:has(.input:disabled) { cursor }']).toBe(
    'not-allowed',
  );
});

// A checked toggle group option uses a tinted fill plus a 2px inset stroke
// instead of a bottom line, keeps the stroke alongside error styles, and
// uses system highlight colors in Windows forced colors mode.
test('RadioGroup toggleGroup shows the checked option with a tinted fill and inset stroke, also in forced colors', () => {
  const { root } = getSheet('RadioGroup.module.scss');
  const declarations: Record<string, string> = {};
  const forced: Record<string, string> = {};
  root.walkDecls((decl) => {
    const selector = selectorOf(decl.parent).replace(/\s+/g, ' ');
    const value = decl.value.replace(/\s+/g, ' ');
    if (decl.parent?.parent?.type === 'root') {
      declarations[`${selector} { ${decl.prop} }`] = value;
    } else if (
      decl.parent?.parent?.type === 'atrule' &&
      decl.parent.parent.params.includes('forced-colors')
    ) {
      forced[`${selector} { ${decl.prop} }`] = value;
    }
  });
  const option = '.radioGroup[data-variant=toggleGroup] .root';
  const checkedBg = declarations[`${option}[data-checked=true] { background }`];

  expect(checkedBg).toContain('color-mix(');
  expect(checkedBg).toContain('var(--colors-primary)');
  expect(checkedBg).toContain('var(--colors-surface)');
  expect(checkedBg).not.toContain('linear-gradient');
  expect(declarations[`${option}[data-checked=true] { box-shadow }`]).toContain(
    'inset 0 0 0 2px',
  );
  expect(
    declarations[
      `${option}[data-error=true]:not([data-disabled=true])[data-checked=true] { box-shadow }`
    ],
  ).toContain('var(--colors-forms-error)');
  expect(
    declarations[
      `${option}[data-error=true]:not([data-disabled=true])[data-checked=true] { box-shadow }`
    ],
  ).toContain('var(--colors-primary)');
  expect(declarations[`${option} { color }`]).toBe(
    'var(--colors-primary-text)',
  );

  expect(forced[`${option}[data-checked=true] { forced-color-adjust }`]).toBe(
    'none',
  );
  expect(forced[`${option}[data-checked=true] { background }`]).toBe(
    'Highlight',
  );
  expect(forced[`${option}[data-checked=true] { color }`]).toBe(
    'HighlightText',
  );
  expect(forced[`${option}[data-checked=true] { box-shadow }`]).toBe('none');
  expect(
    forced[
      `${option}[data-checked=true]:has(.input:focus-visible) { outline-color }`
    ],
  ).toBe('CanvasText');
  expect(
    forced[
      `${option}[data-checked=true]:not([data-disabled=true]):active${notDragged} { background }`
    ],
  ).toBe('Highlight');

  for (const disabled of [
    `${option}[data-disabled=true]`,
    `${option}:has(.input:disabled)`,
  ]) {
    expect(forced[`${disabled} { color }`]).toBe('GrayText');
    expect(forced[`${disabled}[data-checked=true] { background }`]).toBe(
      'GrayText',
    );
    expect(forced[`${disabled}[data-checked=true] { color }`]).toBe('Canvas');
  }
});

// Browsers before Firefox 121 drop a whole rule with :has() in it. So the
// error and pressed styles of a radio must not need it, or an invalid
// option shows no error there.
test('RadioGroup error and pressed styles work without :has()', () => {
  const { root } = getSheet('RadioGroup.module.scss');
  const selectors: string[] = [];
  root.walkRules((rule) => {
    selectors.push(...rule.selectors.map((s) => s.replace(/\s+/g, ' ')));
    // Sass leaves out the quotes.
    if (rule.selectors.length > 1) {
      expect(rule.selector).not.toContain(':has(');
    }
  });

  expect(selectors.filter((s) => s.includes(':not(:has('))).toEqual([]);

  const option = '.radioGroup[data-variant=toggleGroup] .root';

  expect(selectors).toEqual(
    expect.arrayContaining([
      `${option}[data-error=true]:not([data-disabled=true])`,
      `${option}:not([data-disabled=true]):active${notDragged}`,
      `.root:not([data-disabled=true]):active${notDragged} > .radio`,
    ]),
  );
});

// A disabled <fieldset> disables the fields in it, but sets no
// `data-disabled`. So fields also get the disabled look, and lose their
// hover and press styles, from `:has(... :disabled)`. Each in a rule of its
// own, as browsers before Firefox 121 drop a whole rule with :has() in it.
const disabledColors = {
  'border-color': 'var(--colors-forms-border-disabled)',
  background: 'var(--colors-forms-background-disabled)',
};

test.each([
  ['Input.module.scss', '.inputContainer:has(.input:disabled)', disabledColors],
  [
    'OtpInput.module.scss',
    '.slots:has(.input:disabled) .slot',
    { ...disabledColors, color: 'var(--colors-forms-text-disabled)' },
  ],
  [
    'Chip.module.scss',
    '.group .chip:has(input:disabled)',
    {
      ...disabledColors,
      color: 'var(--colors-forms-text-disabled)',
      cursor: 'not-allowed',
    },
  ],
  [
    'Chip.module.scss',
    '.group .chip:has(input:disabled):active',
    { transform: 'none' },
  ],
  [
    'Rating.module.scss',
    '.rating:has(input:disabled)',
    { filter: 'grayscale(100%)', cursor: 'not-allowed' },
  ],
  [
    'Rating.module.scss',
    '.rating:has(input:disabled) label',
    { 'pointer-events': 'none' },
  ],
  [
    'Checkbox.module.scss',
    '.root:has(> .hiddenCheckbox:disabled)',
    { cursor: 'not-allowed' },
  ],
  [
    'Checkbox.module.scss',
    '.root:has(> .hiddenCheckbox:disabled):active > .checkbox',
    { transform: 'none' },
  ],
  [
    'Switch.module.scss',
    '.root:has(> input:disabled)',
    { cursor: 'not-allowed' },
  ],
  [
    'Switch.module.scss',
    '.root:has(> input:disabled):active > .input',
    {
      transform: 'none',
      'border-color': 'var(--colors-forms-border-disabled)',
    },
  ],
])('%s: %s looks disabled in a disabled fieldset', (file, selector, look) => {
  const found: Record<string, string> = {};
  getSheet(file).root.walkRules((rule) => {
    if (inForcedColors(rule)) {
      return;
    }
    const selectors = rule.selectors.map((item) => item.replace(/\s+/g, ' '));
    if (selectors.includes(selector)) {
      expect(selectors).toEqual([selector]);

      rule.each((decl) => {
        if (decl.type === 'decl') {
          found[decl.prop] = decl.value;
        }
      });
    }
  });

  expect(found).toMatchObject(look);
});

// In forced colors mode a disabled chip is drawn in GrayText. A chip in a
// disabled <fieldset> has no `data-disabled`, so each of those rules has a
// twin with `:has(input:disabled)`.
test('Chip in a disabled fieldset looks disabled in forced colors', () => {
  const rules: Record<string, string> = {};
  getSheet('Chip.module.scss').root.walkRules((rule) => {
    if (inForcedColors(rule)) {
      const declarations: string[] = [];
      rule.walkDecls((decl) => {
        declarations.push(`${decl.prop}: ${decl.value}`);
      });
      rules[rule.selector.replace(/\s+/g, ' ')] = declarations.join('; ');
    }
  });
  const disabled = Object.keys(rules).filter((selector) =>
    selector
      .replace(':not([data-disabled=true])', '')
      .includes('[data-disabled=true]'),
  );

  expect(disabled.length).toBeGreaterThan(0);

  for (const selector of disabled) {
    const twin = selector.replace(
      '[data-disabled=true]',
      ':has(input:disabled)',
    );

    expect(rules[twin], twin).toBe(rules[selector]);
  }
});

// global.scss turns off the browser's tap color, and hover styles are only
// for a mouse. So what can be tapped shows the tap with :active.
test.each([
  ['SearchInput.module.scss', `.clear:active${notDragged}:not(:disabled)`],
  [
    'Rating.module.scss',
    `.rating:not([data-disabled=true]) label:active${notDragged}`,
  ],
  ['FileInput.module.scss', `.dropArea:active${notDragged}`],
  [
    'Select.module.scss',
    `.select:not(:disabled, [aria-invalid=true]):active${notDragged}`,
  ],
])('%s has a tap style', (file, selector) => {
  const selectors: string[] = [];
  getSheet(file).root.walkRules((rule) => {
    // Sass leaves out the quotes.
    selectors.push(...rule.selectors.map((s) => s.replace(/['"]/g, '')));
  });

  expect(selectors).toContain(selector);
});

// Firefox before 121 drops a rule with :has() in it. Then the controls in a
// Card or ListGroupItem with a LinkOverlay must still sit above the overlay.
test.each([
  ['Card.module.scss', '.card'],
  ['ListGroup.module.scss', '.listGroupItem'],
])('%s lifts controls above a LinkOverlay without :has()', (file, root) => {
  const lifted: string[] = [];
  getSheet(file).root.walkRules((rule) => {
    const parent = rule.parent as AtRule | undefined;
    if (
      parent?.type === 'atrule' &&
      parent.name === 'supports' &&
      /not\s+selector\(:has\(/.test(parent.params) &&
      rule.selector.startsWith(root) &&
      !rule.selector.includes(':has(') &&
      rule.some((decl) => decl.type === 'decl' && decl.prop === 'z-index')
    ) {
      lifted.push(rule.selector.replace(/\s+/g, ' '));
    }
  });

  // Not the fields of a table inside: its rows hold their own links. And not
  // a hidden input, like the one in Checkbox, as lifting it shows it.
  expect(lifted).toEqual([
    `${root} :is(a, button, input, select, textarea, label, [tabindex]):not([data-link-overlay], :global(.dmk-visually-hidden)):not(${root} td *):not(${root} th *)`,
  ]);
});

// Table row LinkOverlay interaction, active, height, and focus-ring rules
// must ignore links inside nested Cards, ListGroupItems, and nested Tables.
// (The bare tr:has([data-link-overlay]) containment rule intentionally
// matches every row with a link so a nested table's overlay stays in its row.)
test('Table row LinkOverlay rules exclude nested holders and nested tables', () => {
  const linkRules: string[] = [];
  getSheet('Table/Table.module.scss').root.walkRules((rule) => {
    const selector = rule.selector.replace(/\s+/g, ' ');
    if (
      selector.includes('[data-link-overlay]') &&
      selector !== '.root > tbody > tr:has([data-link-overlay])'
    ) {
      linkRules.push(selector);
    }
  });

  expect(linkRules.length).toBeGreaterThan(0);

  for (const selector of linkRules) {
    expect(selector, selector).toContain('td [data-link-overlay-holder] *');
    expect(selector, selector).toContain('th [data-link-overlay-holder] *');
    expect(selector, selector).toContain('td table *');
    expect(selector, selector).toContain('th table *');
  }
});

// The table row holds the overlay of a LinkOverlay in a cell. Without
// :has(), every row must, or the overlay covers the page. The cells keep
// their clicks there, so nothing else in the row changes.
test('every table row holds a LinkOverlay without :has()', () => {
  const found: string[] = [];
  getSheet('Table/Table.module.scss').root.walkDecls((decl) => {
    const rule = decl.parent as Rule;
    const parent = rule.parent as AtRule | undefined;
    if (
      parent?.type === 'atrule' &&
      parent.name === 'supports' &&
      /not\s+selector\(:has\(/.test(parent.params)
    ) {
      found.push(
        `${rule.selector.replace(/\s+/g, ' ')} { ${decl.prop}: ${decl.value} }`,
      );
    }
  });

  expect(found).toEqual([
    '.root > tbody > tr { --link-overlay-z-index: -1 }',
    '.root > tbody > tr { position: relative }',
    '.root > tbody > tr { isolation: isolate }',
  ]);
});

// Firefox before 121 drops a rule with :has() in it, also the other
// selectors of that rule. A rich ListGroupItem, or one that is a link
// itself, is 44px high there too.
test('a rich or link ListGroupItem is 44px high without :has()', () => {
  const heights: Record<string, string> = {};
  getSheet('ListGroup.module.scss').root.walkDecls('min-height', (decl) => {
    const rule = decl.parent as Rule;
    if (rule.selectors.length > 1 && rule.selector.includes(':has(')) {
      heights[rule.selector] = 'shares a rule with :has()';
    }
    for (const selector of rule.selectors) {
      heights[selector.replace(/\s+/g, ' ')] ??= decl.value;
    }
  });

  expect(heights['.rich']).toBe('44px');
  // A row that is a link or a button itself needs no :has() either.
  expect(heights[':is(a, button, label).listGroupItem']).toBe('44px');
  expect(Object.values(heights)).not.toContain('shares a rule with :has()');
});

// With viewport-fit=cover, a toast at the top must not go under the notch.
test('the toast region keeps clear of the safe area', () => {
  const found: Record<string, string> = {};
  getSheet('Toast.module.scss').root.walkRules('.region', (rule) => {
    rule.walkDecls(/^(margin|left|right)$/, (decl) => {
      found[decl.prop] = decl.value;
    });
  });

  expect(found.margin).toContain('env(safe-area-inset-top)');
  expect(found.left).toContain('env(safe-area-inset-left)');
  expect(found.right).toContain('env(safe-area-inset-right)');
});

// Dark mode flips --colors-black to white, so a shadow made from it glows.
// Shadows use the --shadows-* tokens, which stay dark.
test('shadows do not use --colors-black or --colors-white', () => {
  const found: string[] = [];

  for (const { file, root } of sheets) {
    root.walkDecls(/^(box|text)-shadow$/, (decl) => {
      if (/--colors-(black|white)\b(?!-)/.test(decl.value)) {
        found.push(`${where(file, decl.parent)} { ${decl} }`);
      }
    });
  }

  expect(found).toEqual([]);
});

// `data-mode='dark'` on body only says dark mode is on. A dark theme can
// keep light grays, so styles that use the dark grays, like gray-05 as a
// background, check `data-gray-scale` on body instead.
test('dark mode styles do not use data-mode on body for the grays', () => {
  const found: string[] = [];

  for (const { file, root } of sheets) {
    root.walkRules((rule) => {
      for (const selector of rule.selectors) {
        if (/^(body)?\[data-mode=['"]?dark['"]?\]\s/.test(selector)) {
          found.push(`${file}: ${selector}`);
        }
      }
    });
  }

  expect(found).toEqual([]);
});

// A click or a tap also gives focus. Rings and backgrounds on plain :focus
// stay after the tap, until the user taps somewhere else. These show them
// on :focus-visible, only for the keyboard.
const keyboardFocusOnly = [['Accordion.module.scss', '.accordionHeader']];

test.each(keyboardFocusOnly)(
  '%s: %s shows focus only for the keyboard',
  (file, selector) => {
    const { root } = getSheet(file);
    const plainFocus = new RegExp(
      `${selector.replaceAll('.', '\\.')}:focus(?![-\\w])`,
    );
    const found: string[] = [];
    root.walkRules((rule) => {
      if (rule.selectors.some((part) => plainFocus.test(part))) {
        rule.walkDecls(/^(background|box-shadow)/, (decl) => {
          found.push(`${where(file, rule)} { ${decl} }`);
        });
      }
    });

    expect(found).toEqual([]);
  },
);

// global.scss underlines links on hover and active. An Avatar link draws
// initials inside a circle, not underlined link text.
test('Avatar as="a" removes link underline', () => {
  const decls: string[] = [];
  getSheet('Avatar.module.scss').root.walkDecls('text-decoration', (decl) => {
    decls.push(
      `${selectorOf(decl.parent).replace(/\s+/g, ' ')} { ${decl.value} }`,
    );
  });

  expect(decls.some((d) => d.includes('a.avatar') && d.includes('none'))).toBe(
    true,
  );
});

// ListGroupItem rendered directly as a link or button (as="a" / as="button")
// should look and behave like an interactive list row.
test('ListGroupItem as="a" or "button" has interactive row styling', () => {
  const decls: Record<string, string> = {};
  let hasActive = false;
  getSheet('ListGroup.module.scss').root.walkRules((rule) => {
    const sel = rule.selector.replace(/\s+/g, ' ');
    if (sel.includes(':is(a, button).listGroupItem')) {
      if (sel.includes(':active')) {
        hasActive = true;
      } else if (!sel.includes(':hover') && !sel.includes(':focus')) {
        rule.walkDecls((decl) => {
          decls[decl.prop] = decl.value;
        });
      }
    }
  });

  expect(decls).toMatchObject({
    width: '100%',
    'text-align': 'start',
    'text-decoration': 'none',
    color: 'inherit',
  });
  expect(hasActive).toBe(true);
});

// SegmentedControl leaves room for a count badge only when a count renders,
// so a large count font-size token does not shrink controls without counts.
test('SegmentedControl reserves count height only when a count is present', () => {
  const decls: Record<string, string> = {};
  getSheet('SegmentedControl.module.scss').root.walkDecls(
    '--SegmentedControl-content-height',
    (decl) => {
      decls[selectorOf(decl.parent).replace(/\s+/g, ' ')] = decl.value.replace(
        /\s+/g,
        ' ',
      );
    },
  );

  expect(decls['.track']).toBe('var(--SegmentedControl-line-height)');
  expect(decls['.track:has(.count)']).toContain(
    '--segmented-control-count-font-size',
  );
});

// Expanded AccordionRow styles must target only its own heading/header,
// not collapsed nested Accordions inside its content.
test('AccordionRow expanded rules do not leak into nested Accordions', () => {
  const expandedSelectors: string[] = [];
  getSheet('Accordion.module.scss').root.walkRules((rule) => {
    if (rule.selector.includes('data-expanded=true')) {
      expandedSelectors.push(rule.selector.replace(/\s+/g, ' '));
    }
  });

  expect(expandedSelectors.length).toBeGreaterThan(0);

  for (const selector of expandedSelectors) {
    expect(selector).toContain('> .accordionHeading > .accordionHeader');
  }
});

// Dark-mode Modal sets border on all four sides with specificity (0,3,0).
// Bottom sheets must remove the bottom border with at least that specificity.
test('Modal bottom sheet removes bottom border in dark mode too', () => {
  let matched = false;
  getSheet('Modal.module.scss').root.walkRules((rule) => {
    if (!rule.selector.includes('.sheet')) {
      return;
    }
    rule.walkDecls('border-bottom-width', (decl) => {
      if (decl.value === '0' && classCount(rule.selector) >= 3) {
        matched = true;
      }
    });
  });

  expect(matched).toBe(true);
});

// global.scss turns off the tap color of the browser, so what can be tapped
// needs its own :active style, or a tap shows nothing.
const tapTargets = [
  ['Modal.module.scss', '.closeButton'],
  ['ImageLightbox.module.scss', '.closeButton'],
  ['ImageLightbox.module.scss', '.previousButton'],
  ['ImageLightbox.module.scss', '.nextButton'],
];

test.each(tapTargets)('%s: %s has an :active style', (file, selector) => {
  const { root } = getSheet(file);
  const active = new RegExp(`${selector.replaceAll('.', '\\.')}:active\\b`);
  let found = false;
  root.walkRules((rule) => {
    if (rule.selectors.some((part) => active.test(part)) && rule.nodes.length) {
      found = true;
    }
  });

  expect(found).toBe(true);
});

test('Loader keeps its delay under prefers-reduced-motion', () => {
  const { root } = getSheet('Loader.module.scss');
  let found = false;
  root.walkAtRules('media', (atRule) => {
    if (!atRule.params.includes('prefers-reduced-motion')) {
      return;
    }
    atRule.walkRules((rule) => {
      if (!rule.selectors.includes('.content')) {
        return;
      }
      rule.walkDecls('animation-delay', (decl) => {
        if (decl.value.includes('--loader-delay') && decl.important) {
          found = true;
        }
      });
    });
  });

  expect(found).toBe(true);
});

// A long tooltip wraps. Without a max width, it is as wide as its text and
// makes the page scroll sideways on a phone.
test('Tooltip wraps and is never wider than the screen', () => {
  const declarations: Record<string, string> = {};
  getSheet('Tooltip.module.scss').root.walkDecls((decl) => {
    declarations[`${selectorOf(decl.parent)} { ${decl.prop} }`] = decl.value;
  });

  expect(declarations['.tooltip { max-width }']).toContain('100vw');
  expect(declarations['.tooltip { overflow-wrap }']).toBe('anywhere');
});

// A menu or popover taller than the screen, like on a phone held sideways,
// must scroll, or the end of it can not be reached.
test.each([
  ['DropdownMenu.module.scss', '.list', '.list'],
  ['Popover.module.scss', '.popover', '.content'],
])('%s: %s fits the screen and scrolls', (file, popup, scroller) => {
  const declarations: Record<string, string> = {};
  getSheet(file).root.walkDecls((decl) => {
    declarations[`${selectorOf(decl.parent)} { ${decl.prop} }`] = decl.value;
  });

  expect(declarations[`${popup} { max-height }`]).toContain(
    '--popover-available-height',
  );
  expect(declarations[`${popup} { max-width }`]).toContain('100vw');
  // The padding and border are inside the max height.
  expect(declarations[`${popup} { box-sizing }`]).toBe('border-box');
  expect(declarations[`${scroller} { overflow-y }`]).toBe('auto');
  expect(declarations[`${scroller} { overscroll-behavior }`]).toBe('contain');
});

const classCount = (selector: string) =>
  (selector.match(/\.[\w-]+/g) ?? []).length;

// On touch screens Checkbox and Radio rows get their 44px from padding,
// and the default group layout drops its gap, so the rows are not spread
// out more than the rest of a form. The rule must win over the gap of
// Stack, whatever order the CSS loads in.
test.each(['Checkbox.module.scss', 'RadioGroup.module.scss'])(
  '%s: a group has no gap between its rows on touch screens',
  (file) => {
    let stackGap = '';
    getSheet('Layout.module.scss').root.walkRules((rule) => {
      if (rule.selector.includes('stack--spacing-s')) {
        stackGap = rule.selector;
      }
    });

    expect(stackGap).not.toBe('');

    const gaps: string[] = [];
    const padded: string[] = [];
    getSheet(file).root.walkRules((rule) => {
      if (!inMedia(rule, /\(pointer:\s*coarse\)/)) {
        return;
      }
      // Only the gap between rows: options side by side keep theirs.
      rule.walkDecls(/^(gap|row-gap|column-gap)$/, (decl) => {
        gaps.push(`${rule.selector} { ${decl.prop}: ${decl.value} }`);

        expect(classCount(rule.selector)).toBeGreaterThan(classCount(stackGap));
      });
      rule.walkDecls('padding-block', () => {
        padded.push(rule.selector);
      });
    });

    expect(gaps).toEqual(['.options.options.options { row-gap: 0 }']);
    expect(padded).toEqual(['.root']);
  },
);

// A Switch has no padding of its own on touch screens. In a CheckboxGroup
// it gets padding only from the default layout, which drops the gap
// between rows. Groups that keep their gap give it none.
test('a Switch gets row padding only from the default CheckboxGroup layout', () => {
  const touchDecls = (file: string, prop: string | RegExp) => {
    const found: string[] = [];
    getSheet(file).root.walkRules((rule) => {
      if (inMedia(rule, /\(pointer:\s*coarse\)/)) {
        rule.walkDecls(prop, (decl) => {
          found.push(`${rule.selector} { ${decl.prop}: ${decl.value} }`);
        });
      }
    });
    return found;
  };

  expect(touchDecls('Checkbox.module.scss', /^--CheckboxGroup-/)).toEqual([
    '.options.options.options { --CheckboxGroup-rowPadding: 10px }',
  ]);
  expect(touchDecls('Switch.module.scss', 'padding-block')).toEqual([
    '.inGroup { padding-block: var(--CheckboxGroup-rowPadding, 0) }',
  ]);

  // Every group resets it, so a group inside the default layout does not
  // pass the padding on to its own switches.
  const resets: string[] = [];
  getSheet('Checkbox.module.scss').root.walkDecls(
    /^--CheckboxGroup-/,
    (decl) => {
      if (decl.parent?.parent?.type === 'root') {
        resets.push(`${selectorOf(decl.parent)} { ${decl.value} }`);
      }
    },
  );

  expect(resets).toEqual(['.group { initial }']);
});

// The padding is the space between the rows of a group on touch screens.
// Boxes made bigger with --Checkbox-size still get some, so they do not
// touch.
test('Checkbox rows keep some padding on touch screens, also with big boxes', () => {
  const padding: string[] = [];
  getSheet('Checkbox.module.scss').root.walkRules('.root', (rule) => {
    if (inMedia(rule, /\(pointer:\s*coarse\)/)) {
      rule.walkDecls('padding-block', (decl) => {
        padding.push(decl.value);
      });
    }
  });

  // Sass drops the calc() inside max().
  expect(padding).toEqual(['max(4px, (44px - var(--Checkbox-size)) / 2)']);
});

// Button makes a Badge in it smaller with --Badge-* variables. Badge reads
// each of them, and NotificationBadge resets them, so its count keeps its
// size and place in a button.
test('Button, Badge and NotificationBadge use the same --Badge-* variables', () => {
  const set: string[] = [];
  getSheet('Button.module.scss').root.walkDecls(/^--Badge-/, (decl) => {
    set.push(decl.prop);
  });
  const read = new Set<string>();
  const reset: string[] = [];
  getSheet('Badge.module.scss').root.walkDecls((decl) => {
    for (const [, name] of decl.value.matchAll(/var\((--Badge-[\w-]+)/g)) {
      read.add(name);
    }
    if (decl.prop.startsWith('--Badge-')) {
      expect(selectorOf(decl.parent)).toBe('.notificationBadge');
      expect(decl.value).toBe('initial');

      reset.push(decl.prop);
    }
  });

  expect(set.length).toBeGreaterThan(0);
  expect(set.sort()).toEqual([...read].sort());
  expect(reset.sort()).toEqual([...read].sort());
});

// Overflow cuts off what is outside the scroll area. Buttons draw their
// focus ring 2px outside, so the room is the ring and the 2px.
test('Popover leaves room for the focus ring of a button at its edge', () => {
  const declarations: Record<string, string> = {};
  getSheet('Popover.module.scss').root.walkDecls((decl) => {
    declarations[`${selectorOf(decl.parent)} { ${decl.prop} }`] = decl.value;
  });
  const room = declarations['.content { --Popover-ring-room }'];

  expect(room).toContain('var(--focus-ring-width');
  expect(room).toContain('+ 2px');
  expect(declarations['.content { padding }']).toBe('var(--Popover-ring-room)');
  expect(declarations['.content { margin }']).toBe(
    'calc(-1 * var(--Popover-ring-room))',
  );
});

// Forced colors mode (like Windows high contrast) removes box-shadows, so a
// focus ring drawn with one is gone there. An outline is kept, and drawn in
// a color the system picks, also a transparent one. So a focus rule that
// draws a ring with a box-shadow also sets an outline, like
// `outline: var(--focus-ring-width) solid transparent`. This is also for
// the active slot of OtpInput, which shows the focus of its hidden input.
test('focus rings drawn with a box-shadow also show in forced colors', () => {
  const found: string[] = [];

  for (const { file, root } of sheets) {
    root.walkRules((rule) => {
      const isFocus = rule.selectors.some((part) =>
        /:focus|\[data-focus-visible\]|\[data-active\]/.test(part),
      );
      if (!isFocus) {
        return;
      }
      let ring = false;
      let outline = false;
      rule.walkDecls((decl) => {
        if (decl.prop === 'box-shadow' && !/^none\b/.test(decl.value)) {
          ring = true;
        }
        if (
          /^outline(-style)?$/.test(decl.prop) &&
          !/^(none|0)\b/.test(decl.value)
        ) {
          outline = true;
        }
      });
      if (ring && !outline) {
        found.push(where(file, rule));
      }
    });
  }

  expect(found).toEqual([]);
});

// The focus outline is what forced colors mode shows. An error outline
// must not beat it, so its `[aria-invalid]` is in `:where()`, like in
// Checkbox, RadioGroup and Switch.
test('error outlines do not hide the focus outline', () => {
  const found: string[] = [];

  for (const { file, root } of sheets) {
    root.walkRules((rule) => {
      // Sass leaves out the quotes.
      const invalid = rule.selectors.some(
        (part) =>
          !part.includes(':focus') &&
          part
            .replace(/:where\(\[aria-invalid=true\]/g, '')
            .includes('[aria-invalid'),
      );
      if (!invalid) {
        return;
      }
      rule.walkDecls(/^outline$/, (decl) => {
        if (!/^(none|0)\b/.test(decl.value)) {
          found.push(where(file, rule));
        }
      });
    });
  }

  expect(found).toEqual([]);
});

// An open Picker shows its ring with a box-shadow and an outline, also
// when it was opened with the mouse. So the rule that hides the outline
// of a mouse focus leaves out an open field.
test('Picker keeps the outline of an open field in forced colors', () => {
  const hidden: string[] = [];
  getSheet('Picker.module.scss').root.walkDecls('outline', (decl) => {
    const selector = selectorOf(decl.parent);
    if (decl.value === 'none' && selector.startsWith('.field')) {
      hidden.push(selector);
    }
  });

  expect(hidden.length).toBeGreaterThan(0);

  for (const selector of hidden) {
    expect(selector).toMatch(/:not\([^)]*\[aria-expanded=true\]/);
  }
});

// A combobox keeps focus in its field and marks the active option with
// `data-active-item`. When only a background shows it, forced colors mode
// replaces that background, so the option also needs an outline.
test('the active option of a list also shows in forced colors', () => {
  const found: string[] = [];

  for (const { file, root } of sheets) {
    root.walkRules((rule) => {
      if (!rule.selector.includes('[data-active-item]')) {
        return;
      }
      let background = false;
      let outline = false;
      rule.walkDecls((decl) => {
        if (/^background(-color)?$/.test(decl.prop)) {
          background = true;
        }
        if (decl.prop === 'outline' && !/^(none|0)\b/.test(decl.value)) {
          outline = true;
        }
      });
      if (background && !outline) {
        found.push(where(file, rule));
      }
    });
  }

  expect(found).toEqual([]);
});

// The tab list scrolls sideways, so it cuts off what is outside it, also
// above and below. A ring outside a tab would only show at its sides.
test('Tabs draws the focus ring inside the tab', () => {
  const declarations: Record<string, string> = {};
  getSheet('Tabs.module.scss').root.walkDecls((decl) => {
    declarations[`${selectorOf(decl.parent)} { ${decl.prop} }`] = decl.value;
  });

  expect(declarations['.list { overflow-x }']).toBe('scroll');

  const focus = '.tab:focus-visible,\n.tab[data-focus-visible]';

  expect(declarations[`${focus} { outline }`]).toContain('--focus-ring-width');
  expect(declarations[`${focus} { outline-offset }`]).toBe(
    'calc(-1 * var(--focus-ring-width))',
  );
});

// The current page shows the theme: its primary color, made readable on the
// gray background of the item. The link color is a blue in many themes.
test('the current page in the sidebar has the active text color', () => {
  const colors: string[] = [];
  getSheet('ResponsiveSidebarApp.module.scss').root.walkRules(
    /\.sidebarMenuItem\[aria-current=['"]?page['"]?\]/,
    (rule) => {
      rule.walkDecls('color', (decl) => {
        colors.push(decl.value);
      });
    },
  );

  expect(colors).toEqual(['var(--colors-active-text, var(--colors-primary))']);
});

// iOS Safari 26 colors its bars at the top and bottom of the screen from a
// fixed element at that edge. It hit-tests the middle of the edge 4px in,
// ignoring pointer-events, and takes a box at least 90% wide and more than
// 10px tall. It looks again only when a fixed element is added or removed.
test('the bars for iOS Safari under the open sidebar menu are found, and paint nothing', () => {
  const decls: Record<string, Record<string, string>> = {};
  getSheet('ResponsiveSidebarApp.module.scss').root.walkRules((rule) => {
    rule.walkDecls((decl) => {
      (decls[rule.selector.replace(/['"]/g, '')] ??= {})[decl.prop] =
        decl.value;
    });
  });
  const bar = decls['.safariBar'];
  const px = (value: string) => Number(/^(-?\d+)(px)?$/.exec(value)?.[1]);

  // Full width, and over the point Safari checks, also if it were 8px in.
  expect(bar).toMatchObject({ position: 'fixed', left: '0', right: '0' });

  const height = px(bar.height) + 2 * px(bar.padding.split(' ')[0]);

  for (const [side, edge] of [
    ['top', decls['.safariBarTop'].top],
    ['bottom', decls['.safariBarBottom'].bottom],
  ]) {
    expect(height, side).toBeGreaterThan(10);
    expect(px(edge), side).toBeLessThan(4);
    expect(px(edge) + height, side).toBeGreaterThan(8);
  }

  // Nothing painted, and no taps taken.
  expect(bar.height).toBe('0');
  expect(bar['background-clip']).toBe('content-box');
  expect(bar['pointer-events']).toBe('none');

  // Added and removed, so Safari looks again. The component shows them
  // until the overlay is hidden.
  expect(bar.display).toBe('none');
  expect(bar.visibility).toBeUndefined();
  expect(decls['.safariBar[data-visible]'].display).toBe('block');

  // From what Safari shows with the menu closed, to the menu behind the
  // notch, and the overlay over the page behind the toolbar.
  expect(decls['.overlay'].background).toBe('rgba(0, 0, 0, 0.5)');
  expect(decls['.safariBarTop']['background-color']).toBe(
    'color-mix(in srgb, var(--sidebar-background) var(--safari-bar-progress, 100%), var(--safari-bar-header, var(--header-background)))',
  );
  expect(decls['.safariBarBottom']['background-color']).toBe(
    'color-mix(in srgb, color-mix(in srgb, var(--colors-surface), black 50%) var(--safari-bar-progress, 100%), var(--colors-surface))',
  );
});

// llms.txt promises Safari 16.2, Chrome 111 and Firefox 113. A browser
// drops a declaration it does not know, and inside `var()` it does so with
// no error, so newer CSS needs a fallback.
// One positive test for alt text, like `(content: '' / '')`. With `or` or
// `not`, a browser that can not read alt text also gets the value.
const altTextQuery = /^\(\s*content:\s*(["'])\1\s*\/\s*(["'])\2\s*\)$/;
const logicalQuery = /^\(\s*(float|clear):\s*inline-(start|end)\s*\)$/;
const withoutStrings = (value: string) =>
  value.replace(/(["'])(?:\\.|(?!\1).)*\1/g, '').replace(/url\([^)]*\)/g, '');

const hasAltText = (value: string) => withoutStrings(value).includes('/');

// The value without its alt text: `attr(x) / ''` gives `attr(x)`.
const withoutAltText = (value: string) =>
  value.replace(/\s*\/\s*(["'])(?:\\.|(?!\1).)*\1/g, '');

const normalize = (text: string) => text.replace(/\s+/g, ' ').trim();

// The @media and other at-rules around a node, but not @supports.
const conditions = (node: Node) => {
  const list: string[] = [];

  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === 'atrule' && (parent as AtRule).name !== 'supports') {
      list.push(
        normalize(`${(parent as AtRule).name} ${(parent as AtRule).params}`),
      );
    }
  }
  return list;
};

const isSubset = (a: string[], b: string[]) => a.every((x) => b.includes(x));
const physical: Record<string, RegExp> = {
  float: /^(left|right)$/,
  clear: /^(left|right|both)$/,
};

// The declaration of the same property, for the same selector, outside
// `@supports`, that browsers without the feature of `decl` use: the last one
// before `decl` under the same @media. Nothing when another one can win
// over it on some screens: a later one under the same, a narrower or a
// wider @media (after `decl` it wins in every browser), or an `!important`
// one. A rule under an unrelated @media, like `(max-width: 600px)` for a
// rule under `(min-width: 900px)`, is taken as not overlapping. The fallback
// must also have the same `!important` as `decl`, or one of them always wins.
const outerFallback = (root: Root, decl: Declaration) => {
  const rule = decl.parent as Rule;
  const own = conditions(rule);
  const overlapping: Array<{ node: Declaration; isSame: boolean }> = [];
  let before = 0;
  root.walkRules((other) => {
    if (other === rule) {
      before = overlapping.length;
      return;
    }
    const theirs = conditions(other);
    const isNarrower = isSubset(own, theirs);
    const isWider = isSubset(theirs, own);
    if (
      normalize(other.selector) !== normalize(rule.selector) ||
      inAtRule(other, 'supports', /./) ||
      (!isNarrower && !isWider)
    ) {
      return;
    }
    for (const node of other.nodes) {
      if (node.type === 'decl' && node.prop === decl.prop) {
        overlapping.push({ node, isSame: isNarrower && isWider });
      }
    }
  });
  let index = before - 1;

  while (index >= 0 && !overlapping[index].isSame) {
    index -= 1;
  }
  const fallback = overlapping[index]?.node;
  if (
    !fallback ||
    fallback.important !== decl.important ||
    overlapping.some(
      ({ node }, i) => i > index || (node.important && node !== fallback),
    )
  ) {
    return undefined;
  }
  return fallback;
};

const missingFallbacks = (file: string, root: Root) => {
  const found: string[] = [];

  // Alt text after `/` needs Safari 17.4 and Firefox 128, and the whole
  // value is lost without it. Put it in `@supports (content: '' / '')`,
  // and give the same selector the same `content` without the alt text
  // outside it.
  root.walkDecls('content', (decl) => {
    if (!hasAltText(decl.value)) {
      return;
    }
    const rule = decl.parent as Rule;
    const fallback = outerFallback(root, decl);
    if (
      !inAtRule(decl, 'supports', altTextQuery) ||
      normalize(fallback?.value ?? '') !== normalize(withoutAltText(decl.value))
    ) {
      found.push(`${where(file, rule)} { ${decl} }`);
    }
  });

  // `inline-start` and `inline-end` need Chrome 118. A literal value can
  // follow `left` or `right` in the same rule. A value from `var()`, like
  // `pick()` gives, replaces the earlier one before the browser knows the
  // value, so it goes in `@supports (float: inline-start)`, with the
  // physical value outside it. The logical value can also be set in a
  // custom property somewhere else, so every `var()` needs this.
  root.walkDecls(/^(float|clear)$/, (decl) => {
    if (!/inline-(start|end)|var\(/.test(decl.value)) {
      return;
    }
    const isPhysical = (other: Declaration) =>
      other.prop === decl.prop && physical[decl.prop].test(other.value);
    let ok: boolean;
    if (/var\(/.test(decl.value)) {
      const fallback = outerFallback(root, decl);
      ok =
        inAtRule(decl, 'supports', logicalQuery) &&
        fallback !== undefined &&
        isPhysical(fallback);
    } else {
      let before = decl.prev();

      while (before && !(before.type === 'decl' && before.prop === decl.prop)) {
        before = before.prev();
      }
      ok = before?.type === 'decl' && isPhysical(before);
    }
    if (!ok) {
      found.push(`${where(file, decl.parent)} { ${decl} }`);
    }
  });

  return found;
};

test('CSS newer than the browsers in llms.txt has a fallback', () => {
  expect(
    sheets.flatMap(({ file, root }) => missingFallbacks(file, root)),
  ).toEqual([]);
});

test('the browser fallback check finds what is missing', () => {
  const check = (css: string) => missingFallbacks('x', postcss.parse(css));
  const label = `.a::before { content: attr(data-label); }`;
  const altText = `@supports (content: '' / '') {
    .a::before { content: attr(data-label) / ''; }
  }`;

  expect(check(`${label} ${altText}`)).toEqual([]);
  expect(check(`.a::before { content: '/' url(a/b.png); }`)).toEqual([]);
  // The compiled form of `pick()`.
  expect(
    check(`.a::before { content: var(--t, attr(x)) var(--f, none); }
      @supports (content: '' / '') {
        .a::before { content: var(--t, attr(x)/"") var(--f, none); }
      }`),
  ).toEqual([]);
  // No `@supports`, a negated one, or no plain `content` outside it.
  expect(check(`${label} .a::before { content: attr(x) / ''; }`)).toHaveLength(
    1,
  );
  expect(
    check(`${label} ${altText.replace('(content', 'not (content')}`),
  ).toHaveLength(1);
  expect(check(altText)).toHaveLength(1);
  // A plain `content` that shows no label, or only on some screens.
  expect(check(`.a::before { content: none; } ${altText}`)).toHaveLength(1);
  expect(
    check(`@media (min-width: 900px) { ${label} } ${altText}`),
  ).toHaveLength(1);
  // A reset after the label, in the same rule or a later one, wins.
  expect(
    check(
      `.a::before { content: attr(data-label); content: none; } ${altText}`,
    ),
  ).toHaveLength(1);
  expect(
    check(`${label} .a::before { content: none; } ${altText}`),
  ).toHaveLength(1);
  // A reset on some screens, after the label, wins there.
  expect(
    check(
      `${label} @media (max-width: 600px) { .a::before { content: none; } } ${altText}`,
    ),
  ).toHaveLength(1);
  expect(
    check(
      `${label} ${altText} @media (max-width: 600px) { .a::before { content: none; } }`,
    ),
  ).toHaveLength(1);

  // A label only on wide screens, and a reset on narrow ones, do not meet.
  const wide = (css: string) => `@media (min-width: 900px) { ${css} }`;

  expect(
    check(
      `${wide(label)} @media (max-width: 600px) { .a::before { content: none; } } ${wide(altText)}`,
    ),
  ).toEqual([]);
  // `!important` wins over both labels, or keeps the alt text out.
  expect(
    check(`.a::before { content: none !important; } ${label} ${altText}`),
  ).toHaveLength(1);
  expect(
    check(`.a::before { content: attr(data-label) !important; } ${altText}`),
  ).toHaveLength(1);
  expect(
    check(`.a::before { content: attr(data-label) !important; }
      ${altText.replace("/ '';", "/ '' !important;")}`),
  ).toEqual([]);
  // A label after the `@supports` rule wins in every browser.
  expect(check(`${altText} ${label}`)).toHaveLength(1);
  // With `or`, a browser without alt text also uses the value.
  expect(
    check(`${label} ${altText.replace("'')", "'') or (display: grid)")}`),
  ).toHaveLength(1);
  // Sass writes double quotes.
  expect(
    check(
      `${label} ${altText.replace("(content: '' / '')", '(content: "" / "")')}`,
    ),
  ).toEqual([]);

  // A fallback, also with other declarations or comments between.
  expect(check(`.a { float: left; float: inline-start; }`)).toEqual([]);
  expect(
    check(`.a { float: left; margin: 0; /* old */ float: inline-start; }`),
  ).toEqual([]);
  expect(check(`.a { clear: both; clear: inline-end; }`)).toEqual([]);
  // A missing fallback, or a reset that is not one.
  expect(check(`.a { float: inline-start; }`)).toHaveLength(1);
  expect(check(`.a { clear: inline-start; }`)).toHaveLength(1);
  expect(
    check(`.a { float: left; float: none; float: inline-start; }`),
  ).toHaveLength(1);

  // A logical value from `var()` replaces `left` before it is known.
  const picked = `float: var(--t, inline-start) var(--f, none);`;

  expect(check(`.a { float: left; ${picked} }`)).toHaveLength(1);
  expect(
    check(`.a { float: left; }
      @supports (float: inline-start) { .a { ${picked} } }`),
  ).toEqual([]);
  expect(
    check(`@supports (float: inline-start) { .a { ${picked} } }`),
  ).toHaveLength(1);
  // A reset of the fallback, or a fallback after the `@supports` rule.
  expect(
    check(`.a { float: left; float: none; }
      @supports (float: inline-start) { .a { ${picked} } }`),
  ).toHaveLength(1);
  expect(
    check(`.a { float: left; } .a { float: none; }
      @supports (float: inline-start) { .a { ${picked} } }`),
  ).toHaveLength(1);
  expect(
    check(`@supports (float: inline-start) { .a { ${picked} } }
      .a { float: left; }`),
  ).toHaveLength(1);

  // The logical value set in a custom property.
  for (const prop of ['float', 'clear']) {
    const plain = `.a { --side: inline-start; ${prop}: left; ${prop}: var(--side); }`;

    expect(check(plain)).toHaveLength(1);
    expect(
      check(`.a { --side: inline-start; ${prop}: left; }
        @supports (${prop}: inline-start) { .a { ${prop}: var(--side); } }`),
    ).toEqual([]);
  }
});

// Quoted text and escaped characters, which can hold a `)` or `:is(`.
const quotedOrEscaped = /\\.|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/gs;

// What is inside each `:not()`, also the nested ones.
const insideNot = (selector: string) => {
  const code = selector.replace(quotedOrEscaped, '_').toLowerCase();

  return [...code.matchAll(/:not\(/g)].map((match) => {
    const rest = code.slice(match.index + match[0].length);
    let depth = 1;

    const end = rest.split('').findIndex((char) => {
      depth += char === '(' ? 1 : char === ')' ? -1 : 0;
      return depth === 0;
    });

    return rest.slice(0, end);
  });
};

const hasIsInNot = (selector: string) =>
  insideNot(selector).some((inner) => inner.includes(':is('));

// postcss-preset-env in the build makes `:not(:is(.a, .b) *)` into
// `:not(.a):not(.b)`: what is around `:is()` is lost, with no warning. The dev
// server does not do it. `:where()` is kept as it is.
test('no :is() inside :not(), as the build changes what it matches', () => {
  const found: string[] = [];

  for (const { file, root } of sheets) {
    root.walkRules((rule) => {
      if (hasIsInNot(rule.selector)) {
        found.push(where(file, rule));
      }
    });
  }

  expect(found).toEqual([]);
});

test.each([
  ['.x:not(:is(.a, .b) *)', true],
  ['.x:not(.a):not(.y :is(td, th) *)', true],
  ['.x:not(:where(.a):not(:is(.b) *))', true],
  ['.x:not(:not(.a) :is(.b, .c) *)', true],
  ['.x:not([title=")"] :is(.a, .b) *)', true],
  [".x:not([title='\\')'] :is(.a, .b) *)", true],
  ['.x:not(.a\\) :is(.b, .c) *)', true],
  ['.x:NOT(:is(.a, .b) *)', true],
  ['.x:not(:IS(.a, .b) *)', true],
  ['.x:not([title=":is("])', false],
  ['.x:not(:where(.a, .b) *)', false],
  ['.x:not(.a):is(.b, .c)', false],
  [':is(.a, .b):not(.c)', false],
])('the check for :is() inside :not() reads %s', (selector, expected) => {
  expect(hasIsInNot(selector)).toBe(expected);
});

// HamburgerButton resets browser button chrome itself so it renders cleanly
// even when an app imports styles.css without global.css.
test('HamburgerButton resets native button styling on .root', () => {
  const decls: Record<string, string> = {};
  getSheet('HamburgerButton.module.scss').root.walkRules((rule) => {
    if (rule.selectors.includes('.root')) {
      rule.walkDecls((decl) => {
        decls[decl.prop] = decl.value;
      });
    }
  });

  expect(decls).toMatchObject({
    background: 'transparent',
    border: 'none',
    cursor: 'var(--cursor-pointer)',
    'touch-action': 'manipulation',
    '-webkit-tap-highlight-color': 'transparent',
  });
});

// Responsive card tables bold the first td in card layout and reset it in
// table layout, but must not reset `<th scope="row">` back to normal weight.
test('responsive Table does not reset th font-weight to normal', () => {
  const thNormalRules: string[] = [];
  getSheet('Table/Table.module.scss').root.walkDecls('font-weight', (decl) => {
    const rule = decl.parent as Rule;
    if (decl.value.includes('normal') && /\bth\b/.test(rule.selector)) {
      thNormalRules.push(rule.selector.replace(/\s+/g, ' '));
    }
  });

  expect(thNormalRules).toEqual([]);
});

// Vertical cards place media only at the top, so the last child of .body
// still touches both bottom corners even when media is present.
test('vertical Card keeps bottom edge radius when media is present', () => {
  const selectors: string[] = [];
  getSheet('Card.module.scss').root.walkDecls(
    '--edge-radius-bottom',
    (decl) => {
      if (decl.value === 'var(--card-edge-radius)') {
        selectors.push((decl.parent as Rule).selector.replace(/\s+/g, ' '));
      }
    },
  );

  expect(selectors).toContain(
    '.card[data-horizontal=false] > .body > :last-child',
  );
});
