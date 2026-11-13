// These tests cover the execCommand fallback, which is deprecated on purpose.
// oxlint-disable typescript/no-deprecated
import { act, renderHook } from '@testing-library/react';

import { useCopyableText } from './useCopyableText';

const originalClipboard = Object.getOwnPropertyDescriptor(
  navigator,
  'clipboard',
);

function setClipboard(clipboard: unknown) {
  Object.defineProperty(navigator, 'clipboard', {
    value: clipboard,
    configurable: true,
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  document.execCommand = vi.fn(() => true);
});

afterEach(() => {
  vi.useRealTimers();
  if (originalClipboard) {
    Object.defineProperty(navigator, 'clipboard', originalClipboard);
  }
});

test('copies with the clipboard API and shows copied for a moment', async () => {
  const writeText = vi.fn(async () => {});
  setClipboard({ writeText });
  const { result } = renderHook(() => useCopyableText('test'));
  expect(result.current.isCopied).toBe(false);

  await act(() => result.current.onCopy());

  expect(writeText).toHaveBeenCalledWith('test');
  expect(result.current.isCopied).toBe(true);

  act(() => vi.advanceTimersByTime(1000));
  expect(result.current.isCopied).toBe(false);
});

test.each([
  ['missing', undefined],
  [
    'blocked',
    {
      writeText: async () => {
        throw new Error('Not allowed');
      },
    },
  ],
])(
  'falls back to the copy command when the clipboard API is %s',
  async (_, clipboard) => {
    setClipboard(clipboard);
    const { result } = renderHook(() => useCopyableText('test'));

    await act(() => result.current.onCopy());

    expect(document.execCommand).toHaveBeenCalledWith('copy');
    expect(result.current.isCopied).toBe(true);
    // The helper textarea is removed again.
    expect(document.querySelector('textarea')).toBeNull();
  },
);

test.each([
  ['returns false', () => false],
  [
    'throws',
    () => {
      throw new Error('Not supported');
    },
  ],
])('does not show copied when the copy command %s', async (_, execCommand) => {
  setClipboard(undefined);
  document.execCommand = vi.fn(execCommand);
  const { result } = renderHook(() => useCopyableText('test'));

  let copied: boolean | undefined;
  await act(async () => {
    copied = await result.current.onCopy();
  });

  expect(copied).toBe(false);
  expect(result.current.isCopied).toBe(false);
});
