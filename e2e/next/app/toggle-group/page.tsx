'use client';

import {
  convertToDarkTheme,
  createTheme,
  Radio,
  RadioGroup,
  Stack,
  ThemeScope,
} from '@devmoods/ui';

const noop = () => {};

// Matches the light Game Boy theme palette, converted automatically to dark
// mode without a hand-designed dark override.
const gameboyAutoDark = convertToDarkTheme(
  createTheme({
    id: 'gameboy-auto-dark-test',
    colors: {
      base: '#26292e',
      baseText: '#eef2d0',
      surface: '#cee0a4',
      primaryText: '#0f380f',
      primary: '#82193c',
      onPrimary: '#ffffff',
      secondary: '#306230',
    },
    borderRadius: {
      s: '0px',
      m: '0px',
    },
  }),
);

export default function Page() {
  return (
    <div style={{ padding: 16 }}>
      <Stack spacing="l">
        <RadioGroup
          id="long-words"
          as={Stack}
          horizontal
          variant="toggleGroup"
          name="long-words"
          aria-label="Long units"
          value="long"
          onChange={noop}
        >
          <Radio value="long">
            Kilometers and meters (international distance measurement)
          </Radio>
          <Radio value="short">Miles</Radio>
        </RadioGroup>

        <RadioGroup
          id="unbroken-word"
          as={Stack}
          horizontal
          variant="toggleGroup"
          name="unbroken-word"
          aria-label="Unbroken option"
          value="unbroken"
          onChange={noop}
        >
          <Radio value="unbroken">
            Kilometersandmetersinternationaldistancemeasurement1234567890
          </Radio>
          <Radio value="short">Miles</Radio>
        </RadioGroup>

        <ThemeScope
          theme={gameboyAutoDark}
          style={{
            background: 'var(--colors-surface)',
            color: 'var(--colors-primary-text)',
            padding: 16,
          }}
        >
          <RadioGroup
            id="gameboy-auto-dark"
            as={Stack}
            horizontal
            variant="toggleGroup"
            name="gameboy-units"
            aria-label="Game Boy units"
            value="km"
            onChange={noop}
          >
            <Radio value="km">km</Radio>
            <Radio value="miles">miles</Radio>
          </RadioGroup>
        </ThemeScope>
      </Stack>
    </div>
  );
}
