import { Panel, Switch, useSwitchState } from '.';

import { Stack } from './Layout';

export const category = 'layout';

const Box = ({ width = 100 }: { width?: number }) => {
  return (
    <div
      style={{
        width,
        height: 100,
        backgroundColor: 'var(--colors-red-20)',
        borderRadius: 'var(--border-radius-s)',
      }}
    />
  );
};

export const StackAPI = () => {
  const horizontal = useSwitchState(false);
  return (
    <Stack>
      <Panel>
        <Switch {...horizontal}>Horizontal</Switch>
      </Panel>
      <Stack horizontal={horizontal.checked}>
        <Box width={50} />
        <Box width={120} />
        <Box width={75} />
        <Box />
      </Stack>
    </Stack>
  );
};

export function Basic() {
  return (
    <Stack spacing="m" style={{ background: 'purple' }} paddingX="l">
      <div style={{ background: 'pink' }}>Hello World</div>
      <div style={{ background: 'pink' }}>Hello World</div>
      <div style={{ background: 'pink' }}>Hello World</div>
      <Stack horizontal spacing="xxl">
        <div style={{ background: 'green' }}>Hello</div>
        <div style={{ background: 'green' }}>World</div>
        <div style={{ background: 'green' }}>Hello</div>
        <Stack horizontal spacing="m" wrap>
          <div style={{ background: 'yellow' }}>World</div>
          <div style={{ background: 'yellow' }}>Hello</div>
        </Stack>
      </Stack>
    </Stack>
  );
}
