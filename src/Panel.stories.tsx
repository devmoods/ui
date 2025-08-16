import { Stack } from './Layout';
import { Panel } from './Panel';

export const category = 'layout';

export function Basic() {
  return (
    <Stack>
      <Panel elevation="0">Hello</Panel>
      <Panel elevation="1">Hello</Panel>

      <div
        style={{ background: 'var(--colors-gray-10)' }}
        className="dmk-padding-l"
      >
        <Panel elevation="2" transparent>
          Hello
        </Panel>
      </div>

      <Stack horizontal>
        <Panel>Hello</Panel>
        <Panel>Hello</Panel>
      </Stack>
    </Stack>
  );
}
