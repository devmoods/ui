import { renderHook } from '@testing-library/react';

import { useMedia } from './useMedia';

test('useMedia', () => {
  const { result } = renderHook(() =>
    useMedia(['(min-width: 0px)', '(min-width: 300px)', '(min-width: 600px)']),
  );

  expect(result.current).toEqual([false, false, false]);
});
