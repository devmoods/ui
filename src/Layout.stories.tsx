import styles from './Layout.stories.module.scss';

import { type CSSProperties, type ReactNode, useState } from 'react';
import {
  HiOutlineBolt,
  HiOutlineInbox,
  HiOutlineShieldCheck,
  HiOutlineSparkles,
} from 'react-icons/hi2';

import { Avatar } from './Avatar';
import { Badge } from './Badge';
import { Button } from './Button';
import { Counter } from './Counter';
import { Input } from './Input';
import { type FlexAlign, type FlexJustify, Spacer, Stack } from './Layout';
import { Radio, RadioGroup } from './RadioGroup';
import { CodeBlock } from './storybook/StorySource';
import { Switch } from './Switch';
import { type Spacing, useTheme } from './theme';
import { useResponsiveValue } from './useResponsiveValue';
import { cx } from './utils';

export const category = 'layout';

const SPACINGS = ['none', 'xxs', 'xs', 's', 'm', 'l', 'xl', 'xxl'] as const;

const SPACING_OPTIONS = SPACINGS.map((value) => [value, value] as const);

const ALIGNS: [FlexAlign, string][] = [
  ['flex-start', 'start'],
  ['center', 'center'],
  ['flex-end', 'end'],
  ['stretch', 'stretch'],
  ['baseline', 'baseline'],
];

const JUSTIFIES: [FlexJustify, string][] = [
  ['flex-start', 'start'],
  ['center', 'center'],
  ['flex-end', 'end'],
  ['space-between', 'between'],
  ['space-around', 'around'],
  ['space-evenly', 'evenly'],
];

const TILE_COLORS = [
  'primary',
  'secondary',
  'success',
  'warning',
  'info',
  'danger',
];

// Different sizes, so alignment can be seen.
const TILE_SIZES = [
  [56, 56],
  [96, 56],
  [72, 88],
  [120, 64],
  [56, 112],
  [88, 72],
];

function Tile({
  index,
  sized = false,
  children,
}: {
  index: number;
  sized?: boolean;
  children?: ReactNode;
}) {
  const [width, height] = TILE_SIZES[index % TILE_SIZES.length];
  const color = TILE_COLORS[index % TILE_COLORS.length];
  return (
    <div
      className={styles.tile}
      style={
        {
          '--tile-color': `var(--colors-${color})`,
          ...(sized ? { width, height } : {}),
        } as CSSProperties
      }
    >
      {children ?? index + 1}
    </div>
  );
}

function Intro({ children }: { children: ReactNode }) {
  return <p className={styles.intro}>{children}</p>;
}

function Control({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <span className={styles.controlLabel}>{label}</span>
      {children}
    </div>
  );
}

function Toggles<T extends string>({
  name,
  value,
  onChange,
  options,
}: {
  name: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly (readonly [T, string])[];
}) {
  return (
    <RadioGroup
      as={Stack}
      horizontal
      variant="toggleGroup"
      name={name}
      value={value}
      onChange={(e) => onChange(e.currentTarget.value as T)}
    >
      {options.map(([optionValue, label]) => (
        <Radio key={optionValue} value={optionValue}>
          {label}
        </Radio>
      ))}
    </RadioGroup>
  );
}

export function Playground() {
  const [horizontal, setHorizontal] = useState(true);
  const [spacing, setSpacing] = useState<Spacing>('m');
  const [alignItems, setAlignItems] = useState<FlexAlign>('flex-start');
  const [justifyContent, setJustifyContent] =
    useState<FlexJustify>('flex-start');
  const [wrap, setWrap] = useState(false);
  const [inline, setInline] = useState(false);
  const [padding, setPadding] = useState<Spacing>('none');
  const [count, setCount] = useState(4);
  const [sized, setSized] = useState(true);

  // Only props that differ from the defaults are shown.
  const props = [
    horizontal && 'horizontal',
    spacing !== 'm' && `spacing="${spacing}"`,
    alignItems !== 'stretch' && `alignItems="${alignItems}"`,
    justifyContent !== 'flex-start' && `justifyContent="${justifyContent}"`,
    wrap && 'wrap',
    inline && 'inline',
    padding !== 'none' && `padding="${padding}"`,
  ].filter(Boolean);
  const code =
    props.length > 0
      ? `<Stack\n  ${props.join('\n  ')}\n>\n  {items}\n</Stack>`
      : '<Stack>\n  {items}\n</Stack>';

  return (
    <div className={styles.page}>
      <Intro>
        Change the props and watch the Stack and its code update. The stripes
        show the gap between the items, and the padding.
      </Intro>
      <div className={styles.playground}>
        <div className={styles.controls}>
          <Control label="Direction">
            <Toggles
              name="direction"
              value={horizontal ? 'horizontal' : 'vertical'}
              onChange={(value) => setHorizontal(value === 'horizontal')}
              options={[
                ['vertical', 'Vertical'],
                ['horizontal', 'Horizontal'],
              ]}
            />
          </Control>
          <Control label="Spacing">
            <Toggles
              name="spacing"
              value={spacing}
              onChange={setSpacing}
              options={SPACING_OPTIONS}
            />
          </Control>
          <Control label="Align items">
            <Toggles
              name="align"
              value={alignItems}
              onChange={setAlignItems}
              options={ALIGNS}
            />
          </Control>
          <Control label="Justify content">
            <Toggles
              name="justify"
              value={justifyContent}
              onChange={setJustifyContent}
              options={JUSTIFIES}
            />
          </Control>
          <Control label="Padding">
            <Toggles
              name="padding"
              value={padding}
              onChange={setPadding}
              options={SPACING_OPTIONS}
            />
          </Control>
          <Control label="Items">
            <Counter
              aria-label="Number of items"
              value={count}
              min={1}
              max={12}
              onChange={(e) => setCount(Number(e.target.value) || 1)}
            />
          </Control>
          <Stack horizontal spacing="l">
            <Switch
              checked={wrap}
              onChange={(e) => setWrap(e.currentTarget.checked)}
            >
              Wrap
            </Switch>
            <Switch
              checked={inline}
              onChange={(e) => setInline(e.currentTarget.checked)}
            >
              Inline
            </Switch>
            <Switch
              checked={sized}
              onChange={(e) => setSized(e.currentTarget.checked)}
            >
              Different sizes
            </Switch>
          </Stack>
        </div>

        <div>
          <div className={cx(styles.stage, styles.stageTall)}>
            <Stack
              className={styles.showSpacing}
              horizontal={horizontal}
              spacing={spacing}
              alignItems={alignItems}
              justifyContent={justifyContent}
              wrap={wrap}
              inline={inline}
              padding={padding}
            >
              {Array.from({ length: count }, (_, i) => (
                <Tile key={i} index={i} sized={sized} />
              ))}
            </Stack>
          </div>
          <CodeBlock className={styles.code} code={code} />
        </div>
      </div>
    </div>
  );
}

export function SpacingScale() {
  const { theme } = useTheme();
  return (
    <div>
      <Intro>
        Spacing props take a token from the theme. Each theme sets its own
        sizes, so this scale follows the theme you pick.
      </Intro>
      <div className={styles.scale}>
        {SPACINGS.map((spacing) => (
          <div key={spacing} style={{ display: 'contents' }}>
            <span className={styles.scaleToken}>{spacing}</span>
            <span className={styles.scaleValue}>
              {`${theme.tokens.spacing[spacing]}`}
            </span>
            <Stack
              horizontal
              spacing={spacing}
              className={styles.showSpacing}
              style={{ width: 'fit-content' }}
            >
              <Tile index={0}>A</Tile>
              <Tile index={1}>B</Tile>
              <Tile index={2}>C</Tile>
            </Stack>
          </div>
        ))}
      </div>
    </div>
  );
}

function BreakpointIndicator() {
  const active = useResponsiveValue([0, 1, 2]);
  return (
    <div className={styles.breakpoints} aria-label="Active breakpoint">
      {['Phone', 'Tablet', 'Desktop'].map((name, i) => (
        <span
          key={name}
          className={styles.breakpoint}
          data-active={i === active}
        >
          {name}
        </span>
      ))}
    </div>
  );
}

const FEATURES = [
  {
    icon: <HiOutlineBolt />,
    title: 'Fast',
    text: 'Stacks are plain flexbox, with no layout work in JavaScript.',
  },
  {
    icon: <HiOutlineSparkles />,
    title: 'Themed',
    text: 'Gaps and padding use the spacing tokens of the theme.',
  },
  {
    icon: <HiOutlineShieldCheck />,
    title: 'Responsive',
    text: 'Give an array to change a prop at each breakpoint.',
  },
];

export function Responsive() {
  return (
    <Stack spacing="l" className={styles.page}>
      <Intro>
        Give a prop an array with a value for phone, tablet and desktop. Resize
        the browser window: the cards go from a column to a row, and the gaps
        grow.
      </Intro>
      <BreakpointIndicator />
      <Stack
        horizontal={[false, true, true]}
        spacing={['s', 'm', 'xl']}
        className={styles.showSpacing}
      >
        {FEATURES.map((feature) => (
          <Stack key={feature.title} spacing="s" className={styles.card}>
            <div className={styles.cardIcon}>{feature.icon}</div>
            <strong>{feature.title}</strong>
            <span className={styles.muted}>{feature.text}</span>
          </Stack>
        ))}
      </Stack>
      <CodeBlock
        code={`<Stack horizontal={[false, true, true]} spacing={['s', 'm', 'xl']}>
  {cards}
</Stack>`}
      />
    </Stack>
  );
}

function Recipe({
  title,
  description,
  code,
  children,
}: {
  title: string;
  description: string;
  code: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.recipe}>
      <div className={styles.recipePreview}>{children}</div>
      <div className={styles.recipeBody}>
        <div className={styles.recipeTitle}>{title}</div>
        <div className={styles.muted}>{description}</div>
        <CodeBlock code={code} />
      </div>
    </div>
  );
}

const TAGS = [
  'React',
  'TypeScript',
  'Design tokens',
  'Dark mode',
  'Accessible',
  'Themes',
  'Forms',
  'Tables',
];

const PEOPLE = [
  ['Kari Nordmann', 'Designer in Oslo'],
  ['Ola Hansen', 'Developer in Bergen'],
];

export function Recipes() {
  return (
    <div className={styles.page}>
      <Intro>
        Common layouts, built with Stack and other components from the library.
        Copy the code under each one.
      </Intro>
      <div className={styles.recipes}>
        <Recipe
          title="Toolbar"
          description="A title on the left, actions on the right."
          code={`<Stack horizontal alignItems="center" justifyContent="space-between">
  <strong>Invoices</strong>
  <Stack horizontal inline spacing="s">
    <Button variant="outlined" size="s">Export</Button>
    <Button size="s">New invoice</Button>
  </Stack>
</Stack>`}
        >
          <Stack
            horizontal
            alignItems="center"
            justifyContent="space-between"
            className={styles.surface}
          >
            <strong>Invoices</strong>
            <Stack horizontal inline spacing="s">
              <Button variant="outlined" size="s">
                Export
              </Button>
              <Button size="s">New invoice</Button>
            </Stack>
          </Stack>
        </Recipe>

        <Recipe
          title="Centered"
          description="An empty state in the middle of its area."
          code={`<Stack alignItems="center" justifyContent="center" spacing="s">
  <HiOutlineInbox />
  <strong>No messages</strong>
  <Button size="s">Write one</Button>
</Stack>`}
        >
          <Stack alignItems="center" justifyContent="center" spacing="s">
            <HiOutlineInbox size={32} className={styles.muted} />
            <strong>No messages</strong>
            <Button size="s">Write one</Button>
          </Stack>
        </Recipe>

        <Recipe
          title="Tags that wrap"
          description="A list that flows onto new lines when it runs out of room."
          code={`<Stack as="ul" horizontal wrap spacing="xs">
  {tags.map((tag) => (
    <li key={tag}><Badge pill>{tag}</Badge></li>
  ))}
</Stack>`}
        >
          <Stack
            as="ul"
            horizontal
            wrap
            spacing="xs"
            style={{ listStyle: 'none', padding: 0, margin: 0 }}
          >
            {TAGS.map((tag) => (
              <li key={tag}>
                <Badge pill>{tag}</Badge>
              </li>
            ))}
          </Stack>
        </Recipe>

        <Recipe
          title="Form"
          description="Fields in a column, buttons in a row at the end."
          code={`<Stack as="form" spacing="m">
  <Input label="Email" />
  <Stack horizontal justifyContent="flex-end" spacing="s">
    <Button variant="text">Cancel</Button>
    <Button>Subscribe</Button>
  </Stack>
</Stack>`}
        >
          <Stack as="form" spacing="m" onSubmit={(e) => e.preventDefault()}>
            <Input label="Email" placeholder="you@example.com" />
            <Stack horizontal justifyContent="flex-end" spacing="s">
              <Button variant="text" size="s">
                Cancel
              </Button>
              <Button size="s" type="submit">
                Subscribe
              </Button>
            </Stack>
          </Stack>
        </Recipe>

        <Recipe
          title="Media object"
          description="An image next to text, centered on each other."
          code={`<Stack horizontal alignItems="center" spacing="m">
  <Avatar name="Kari Nordmann" aria-hidden />
  <Stack spacing="none">
    <strong>Kari Nordmann</strong>
    <span>Designer in Oslo</span>
  </Stack>
</Stack>`}
        >
          <Stack spacing="s">
            {PEOPLE.map(([name, role]) => (
              <Stack
                key={name}
                horizontal
                alignItems="center"
                spacing="m"
                className={styles.surface}
              >
                <Avatar name={name} aria-hidden />
                <Stack spacing="none">
                  <strong>{name}</strong>
                  <span className={styles.muted}>{role}</span>
                </Stack>
              </Stack>
            ))}
          </Stack>
        </Recipe>

        <Recipe
          title="Nested stacks"
          description="Stacks inside stacks build most layouts."
          code={`<Stack spacing="s">
  <Stack horizontal spacing="s">{row}</Stack>
  <Stack horizontal spacing="s">{row}</Stack>
</Stack>`}
        >
          <Stack
            spacing="s"
            padding="s"
            className={styles.showSpacing}
            style={{ width: 'fit-content' }}
          >
            {[0, 1].map((row) => (
              <Stack key={row} horizontal spacing="s">
                {[0, 1, 2].map((i) => (
                  <Tile key={i} index={row * 3 + i} />
                ))}
              </Stack>
            ))}
          </Stack>
        </Recipe>
      </div>
    </div>
  );
}

export function SpacerExample() {
  const [height, setHeight] = useState<Spacing>('xl');
  return (
    <Stack spacing="l">
      <Intro>
        Spacer adds a fixed space, for example to keep one group further away
        than the gap of the stack. The yellow stripes are the spacer.
      </Intro>
      <Control label="Spacer size">
        <Toggles
          name="spacer"
          value={height}
          onChange={setHeight}
          options={SPACING_OPTIONS}
        />
      </Control>
      <div className={cx(styles.stage, styles.stageCompact)}>
        <Stack horizontal spacing="xs" alignItems="center">
          <Tile index={0} />
          <Tile index={1} />
          <div className={styles.spacerMark}>
            <Spacer horizontal height={height} />
          </div>
          <Tile index={2} />
          <Tile index={3} />
        </Stack>
      </div>
      <CodeBlock
        code={`<Stack horizontal spacing="xs">
  <Tile /> <Tile />
  <Spacer horizontal height="${height}" />
  <Tile /> <Tile />
</Stack>`}
      />
    </Stack>
  );
}
