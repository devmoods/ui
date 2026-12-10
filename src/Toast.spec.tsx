import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { onTestFinished } from 'vitest';

import { Popover } from './Popover';
import { Toast, ToastProvider, useToast } from './Toast';
import { WithUndo } from './Toast.stories';

function renderToast(duration = 1000) {
  const onClose = vi.fn();
  const result = render(
    <Toast
      title="Saved"
      description="Your changes are saved"
      duration={duration}
      onClose={onClose}
    />,
  );
  const alert = screen.getByText('Saved');
  // The element with the swipe and pause handlers.
  const swipeArea = alert.closest('[style*="touch-action"]') as HTMLElement;
  // The element that fades out.
  const fader = swipeArea.parentElement!;
  return { onClose, swipeArea, fader, unmount: result.unmount };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setup() {
  // Testing Library waits on a real setTimeout after each user action, so
  // the fake clock must also move with real time.
  vi.useFakeTimers({ shouldAdvanceTime: true });
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

function ToastApp() {
  const toast = useToast();
  return (
    <>
      <button
        type="button"
        onClick={() =>
          toast({ title: `Toast ${Date.now()}`, description: 'Text' })
        }
      >
        Show
      </button>
      <button
        type="button"
        onClick={() =>
          toast({ title: 'Oops', description: 'Failed', intent: 'error' })
        }
      >
        Fail
      </button>
    </>
  );
}

function renderProvider() {
  return render(
    <ToastProvider>
      <ToastApp />
    </ToastProvider>,
  );
}

async function showToast(user: ReturnType<typeof setup>, name = 'Show') {
  await user.click(screen.getByRole('button', { name }));
}

test('<Toast /> fades out after default or custom duration, handles dropped transitions, and ignores premature transitionEnd', () => {
  // 1. Ignores premature transitionEnd and closes on transitionEnd after custom duration.
  const first = renderToast(1000);
  fireEvent.transitionEnd(first.fader);
  expect(first.onClose).not.toHaveBeenCalled();

  act(() => {
    vi.advanceTimersByTime(1000);
  });
  expect(first.fader.style.opacity).toBe('0');
  fireEvent.transitionEnd(first.fader);
  expect(first.onClose).toHaveBeenCalledTimes(1);
  first.unmount();

  // 2. Closes via fallback timer when transitionEnd is dropped, ignoring late transitionEnd.
  const second = renderToast(1000);
  act(() => {
    vi.advanceTimersByTime(1000);
  });
  expect(second.fader.style.pointerEvents).toBe('none');
  expect(second.onClose).not.toHaveBeenCalled();
  act(() => {
    vi.advanceTimersByTime(500);
  });
  expect(second.onClose).toHaveBeenCalledTimes(1);
  fireEvent.transitionEnd(second.fader);
  expect(second.onClose).toHaveBeenCalledTimes(1);
  second.unmount();

  // 3. Default duration is 10 seconds.
  render(<Toast title="Saved" description="Done" onClose={() => {}} />);
  const defaultFader = screen
    .getByText('Saved')
    .closest('[style*="touch-action"]')!.parentElement as HTMLElement;
  act(() => {
    vi.advanceTimersByTime(9999);
  });
  expect(defaultFader.style.opacity).toBe('1');
  act(() => {
    vi.advanceTimersByTime(1);
  });
  expect(defaultFader.style.opacity).toBe('0');
});

test('<Toast /> closes via close button, action button, or manual close with duration={Infinity}', async () => {
  const user = setup();

  // 1. Close button.
  const first = renderToast();
  await user.click(screen.getByRole('button', { name: 'Close' }));
  expect(first.fader.style.opacity).toBe('0');
  fireEvent.transitionEnd(first.fader);
  expect(first.onClose).toHaveBeenCalledTimes(1);
  first.unmount();

  // 2. duration={Infinity} stays until manually closed.
  const second = renderToast(Infinity);
  act(() => {
    vi.advanceTimersByTime(2 ** 32);
  });
  expect(second.fader.style.opacity).toBe('1');
  await user.click(screen.getByRole('button', { name: 'Close' }));
  expect(second.fader.style.opacity).toBe('0');
  fireEvent.transitionEnd(second.fader);
  expect(second.onClose).toHaveBeenCalledTimes(1);
  second.unmount();

  // 3. Action button runs its handler and closes.
  const onClose = vi.fn();
  const onUndo = vi.fn();
  render(
    <Toast
      title="Item removed"
      description="Milk"
      action={{ label: 'Undo', onClick: onUndo }}
      onClose={onClose}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Undo' }));
  expect(onUndo).toHaveBeenCalledTimes(1);
  const fader = screen
    .getByText('Item removed')
    .closest('[style*="touch-action"]')!.parentElement!;
  expect(fader.style.opacity).toBe('0');
  fireEvent.transitionEnd(fader);
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('<Toast /> stays open while hovered, pressed, or focused', () => {
  const interactions = [
    ['hovered', 'mouseEnter', 'mouseLeave'],
    ['pressed', 'pointerDown', 'pointerUp'],
    ['pressed and cancelled', 'pointerDown', 'pointerCancel'],
    ['focused', 'focus', 'blur'],
  ] as const;

  for (const [label, start, end] of interactions) {
    const { swipeArea, fader, unmount } = renderToast();

    fireEvent[start](swipeArea, { pointerId: 1, isPrimary: true });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(fader.style.opacity, `while ${label}`).toBe('1');

    fireEvent[end](swipeArea, { pointerId: 1 });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(fader.style.opacity, `after ${label}`).toBe('0');
    unmount();
  }
});

test('<Toast /> tracks multi-pointer releases, outside releases with stopPropagation, and cleans up on unmount', () => {
  // 1. Secondary pointer up/cancel does not unpause while primary pointer is down.
  for (const end of ['pointerUp', 'pointerCancel'] as const) {
    const { swipeArea, fader, unmount } = renderToast();
    fireEvent.pointerDown(swipeArea, { pointerId: 1, isPrimary: true });
    fireEvent.pointerDown(swipeArea, { pointerId: 2, isPrimary: false });
    fireEvent[end](swipeArea, { pointerId: 2 });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(fader.style.opacity, `secondary ${end}`).toBe('1');

    fireEvent[end](swipeArea, { pointerId: 1 });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(fader.style.opacity, `primary ${end}`).toBe('0');
    unmount();
  }

  // 2. Release/cancel outside the toast unpauses; unrelated pointer outside does not.
  for (const end of ['pointerUp', 'pointerCancel'] as const) {
    const { swipeArea, fader, unmount } = renderToast();
    fireEvent.pointerDown(swipeArea, { pointerId: 1, isPrimary: true });
    fireEvent[end](document.body, { pointerId: 2 });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(fader.style.opacity, `other pointer outside ${end}`).toBe('1');

    fireEvent[end](document.body, { pointerId: 1 });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(fader.style.opacity, `primary outside ${end}`).toBe('0');
    unmount();
  }

  // 3. Sees release outside even when page calls stopPropagation().
  {
    const { swipeArea, fader, unmount } = renderToast();
    const outside = document.createElement('div');
    document.body.append(outside);
    onTestFinished(() => outside.remove());
    outside.addEventListener('pointerup', (e) => e.stopPropagation());

    fireEvent.pointerDown(swipeArea, { pointerId: 1, isPrimary: true });
    fireEvent.pointerUp(outside, { pointerId: 1 });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(fader.style.opacity).toBe('0');
    unmount();
  }

  // 4. Unmounting while pressed removes window capture listeners.
  const removeListener = vi.spyOn(window, 'removeEventListener');
  const { swipeArea } = renderToast();
  fireEvent.pointerDown(swipeArea, { pointerId: 1, isPrimary: true });
  cleanup();

  expect(removeListener).toHaveBeenCalledWith(
    'pointerup',
    expect.any(Function),
    true,
  );
  expect(removeListener).toHaveBeenCalledWith(
    'pointercancel',
    expect.any(Function),
    true,
  );
});

test('<Toast /> can be swiped away with its shadow on the swiped element', () => {
  const { onClose, swipeArea, fader } = renderToast();

  // Some themes draw the border with the shadow, so it must be on the element that follows the finger.
  expect(swipeArea.style.boxShadow).not.toBe('');
  expect(fader.style.boxShadow).toBe('');

  fireEvent.pointerDown(swipeArea, {
    pointerId: 1,
    isPrimary: true,
    clientX: 100,
    clientY: 100,
  });
  fireEvent.pointerMove(swipeArea, {
    pointerId: 1,
    clientX: 250,
    clientY: 100,
  });
  expect(swipeArea.style.transform).toBe('translateX(150px)');

  fireEvent.pointerUp(swipeArea, { pointerId: 1 });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('<ToastProvider /> shows toasts in a live region, caps at five, removes closed ones, and handles same-ms collisions', async () => {
  const user = setup();
  const first = renderProvider();

  await showToast(user, 'Fail');
  const alert = screen.getByRole('alert');
  expect(alert).toHaveTextContent('Oops');
  expect(alert.closest('[aria-live]')).toHaveAttribute('aria-live', 'polite');

  for (let i = 0; i < 7; i++) {
    await showToast(user);
  }
  expect(screen.getAllByText(/^Toast/)).toHaveLength(5);
  first.unmount();

  // Closing a toast removes only that toast, even when two are added in the same millisecond.
  vi.spyOn(Date, 'now').mockReturnValue(Date.now());
  renderProvider();
  await showToast(user);
  await showToast(user, 'Fail');
  act(() => {
    vi.advanceTimersByTime(20);
  });

  const fader = screen.getByText('Oops').closest('[style*="touch-action"]')!
    .parentElement as HTMLElement;
  await user.click(screen.getAllByRole('button', { name: 'Close' })[1]);
  fireEvent.transitionEnd(fader);

  expect(screen.queryByText('Oops')).not.toBeInTheDocument();
  expect(screen.getByText(/^Toast/)).toBeInTheDocument();
});

test('<ToastProvider /> stacks toasts, handles extra option fields, and lets clicks through fading toasts', async () => {
  const user = setup();
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    height: 50,
  } as DOMRect);

  const first = renderProvider();
  await showToast(user);
  await showToast(user);
  await showToast(user);
  act(() => {
    vi.advanceTimersByTime(20);
  });

  const wrappers = screen
    .getAllByText(/^Toast/)
    .map((title) => title.closest('[style*="translateY"]') as HTMLElement);
  expect(wrappers.map((wrapper) => wrapper.style.transform)).toEqual([
    'translateY(0px)',
    'translateY(58px)',
    'translateY(116px)',
  ]);
  first.unmount();

  // Stacks toasts even when option objects include extra fields like toastId.
  function ExtraFieldsApp() {
    const toast = useToast();
    return (
      <button
        type="button"
        onClick={() => {
          const options = { title: 'First', description: '', toastId: 99 };
          toast(options);
          toast({ title: 'Second', description: '' });
        }}
      >
        Show two
      </button>
    );
  }
  const second = render(
    <ToastProvider>
      <ExtraFieldsApp />
    </ToastProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'Show two' }));
  const secondWrapper = screen
    .getByText('Second')
    .closest('[style*="translateY"]') as HTMLElement;
  expect(secondWrapper.style.transform).toBe('translateY(58px)');
  second.unmount();

  // Only the toast itself takes clicks, and fading out disables pointer events.
  renderProvider();
  await showToast(user, 'Fail');
  const fader = screen.getByRole('alert').closest('[style*="opacity:"]')!;
  for (
    let element = fader.parentElement;
    element && !element.hasAttribute('data-dmk-toasts');
    element = element.parentElement
  ) {
    expect(element.style.pointerEvents).toBe('');
  }
  expect(fader).toHaveStyle({ pointerEvents: 'auto' });

  await user.click(screen.getByRole('button', { name: /close/i }));
  expect(fader).toHaveStyle({ pointerEvents: 'none' });
});

test('<ToastProvider /> measures a toast once and repositions toasts below on resize', async () => {
  const user = setup();
  const measure = vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockReturnValue({ height: 50 } as DOMRect);

  const first = renderProvider();
  await showToast(user);
  // Let some real animation frames pass; the fake clock does not run them.
  await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
  expect(measure).toHaveBeenCalledTimes(1);
  first.unmount();

  const observers: {
    callback: () => void;
    targets: Element[];
    disconnect: ReturnType<typeof vi.fn>;
  }[] = [];
  const OldResizeObserver = globalThis.ResizeObserver;
  onTestFinished(() => {
    vi.stubGlobal('ResizeObserver', OldResizeObserver);
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      targets: Element[] = [];
      disconnect = vi.fn();
      observe = vi.fn((target: Element) => this.targets.push(target));
      unobserve = vi.fn();
      constructor(public callback: () => void) {
        observers.push(this);
      }
    },
  );
  measure.mockReturnValue({ height: 50 } as DOMRect);
  renderProvider();

  await showToast(user);
  await showToast(user, 'Fail');
  const firstWrapper = screen
    .getByText(/^Toast/)
    .closest('[style*="translateY"]') as HTMLElement;
  const secondWrapper = screen
    .getByText('Oops')
    .closest('[style*="translateY"]') as HTMLElement;
  expect(secondWrapper.style.transform).toBe('translateY(58px)');

  const firstObserver = observers.find((observer) =>
    observer.targets.includes(firstWrapper.firstElementChild!),
  )!;
  measure.mockReturnValue({ height: 80 } as DOMRect);
  act(() => firstObserver.callback());
  expect(secondWrapper.style.transform).toBe('translateY(88px)');

  // Closing the first toast disconnects its observer and shifts the second up.
  await user.click(screen.getAllByRole('button', { name: 'Close' })[0]);
  const fader = screen.getByText(/^Toast/).closest('[style*="touch-action"]')!
    .parentElement as HTMLElement;
  fireEvent.transitionEnd(fader);
  expect(firstObserver.disconnect).toHaveBeenCalled();
  expect(
    observers.filter((observer) => !observer.disconnect.mock.calls.length),
  ).toHaveLength(1);
  expect(secondWrapper.style.transform).toBe('translateY(0px)');
});

test('useToast throws outside <ToastProvider />, and WithUndo cleans up on unmount', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  function MissingProvider() {
    useToast();
    return null;
  }
  expect(() => render(<MissingProvider />)).toThrow(/<ToastProvider>/);

  const user = setup();
  const { rerender } = render(
    <ToastProvider>
      <WithUndo />
    </ToastProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'Remove Milk' }));
  expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();

  rerender(<ToastProvider>{null}</ToastProvider>);
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
});

describe('<ToastProvider /> with a native modal <dialog>', () => {
  // jsdom knows no :modal and no popovers. A <dialog> with data-modal is
  // modal here.
  beforeEach(() => {
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
      this: Element,
      selector: string,
    ) {
      if (selector === 'dialog:modal') {
        return (
          this instanceof HTMLDialogElement &&
          this.open &&
          this.hasAttribute('data-modal')
        );
      }
      return matches.call(this, selector);
    });
    HTMLElement.prototype.showPopover = vi.fn();
    HTMLElement.prototype.hidePopover = vi.fn();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    delete (HTMLElement.prototype as Partial<HTMLElement>).showPopover;
    delete (HTMLElement.prototype as Partial<HTMLElement>).hidePopover;
  });

  function ShowToast({ label }: { label: string }) {
    const toast = useToast();
    return (
      <button
        type="button"
        onClick={() =>
          toast({ title: label, description: 'Saved.', duration: Infinity })
        }
      >
        {label}
      </button>
    );
  }

  const region = () =>
    document.querySelector<HTMLElement>('[data-dmk-toasts]')!;

  test('moves live region into open modal dialog, stays on top, and recovers on close or removal', async () => {
    const user = setup();
    const app = (open: boolean) => (
      <ToastProvider>
        <ShowToast label="On the page" />
        <dialog open={open} data-modal data-testid="native">
          <ShowToast label="In the dialog" />
        </dialog>
      </ToastProvider>
    );
    const { rerender, unmount } = render(app(true));
    const native = screen.getByTestId('native');
    expect(native).toContainElement(region());

    const showPopover = vi.mocked(HTMLElement.prototype.showPopover);
    showPopover.mockClear();
    await user.click(screen.getByRole('button', { name: 'In the dialog' }));
    expect(native).toContainElement(screen.getByText('Saved.'));
    expect(showPopover.mock.contexts).toContain(region());

    // A toggle of something else, like <details>, does not move it.
    fireEvent(
      screen.getByRole('button', { name: 'On the page' }),
      new Event('toggle'),
    );
    expect(native).toContainElement(region());

    // When the dialog closes, the toast stays on the page.
    rerender(app(false));
    fireEvent(native, new Event('close'));
    expect(native).not.toContainElement(region());
    expect(screen.getByText('Saved.')).toBeInTheDocument();

    // And goes back into a dialog that opens.
    rerender(app(true));
    fireEvent(native, new Event('toggle'));
    expect(native).toContainElement(screen.getByText('Saved.'));
    unmount();

    // Also recovers when the open dialog is removed from the DOM.
    const removable = (shown: boolean) => (
      <ToastProvider>
        {shown && (
          <dialog open data-modal>
            <ShowToast label="In the dialog" />
          </dialog>
        )}
      </ToastProvider>
    );
    const second = render(removable(true));
    await user.click(screen.getByRole('button', { name: 'In the dialog' }));
    second.rerender(removable(false));
    await act(() => Promise.resolve());
    expect(region().isConnected).toBe(true);
    expect(screen.getByText('Saved.')).toBeInTheDocument();
  });

  test('opens a popup from a toast outside the live region, and it takes clicks', async () => {
    const user = setup();
    function ShowToastWithPopover() {
      const toast = useToast();
      return (
        <button
          type="button"
          onClick={() =>
            toast({
              title: 'Shared',
              description: <Popover content="Who can see it">Details</Popover>,
              duration: Infinity,
            })
          }
        >
          Share
        </button>
      );
    }
    render(
      <ToastProvider>
        <ShowToastWithPopover />
      </ToastProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Share' }));
    await user.click(screen.getByRole('button', { name: 'Details' }));

    const popup = await screen.findByText('Who can see it');
    expect(region()).toContainElement(popup);
    expect(popup.closest('[aria-live]')).toBeNull();
    const child = [...region().children].find((element) =>
      element.contains(popup),
    )!;
    expect(child.matches('[aria-live]')).toBe(false);
  });
});
