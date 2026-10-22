'use client';

import { DarkModeSwitch, Stack, useStorageState } from '@devmoods/ui';

// The tests save values in localStorage before the page loads (#19).
export default function Page() {
  const [count, setCount] = useStorageState('ssr-count', 0);
  return (
    <Stack padding="m" spacing="m">
      <p id="count">{count}</p>
      <button type="button" onClick={() => setCount((c) => c + 1)}>
        +1
      </button>
      <DarkModeSwitch />
    </Stack>
  );
}
