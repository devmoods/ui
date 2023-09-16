import * as React from 'react';
import { IoIosTrash } from 'react-icons/io/index.js';

import { Button, type ButtonSize } from './Button';
import { Stack } from './Layout';
import { Radio, RadioGroup, useRadioGroupState } from './RadioGroup';

export function Basic() {
  const size = useRadioGroupState();
  return (
    <Stack>
      <div style={{ width: 120 }}>
        <RadioGroup {...size} as={Stack} horizontal variant="toggleGroup">
          <Radio value="s">s</Radio>
          <Radio value="m">m</Radio>
          <Radio value="l">l</Radio>
        </RadioGroup>
      </div>
      <Stack horizontal>
        <Button
          variant="contained"
          intent="danger"
          size={size.value as ButtonSize}
        >
          Danger
          <IoIosTrash />
        </Button>
        <Button
          variant="outlined"
          intent="danger"
          size={size.value as ButtonSize}
        >
          Danger
          <IoIosTrash />
        </Button>
        <Button variant="text" intent="danger" size={size.value as ButtonSize}>
          Danger
          <IoIosTrash />
        </Button>
      </Stack>
      <Stack horizontal>
        <Button variant="contained" size={size.value as ButtonSize}>
          None
        </Button>
        <Button variant="outlined" size={size.value as ButtonSize}>
          None
        </Button>
        <Button variant="text" size={size.value as ButtonSize}>
          None
        </Button>
      </Stack>
    </Stack>
  );
}

export function Wizards() {
  return (
    <Stack horizontal spacing="s">
      <Button>Submit</Button>
      <Button variant="text">Go back</Button>
    </Stack>
  );
}

export function SocialLogin() {
  return (
    <Button
      style={{
        borderRadius: '99em',
        letterSpacing: 1,
        background: 'var(--colors-gray-90)',
        color: 'var(--colors-white)',
        textTransform: 'uppercase',
        fontWeight: 500,
      }}
      className="dmk-padding-x-l"
    >
      Continue with Spotify
    </Button>
  );
}
