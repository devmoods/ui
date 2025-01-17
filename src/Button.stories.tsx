import { IoIosTrash } from 'react-icons/io';

import { Button, type ButtonSize } from './Button';
import { Stack } from './Layout';
import { Radio, RadioGroup, useRadioGroupState } from './RadioGroup';
import { Switch, useSwitchState } from './Switch';

export function Basic() {
  const size = useRadioGroupState();
  const isPending = useSwitchState();
  return (
    <Stack>
      <div style={{ width: 120 }}>
        <RadioGroup {...size} as={Stack} horizontal variant="toggleGroup">
          <Radio value="s">s</Radio>
          <Radio value="m">m</Radio>
          <Radio value="l">l</Radio>
        </RadioGroup>
      </div>
      <Switch {...isPending}>
        <code>isPending</code>
      </Switch>
      <Stack horizontal>
        <Button
          variant="contained"
          intent="danger"
          size={size.value as ButtonSize}
          isPending={isPending.checked}
        >
          Danger
          <IoIosTrash />
        </Button>
        <Button
          variant="outlined"
          intent="danger"
          size={size.value as ButtonSize}
          isPending={isPending.checked}
        >
          Danger
          <IoIosTrash />
        </Button>
        <Button
          variant="text"
          intent="danger"
          size={size.value as ButtonSize}
          isPending={isPending.checked}
        >
          Danger
          <IoIosTrash />
        </Button>
      </Stack>
      <Stack horizontal>
        <Button
          variant="contained"
          size={size.value as ButtonSize}
          isPending={isPending.checked}
        >
          None
        </Button>
        <Button
          variant="outlined"
          size={size.value as ButtonSize}
          isPending={isPending.checked}
        >
          None
        </Button>
        <Button
          variant="text"
          size={size.value as ButtonSize}
          isPending={isPending.checked}
        >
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
        ['--Button-color' as string]: 'var(--colors-gray-90)',
        ['--Button-hoverColor' as string]: 'var(--colors-gray-70)',
        ['--Button-activeColor' as string]: 'var(--colors-gray-60)',
        color: 'var(--colors-white)',
        textTransform: 'uppercase',
        fontWeight: 600,
      }}
      className="dmk-padding-x-l"
    >
      Continue with Spotify
    </Button>
  );
}
