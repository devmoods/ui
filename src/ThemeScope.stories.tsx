import styles from './ThemeScope.stories.module.scss';

import { useId, useState } from 'react';
import { HiOutlineCheck, HiOutlineSparkles } from 'react-icons/hi2';

import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Grid } from './Grid';
import { Input } from './Input';
import { Stack } from './Layout';
import { Money } from './Money';
import { Radio, RadioGroup } from './RadioGroup';
import { Stat } from './Stat';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { useThemeFonts } from './storybook/themeFonts';
import { themes, type ThemeKey } from './storybook/themes';
import { Switch } from './Switch';
import { convertToDarkTheme, createTheme } from './theme';
import { ThemeScope } from './ThemeScope';

const PLAYGROUND_THEMES = [
  ['fjord', 'Fjord'],
  ['retro-os', 'Retro OS'],
  ['tron-legacy', 'Tron'],
  ['wall-street', 'Wall Street'],
] as const satisfies readonly (readonly [ThemeKey, string])[];

type PlaygroundTheme = (typeof PLAYGROUND_THEMES)[number][0];

export function Playground() {
  const [themeKey, setThemeKey] = useState<PlaygroundTheme>('fjord');
  const [dark, setDark] = useState(false);
  const theme = dark ? convertToDarkTheme(themes[themeKey]) : themes[themeKey];

  const code = jsx(
    'ThemeScope',
    [
      dark ? 'theme={convertToDarkTheme(fjord)}' : 'theme={fjord}',
      'className="preview"',
    ],
    '<Input label="Email" />\n<Button>Subscribe</Button>',
  );

  return (
    <>
      <Intro>
        ThemeScope shows its children in another theme than the rest of the
        page. Use it to preview a theme before the user picks it, or to make one
        section stand out. Give it a theme from <code>createTheme</code>. The
        page theme still comes from <code>ThemeProvider</code>.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Theme">
              <Toggles
                name="theme"
                wrap
                value={themeKey}
                onChange={setThemeKey}
                options={PLAYGROUND_THEMES}
              />
            </Control>
            <Switch
              checked={dark}
              onChange={(e) => setDark(e.currentTarget.checked)}
            >
              Darken it with convertToDarkTheme
            </Switch>
          </>
        }
      >
        <ThemeScope theme={theme} className={styles.preview}>
          <Stack spacing="s">
            <h3 className="dmk-text-headline">Get the newsletter</h3>
            <Input label="Email" type="email" placeholder="ola@example.no" />
            <Stack horizontal wrap spacing="s">
              <Button>Subscribe</Button>
              <Button variant="outlined">Not now</Button>
            </Stack>
          </Stack>
        </ThemeScope>
      </PlaygroundLayout>
    </>
  );
}

const PICKER_THEMES: { key: ThemeKey; name: string }[] = [
  { key: 'default', name: 'Default' },
  { key: 'fjord', name: 'Fjord' },
  { key: 'editorial', name: 'Editorial' },
  { key: 'matcha', name: 'Matcha' },
  { key: 'noir', name: 'Noir' },
  { key: 'retro-os', name: 'Retro OS' },
];

/** A theme picker in the settings of a shop. Each choice shows a small preview in its own theme. The previews are `inert`, so their buttons are not in the tab order. */
export function ThemePreviews() {
  const titleId = useId();
  const [selected, setSelected] = useState<string>('fjord');

  // ThemeScope does not load fonts. This helper of the demo site does.
  useThemeFonts(PICKER_THEMES.map(({ key }) => key));

  return (
    <Stack spacing="s">
      <h3 id={titleId} className="dmk-text-headline">
        Theme for your shop
      </h3>
      <RadioGroup
        as={Grid}
        minItemWidth={150}
        name="shop-theme"
        aria-labelledby={titleId}
        value={selected}
        onChange={(e) => setSelected(e.currentTarget.value)}
      >
        {PICKER_THEMES.map(({ key, name }) => (
          <Radio key={key} value={key} className={styles.choice}>
            <span className={styles.choiceContent}>
              <ThemeScope theme={themes[key]} className={styles.mini} inert>
                <span className={styles.miniHeader}>Fjellbutikken</span>
                <Stack spacing="xs" padding="s">
                  <span className="dmk-text-semibold">Wool blanket</span>
                  <Money value={899} fractionDigits={0} />
                  <Button size="s">Buy</Button>
                </Stack>
              </ThemeScope>
              {name}
            </span>
          </Radio>
        ))}
      </RadioGroup>
    </Stack>
  );
}

// The theme you give to ThemeProvider. Make the dark band from it once,
// outside the component.
const appTheme = createTheme({});
const bandTheme = convertToDarkTheme(appTheme);

/** A dark band on a pricing page, made from the app theme with `convertToDarkTheme`. ThemeScope sets `color-scheme` from the theme, so scroll bars and native inputs inside are dark too. */
export function DarkSection() {
  const titleId = useId();

  return (
    <Stack spacing="l">
      <Grid minItemWidth={200}>
        <Card
          title="Free"
          description="One shared shopping list."
          actions={<Money value={0} fractionDigits={0} />}
        />
        <Card
          title="Family"
          description="Lists for up to six people."
          actions={
            <span>
              <Money value={49} fractionDigits={0} /> / month
            </span>
          }
        />
      </Grid>
      <ThemeScope
        as="section"
        theme={bandTheme}
        className={styles.band}
        aria-labelledby={titleId}
      >
        <Stack spacing="m">
          <div>
            <Badge pill>
              <span className="dmk-text-with-icon">
                <HiOutlineSparkles aria-hidden /> New
              </span>
            </Badge>
          </div>
          <h3 id={titleId} className="dmk-text-title2">
            Handleliste for shops
          </h3>
          <ul className={styles.features}>
            {[
              'Lists for the whole staff',
              'Order straight from the wholesaler',
              'Reports on what sells',
            ].map((feature) => (
              <li key={feature} className="dmk-text-with-icon">
                <HiOutlineCheck aria-hidden /> {feature}
              </li>
            ))}
          </ul>
          <Grid minItemWidth={140}>
            <Stat label="Shops using it" value="1 240" />
            <Stat label="Saved per week" value="3 h" />
          </Grid>
          <div>
            <Button size="l">Try it free for 30 days</Button>
          </div>
        </Stack>
      </ThemeScope>
    </Stack>
  );
}
