import { Stack } from './Layout';

export const category = 'layout';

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
