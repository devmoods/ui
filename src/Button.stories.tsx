import { startTransition, useOptimistic } from 'react';
import {
  HiArrowRight,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiPlus,
} from 'react-icons/hi2';
import { IoIosTrash } from 'react-icons/io';

import { Button, type ButtonSize } from './Button';
import { Stack } from './Layout';
import { Radio, RadioGroup, useRadioGroupState } from './RadioGroup';

export function Basic() {
  const size = useRadioGroupState();

  const [isPending, setIsPending] = useOptimistic(false);

  const onClick = () => {
    startTransition(async () => {
      setIsPending(true);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    });
  };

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
          isPending={isPending}
          onClick={onClick}
        >
          Danger
          <IoIosTrash />
        </Button>
        <Button
          variant="outlined"
          intent="danger"
          size={size.value as ButtonSize}
          isPending={isPending}
          onClick={onClick}
        >
          Danger
          <IoIosTrash />
        </Button>
        <Button
          variant="text"
          intent="danger"
          size={size.value as ButtonSize}
          isPending={isPending}
          onClick={onClick}
        >
          Danger
          <IoIosTrash />
        </Button>
      </Stack>
      <Stack horizontal>
        <Button
          variant="contained"
          size={size.value as ButtonSize}
          isPending={isPending}
          onClick={onClick}
        >
          None
        </Button>
        <Button
          variant="outlined"
          size={size.value as ButtonSize}
          isPending={isPending}
          onClick={onClick}
        >
          None
        </Button>
        <Button
          variant="text"
          size={size.value as ButtonSize}
          isPending={isPending}
        >
          None
        </Button>
      </Stack>
    </Stack>
  );
}

/**
 * Icons. `startIcon` and `endIcon` go around the text. `icon` makes a square
 * button with only an icon: give it an `aria-label`. Its tap area is at
 * least 44px, also at size `s`.
 */
export function Icons() {
  const sizes: ButtonSize[] = ['s', 'm', 'l'];
  return (
    <Stack spacing="l">
      {sizes.map((size) => (
        <Stack key={size} horizontal wrap spacing="s" alignItems="center">
          <Button size={size} startIcon={<HiPlus />}>
            New invoice
          </Button>
          <Button size={size} variant="outlined" endIcon={<HiArrowRight />}>
            Next
          </Button>
          <Button size={size} icon={<HiPlus />} aria-label="Add" />
          <Button
            size={size}
            variant="outlined"
            icon={<HiOutlinePencilSquare />}
            aria-label="Edit"
          />
          <Button
            size={size}
            variant="text"
            intent="danger"
            icon={<HiOutlineTrash />}
            aria-label="Delete"
          />
        </Stack>
      ))}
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
