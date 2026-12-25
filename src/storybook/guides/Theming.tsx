import { useMemo, useState } from 'react';
import { Link } from 'react-router';

import { Signup } from './examples/Signup';
import { Tip } from './examples/Tip';
import tipSource from './examples/Tip.tsx?raw';
import { ComponentLink, Demo, Example, Points, Prose, Section } from './Guide';

import { DarkModeSwitch } from '../../DarkModeSwitch';
import { Panel } from '../../Panel';
import { convertToDarkTheme, createTheme } from '../../theme';
import { ThemeScope } from '../../ThemeScope';
import { Control, Playground, Toggles } from '../Playground';

const colors = [
  ['#7c3aed', 'Purple'],
  ['#0f766e', 'Teal'],
  ['#c2410c', 'Orange'],
] as const;

const corners = {
  square: { field: '0px', box: '0px' },
  soft: { field: '6px', box: '10px' },
  round: { field: '22px', box: '22px' },
};

function ThemeMaker() {
  const [primary, setPrimary] = useState<string>(colors[0][0]);
  const [corner, setCorner] = useState<keyof typeof corners>('soft');
  const [mode, setMode] = useState<'light' | 'dark'>('light');
  const { field, box } = corners[corner];

  const theme = useMemo(() => {
    const light = createTheme({
      colors: { primary, formsBorderRadius: field },
      borderRadius: { m: box },
    });
    return mode === 'dark' ? convertToDarkTheme(light) : light;
  }, [primary, field, box, mode]);

  const code = `import { createTheme } from '@devmoods/ui';

export const theme = createTheme({
  colors: {
    primary: '${primary}',
    formsBorderRadius: '${field}', // fields and buttons
  },
  borderRadius: { m: '${box}' }, // cards and panels
});`;

  return (
    <Playground
      code={code}
      controls={
        <>
          <Control label="Primary color">
            <Toggles
              name="guide-primary"
              value={primary}
              onChange={setPrimary}
              options={colors}
            />
          </Control>
          <Control label="Corners">
            <Toggles
              name="guide-corners"
              value={corner}
              onChange={setCorner}
              options={[
                ['square', 'Square'],
                ['soft', 'Soft'],
                ['round', 'Round'],
              ]}
            />
          </Control>
          <Control label="Mode">
            <Toggles
              name="guide-mode"
              value={mode}
              onChange={setMode}
              options={[
                ['light', 'Light'],
                ['dark', 'Dark'],
              ]}
            />
          </Control>
        </>
      }
    >
      <ThemeScope theme={theme}>
        <Panel>
          <Signup />
        </Panel>
      </ThemeScope>
    </Playground>
  );
}

export function Content() {
  return (
    <>
      <Section title="Start with a color">
        <Prose>
          <code>createTheme</code> takes only what you want to change. The rest
          gets a good default. Give the theme to <code>ThemeProvider</code>.
        </Prose>
        <ThemeMaker />
        <Prose>
          Set your fonts with <code>fonts.base</code> and{' '}
          <code>fonts.heading</code>, and load the font files yourself.
        </Prose>
      </Section>

      <Section title="Use the theme in your own CSS">
        <Prose>
          Every value in the theme is a CSS variable. Use them and not fixed
          colors, and your own parts follow the theme and dark mode too.
        </Prose>
        <Example file="Tip.tsx" source={tipSource}>
          <Tip>Change the theme at the top of the page and look here.</Tip>
        </Example>
        <Points>
          <li>
            Backgrounds: <code>--colors-surface</code>
          </li>
          <li>
            Text: <code>--colors-primary-text</code>, and{' '}
            <code>--colors-gray-50</code> for what matters less
          </li>
          <li>
            Errors: <code>--colors-danger-text</code>
          </li>
          <li>
            Space and corners: <code>--spacing-m</code>,{' '}
            <code>--border-radius-m</code>
          </li>
        </Points>
        <Prose>
          See all the colors in <Link to="/components/theme">theme</Link>.
        </Prose>
      </Section>

      <Section title="Dark mode">
        <Prose>
          Set <code>allowDarkMode</code> on <code>ThemeProvider</code>, and a
          dark theme is made from yours. With{' '}
          <code>respectDefaultDarkMode</code> it follows the system until the
          user picks. <ComponentLink name="DarkModeSwitch" /> is the button for
          it. This one changes the whole site.
        </Prose>
        <Demo>
          <DarkModeSwitch />
        </Demo>
        <Prose>
          To design the dark theme yourself, pass it as <code>darkTheme</code>.
        </Prose>
      </Section>

      <Section title="More than one theme">
        <Points>
          <li>
            <ComponentLink name="ThemePicker" /> lets the user choose.
          </li>
          <li>
            <ComponentLink name="ThemeScope" /> gives one part of the page its
            own theme, like the form at the top of this guide.
          </li>
          <li>
            <Link to="/">Home</Link> has a gallery of themes made with{' '}
            <code>createTheme</code>.
          </li>
        </Points>
      </Section>
    </>
  );
}
