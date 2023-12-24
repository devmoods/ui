import { Divider } from './Divider';
import { Stack } from './Layout';

export const category = 'layout';

export function Horizontal() {
  return (
    <Stack>
      Hello
      <Divider horizontal />
      World
    </Stack>
  );
}

export function HorizontalWithTitle() {
  return (
    <Stack>
      Hello
      <Divider horizontal title="Or sign up" />
      World
    </Stack>
  );
}

export function Vertical() {
  return (
    <Stack horizontal>
      Hello
      <Divider />
      World
    </Stack>
  );
}
