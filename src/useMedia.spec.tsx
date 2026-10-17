import { act, renderHook } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';

import { useMedia } from './useMedia';

test('useMedia', () => {
  const { result } = renderHook(() =>
    useMedia(['(min-width: 0px)', '(min-width: 300px)', '(min-width: 600px)']),
  );

  expect(result.current).toEqual([false, false, false]);
});

test('useMedia hydrates server HTML without a mismatch', async () => {
  function Wide() {
    return (
      <output>{useMedia('(min-width: 600px)') ? 'wide' : 'narrow'}</output>
    );
  }

  // What a server, which has no screen, renders: as if the query matches.
  const container = document.createElement('div');
  container.innerHTML = '<output>wide</output>';

  const onRecoverableError = vi.fn();
  await act(async () => {
    hydrateRoot(container, <Wide />, { onRecoverableError });
  });

  expect(onRecoverableError).not.toHaveBeenCalled();
  // After hydration it shows the real value. matchMedia is mocked to false.
  expect(container.textContent).toBe('narrow');
});
