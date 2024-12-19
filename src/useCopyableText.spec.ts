import { act, renderHook, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { useCopyableText } from './useCopyableText';

test('useCopyableText', async () => {
  userEvent.setup();

  const { result } = renderHook(() => useCopyableText('test'));
  expect(result.current.isCopied).toBe(false);

  act(() => {
    result.current.onCopy();
  });
  expect(result.current.isCopied).toBe(true);
  await waitFor(
    () => {
      expect(result.current.isCopied).toBe(false);
    },
    { timeout: 2000 },
  );
});
