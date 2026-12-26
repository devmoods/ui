import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createPortal } from 'react-dom';

import { Modal } from './Modal';
import { portalRootOf, usePopupEscape } from './usePortalRoot';

test('a trigger moved to a different native dialog uses its new portal', () => {
  const first = document.createElement('dialog');
  const second = document.createElement('dialog');
  const button = document.createElement('button');
  first.append(button);

  expect(portalRootOf(button, first).root).toBe(first);

  second.append(button);

  expect(portalRootOf(button, first).root).toBe(second);
});

test('a modal mounted directly in a shadow root opens on the page', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  try {
    const root = host.attachShadow({ mode: 'open' });
    render(createPortal(<Modal title="Project" />, root));

    expect(
      await screen.findByRole('dialog', { name: 'Project' }),
    ).toBeVisible();
  } finally {
    host.remove();
  }
});

test('a popup receiving React keyboard events leaves composing Escape to the input method', async () => {
  const user = userEvent.setup();
  const { result } = renderHook(usePopupEscape);
  const close = vi.fn();
  render(
    <input
      aria-label="Filter"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && result.current.hideOnEscape(event)) {
          close();
        }
      }}
    />,
  );
  const input = screen.getByRole('textbox');
  await user.click(input);
  fireEvent.keyDown(input, { key: 'Escape', isComposing: true });
  fireEvent.keyDown(input, { key: 'Escape', keyCode: 229 });

  expect(close).not.toHaveBeenCalled();

  await user.keyboard('{Escape}');

  expect(close).toHaveBeenCalledOnce();
});

test('usePopupEscape cancels earlier timers and cleans up on unmount', () => {
  const callbacks: (() => void)[] = [];
  const cleared: unknown[] = [];
  let nextId = 1;
  const setSpy = vi
    .spyOn(globalThis, 'setTimeout')
    .mockImplementation((fn: TimerHandler) => {
      callbacks.push(fn as () => void);
      return nextId++ as unknown as ReturnType<typeof setTimeout>;
    });
  const clearSpy = vi
    .spyOn(globalThis, 'clearTimeout')
    .mockImplementation((id) => {
      cleared.push(id);
    });
  try {
    const { result, unmount } = renderHook(usePopupEscape);
    const first = new KeyboardEvent('keydown', {
      key: 'Escape',
      cancelable: true,
    });
    const second = new KeyboardEvent('keydown', {
      key: 'Escape',
      cancelable: true,
    });

    result.current.hideOnEscape(first);
    result.current.hideOnEscape(second);

    // Even if the first timer callback runs late, it must not clear `second`.
    callbacks[0]();
    result.current.onOpenChange(false);

    expect(second.defaultPrevented).toBe(true);
    expect(cleared).toContain(1);

    unmount();

    expect(cleared).toContain(2);
  } finally {
    setSpy.mockRestore();
    clearSpy.mockRestore();
  }
});
