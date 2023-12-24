import { Stack } from './Layout';
import { Panel } from './Panel';

export const category = 'layout';

export function Basic() {
  return (
    <Stack>
      <Panel elevation="0">Hello</Panel>
      <Panel elevation="1">Hello</Panel>
      <Panel elevation="2">Hello</Panel>

      <Stack horizontal>
        <Panel>Hello</Panel>
        <Panel>Hello</Panel>
      </Stack>
    </Stack>
  );
}
