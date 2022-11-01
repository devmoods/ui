import * as React from 'react';
import { IoIosTrash } from 'react-icons/io/index.js';

import { Button } from './Button';
import { Stack } from './Layout';

export function Basic() {
  return (
    <Stack>
      <Stack horizontal>
        <Button variant="contained" intent="danger">
          Danger
          <IoIosTrash />
        </Button>
        <Button variant="outlined" intent="danger">
          Danger
          <IoIosTrash />
        </Button>
        <Button variant="text" intent="danger">
          Danger
          <IoIosTrash />
        </Button>
      </Stack>
      <Stack horizontal>
        <Button variant="contained">None</Button>
        <Button variant="outlined">None</Button>
        <Button variant="text">None</Button>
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
        background: 'black',
        color: 'white',
        textTransform: 'uppercase',
        fontWeight: 500
      }}
      className="dmk-padding-x-l"
    >
      Continue with Spotify
    </Button>
  );
}
