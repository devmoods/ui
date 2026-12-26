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

  act(() => {
    vi.advanceTimersByTime(1000);
  });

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

test('a new value does not claim it was copied', async () => {
  setClipboard({ writeText: vi.fn(async () => {}) });
  const { result, rerender } = renderHook((text) => useCopyableText(text), {
    initialProps: 'first',
  });
  await act(() => result.current.onCopy());

  rerender('second');

  expect(result.current.isCopied).toBe(false);
});

test('a late clipboard failure cannot overwrite a copy from another button', async () => {
  let reject!: (error: Error) => void;
  const pending = new Promise<void>((_, fail) => {
    reject = fail;
  });
  setClipboard({
    writeText: vi.fn(async () => {}).mockReturnValueOnce(pending),
  });
  const first = renderHook(() => useCopyableText('first')).result;
  const second = renderHook(() => useCopyableText('second')).result;

  const copy = first.current.onCopy();
  await act(() => second.current.onCopy());
  await act(async () => {
    reject(new Error('Blocked'));
    await copy;
  });

  expect(document.execCommand).not.toHaveBeenCalled();
  expect(await copy).toBe(false);
  expect(first.current.isCopied).toBe(false);
  expect(second.current.isCopied).toBe(true);
});

test('a late failure cannot copy old text over a newer copy', async () => {
  let reject!: (error: Error) => void;
  const old = new Promise<void>((_, fail) => {
    reject = fail;
  });
  setClipboard({ writeText: vi.fn(async () => {}).mockReturnValueOnce(old) });
  const { result, rerender } = renderHook((text) => useCopyableText(text), {
    initialProps: 'first',
  });

  const first = result.current.onCopy();

  rerender('second');
  await act(() => result.current.onCopy());
  await act(async () => {
    reject(new Error('Denied'));
    await first;
  });

  expect(document.execCommand).not.toHaveBeenCalled();
  expect(await first).toBe(false);
  expect(result.current.isCopied).toBe(true);
});

test('a copy that fails after unmount does not focus a fallback field', async () => {
  let reject!: (error: Error) => void;
  const pending = new Promise<void>((_, fail) => {
    reject = fail;
  });
  setClipboard({ writeText: () => pending });
  const { result, unmount } = renderHook(() => useCopyableText('link'));

  const copy = result.current.onCopy();

  unmount();
  reject(new Error('Denied'));

  expect(await copy).toBe(false);
  expect(document.execCommand).not.toHaveBeenCalled();
});

test('a late success does not hide a newer failure', async () => {
  let resolve!: () => void;
  const old = new Promise<void>((done) => {
    resolve = done;
  });
  const writeText = vi
    .fn()
    .mockReturnValueOnce(old)
    .mockRejectedValue(new Error('Denied'));
  setClipboard({ writeText });
  document.execCommand = vi.fn(() => false);
  const { result } = renderHook(() => useCopyableText('test'));

  const first = result.current.onCopy();

  await act(() => result.current.onCopy());
  await act(async () => {
    resolve();
    await first;
  });

  expect(await first).toBe(true);
  expect(result.current.isCopied).toBe(false);
});

test('shows copied for the full time again after a second copy', async () => {
  setClipboard({ writeText: vi.fn(async () => {}) });
  const { result } = renderHook(() => useCopyableText('test'));

  await act(() => result.current.onCopy());
  act(() => {
    vi.advanceTimersByTime(800);
  });
  await act(() => result.current.onCopy());

  // 400ms after the second copy, 1200ms after the first.
  act(() => {
    vi.advanceTimersByTime(400);
  });

  expect(result.current.isCopied).toBe(true);

  act(() => {
    vi.advanceTimersByTime(600);
  });

  expect(result.current.isCopied).toBe(false);
});

test('hides copied at once when a second copy fails', async () => {
  const writeText = vi.fn(async () => {});
  setClipboard({ writeText });
  const { result } = renderHook(() => useCopyableText('test'));

  await act(() => result.current.onCopy());

  expect(result.current.isCopied).toBe(true);

  writeText.mockRejectedValueOnce(new Error('Not allowed'));
  document.execCommand = vi.fn(() => false);
  await act(() => result.current.onCopy());

  expect(result.current.isCopied).toBe(false);
});

test('fallback copy restores focus and mounts textarea inside an open dialog', async () => {
  setClipboard(undefined);
  const dialog = document.createElement('dialog');
  dialog.setAttribute('open', '');
  const button = document.createElement('button');
  dialog.appendChild(button);
  document.body.appendChild(dialog);
  button.focus();

  let textareaParent: Element | null = null;
  document.execCommand = vi.fn(() => {
    textareaParent = document.querySelector('textarea')?.parentElement ?? null;
    return true;
  });

  const { result } = renderHook(() => useCopyableText('secret'));
  await act(() => result.current.onCopy());

  expect(textareaParent).toBe(dialog);
  expect(document.activeElement).toBe(button);

  dialog.remove();
});

test('restores focus to a button adopted from another window', async () => {
  setClipboard(undefined);
  const frame = document.body.appendChild(document.createElement('iframe'));
  const button = document.body.appendChild(
    frame.contentDocument!.createElement('button'),
  );
  try {
    button.focus();
    document.execCommand = vi.fn(() => {
      document.querySelector('textarea')!.focus();
      return true;
    });
    const { result } = renderHook(() => useCopyableText('test'));
    await act(async () => {
      await result.current.onCopy();
    });

    expect(document.activeElement).toBe(button);
  } finally {
    button.remove();
    frame.remove();
  }
});
