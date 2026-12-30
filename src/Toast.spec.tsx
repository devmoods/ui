import path from 'node:path';

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { compile } from 'sass';

import { Popover } from './Popover';
import {
  Toast,
  ToastProvider,
  type ToastProviderProps,
  useToast,
} from './Toast';
import { WithUndo } from './Toast.stories';

function renderToast(duration = 1000) {
  const onClose = vi.fn();
  render(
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
  return { onClose, swipeArea, fader };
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

test('<Toast /> fades out and closes after the duration', () => {
  const { onClose, fader } = renderToast();

  act(() => {
    vi.advanceTimersByTime(1000);
  });

  expect(fader.style.opacity).toBe('0');

  fireEvent.transitionEnd(fader);

  expect(onClose).toHaveBeenCalledTimes(1);
});

test('<Toast /> closes when the browser drops the fade out', () => {
  const { onClose, fader } = renderToast();

  act(() => {
    vi.advanceTimersByTime(1000);
  });

  // A toast that fades out does not block the page under it.
  expect(fader.style.pointerEvents).toBe('none');
  expect(onClose).not.toHaveBeenCalled();

  // No transitionend, like when the toast region moved during the fade.
  act(() => {
    vi.advanceTimersByTime(500);
  });

  expect(onClose).toHaveBeenCalledTimes(1);

  // A late transitionend does not close it again.
  fireEvent.transitionEnd(fader);

  expect(onClose).toHaveBeenCalledTimes(1);
});

test('<Toast /> can be closed with the close button', async () => {
  const user = setup();
  const { onClose, fader } = renderToast();

  await user.click(screen.getByRole('button', { name: 'Close' }));

  expect(fader.style.opacity).toBe('0');

  fireEvent.transitionEnd(fader);

  expect(onClose).toHaveBeenCalledTimes(1);
});

test('<Toast /> only closes on the end of the fade out', () => {
  const { onClose, fader } = renderToast();

  fireEvent.transitionEnd(fader);

  expect(onClose).not.toHaveBeenCalled();
});

test.each([
  ['hovered', 'pointerEnter', 'pointerLeave'],
  ['pressed', 'pointerDown', 'pointerUp'],
  ['pressed and cancelled', 'pointerDown', 'pointerCancel'],
  ['focused', 'focus', 'blur'],
] as const)('<Toast /> stays while %s', (_, start, end) => {
  const { swipeArea, fader } = renderToast();

  fireEvent[start](swipeArea, {
    pointerId: 1,
    isPrimary: true,
    pointerType: 'mouse',
  });
  act(() => {
    vi.advanceTimersByTime(5000);
  });

  expect(fader.style.opacity).toBe('1');

  fireEvent[end](swipeArea, { pointerId: 1, pointerType: 'mouse' });
  act(() => {
    vi.advanceTimersByTime(1000);
  });

  expect(fader.style.opacity).toBe('0');
});

// After a tap, the browser also sends mouseenter, but no mouseleave until
// the user taps somewhere else. A tap is not a hover.
test('<Toast /> closes after the duration when it was tapped', () => {
  const { swipeArea, fader } = renderToast();

  const touch = { pointerId: 1, isPrimary: true, pointerType: 'touch' };
  fireEvent.pointerEnter(swipeArea, touch);
  fireEvent.pointerDown(swipeArea, touch);
  fireEvent.pointerUp(swipeArea, touch);
  fireEvent.pointerLeave(swipeArea, touch);
  fireEvent.mouseEnter(swipeArea);
  act(() => {
    vi.advanceTimersByTime(1000);
  });

  expect(fader.style.opacity).toBe('0');
});

test.each(['pointerUp', 'pointerCancel'] as const)(
  '<Toast /> stays while one finger is down and another gets %s',
  (end) => {
    const { swipeArea, fader } = renderToast();

    fireEvent.pointerDown(swipeArea, { pointerId: 1, isPrimary: true });
    fireEvent.pointerDown(swipeArea, { pointerId: 2, isPrimary: false });
    fireEvent[end](swipeArea, { pointerId: 2 });
    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(fader.style.opacity).toBe('1');

    fireEvent[end](swipeArea, { pointerId: 1 });
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(fader.style.opacity).toBe('0');
  },
);

test.each(['pointerUp', 'pointerCancel'] as const)(
  '<Toast /> closes after a press that gets %s outside the toast',
  (end) => {
    const { swipeArea, fader } = renderToast();

    fireEvent.pointerDown(swipeArea, { pointerId: 1, isPrimary: true });
    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(fader.style.opacity).toBe('1');

    fireEvent[end](document.body, { pointerId: 1 });
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(fader.style.opacity).toBe('0');
  },
);

test('<Toast /> sees a release outside even when the page stops it', () => {
  const { swipeArea, fader } = renderToast();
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
});

test('<Toast /> stays when another pointer is released outside', () => {
  const { swipeArea, fader } = renderToast();

  fireEvent.pointerDown(swipeArea, { pointerId: 1, isPrimary: true });
  fireEvent.pointerUp(document.body, { pointerId: 2 });
  act(() => {
    vi.advanceTimersByTime(5000);
  });

  expect(fader.style.opacity).toBe('1');
});

test('<Toast /> stops listening on the window when unmounted while pressed', () => {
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

test('<Toast /> can be swiped away without an animation', async () => {
  const { onClose, swipeArea } = renderToast();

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

  await act(async () => {
    fireEvent.pointerUp(swipeArea, { pointerId: 1 });
  });

  expect(onClose).toHaveBeenCalledTimes(1);
});

test('<Toast /> moves its shadow along when swiped', () => {
  const { swipeArea, fader } = renderToast();

  // Some themes draw the border with the shadow, so it must be on the
  // element that follows the finger.
  expect(swipeArea.style.boxShadow).not.toBe('');
  expect(fader.style.boxShadow).toBe('');
});

test('<ToastProvider /> shows toasts from useToast', async () => {
  const user = setup();
  function App() {
    const toast = useToast();
    return (
      <button
        type="button"
        onClick={() => toast({ title: 'Hello', description: 'World' })}
      >
        Show
      </button>
    );
  }

  render(
    <ToastProvider>
      <App />
    </ToastProvider>,
  );

  await user.click(screen.getByRole('button', { name: 'Show' }));

  expect(screen.getByText('Hello')).toBeInTheDocument();
});

test('a toast can have only a title', async () => {
  const user = setup();
  function App() {
    const toast = useToast();
    return (
      <button type="button" onClick={() => toast({ title: 'Saved' })}>
        Show
      </button>
    );
  }
  render(
    <ToastProvider>
      <App />
    </ToastProvider>,
  );

  await user.click(screen.getByRole('button', { name: 'Show' }));

  expect(screen.getByText('Saved')).toBeInTheDocument();
});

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
  render(
    <ToastProvider>
      <ToastApp />
    </ToastProvider>,
  );
}

async function showToast(user: ReturnType<typeof setup>, name = 'Show') {
  await user.click(screen.getByRole('button', { name }));
}

test('<ToastProvider /> stacks toasts below each other', async () => {
  const user = setup();
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    height: 50,
  } as DOMRect);
  renderProvider();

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

  vi.restoreAllMocks();
});

test('<ToastProvider /> measures a toast once, not on every frame', async () => {
  const user = setup();
  const measure = vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockReturnValue({ height: 50 } as DOMRect);
  renderProvider();

  await showToast(user);
  // Let some real animation frames pass. The fake clock does not run them.
  await act(() => new Promise((resolve) => setTimeout(resolve, 200)));

  expect(measure).toHaveBeenCalledTimes(1);
});

test('<ToastProvider /> moves the toasts below when a toast changes size', async () => {
  const user = setup();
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
  const measure = vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockReturnValue({ height: 50 } as DOMRect);
  renderProvider();

  await showToast(user);
  await showToast(user, 'Fail');
  const first = screen
    .getByText(/^Toast/)
    .closest('[style*="translateY"]') as HTMLElement;
  const second = screen
    .getByText('Oops')
    .closest('[style*="translateY"]') as HTMLElement;

  expect(second.style.transform).toBe('translateY(58px)');

  // The browser reports a new size for the element the first toast observes.
  const firstObserver = observers.find((observer) =>
    observer.targets.includes(first.firstElementChild!),
  )!;
  measure.mockReturnValue({ height: 80 } as DOMRect);
  act(() => firstObserver.callback());

  expect(second.style.transform).toBe('translateY(88px)');

  // The first toast closes, so its observer stops.
  await user.click(screen.getAllByRole('button', { name: 'Close' })[0]);
  const fader = screen.getByText(/^Toast/).closest('[style*="touch-action"]')!
    .parentElement as HTMLElement;
  fireEvent.transitionEnd(fader);

  expect(firstObserver.disconnect).toHaveBeenCalled();
  expect(
    observers.filter((observer) => !observer.disconnect.mock.calls.length),
  ).toHaveLength(1);
  expect(second.style.transform).toBe('translateY(0px)');
});

test('<ToastProvider /> stacks toasts that have extra fields', async () => {
  const user = setup();
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    height: 50,
  } as DOMRect);
  function App() {
    const toast = useToast();
    return (
      <button
        type="button"
        onClick={() => {
          // An object from the app can have more fields than the options.
          const options = { title: 'First', description: '', toastId: 99 };
          toast(options);
          toast({ title: 'Second', description: '' });
        }}
      >
        Show two
      </button>
    );
  }
  render(
    <ToastProvider>
      <App />
    </ToastProvider>,
  );

  await user.click(screen.getByRole('button', { name: 'Show two' }));

  const second = screen
    .getByText('Second')
    .closest('[style*="translateY"]') as HTMLElement;

  expect(second.style.transform).toBe('translateY(58px)');
});

test('<ToastProvider /> shows at most five toasts', async () => {
  const user = setup();
  renderProvider();

  for (let i = 0; i < 7; i++) {
    await showToast(user);
  }

  expect(screen.getAllByText(/^Toast/)).toHaveLength(5);
});

test('<ToastProvider /> removes a toast when it is closed', async () => {
  const user = setup();
  renderProvider();
  await showToast(user);
  await showToast(user, 'Fail');
  act(() => {
    vi.advanceTimersByTime(20);
  });

  const title = screen.getByText('Oops');
  const fader = title.closest('[style*="touch-action"]')!
    .parentElement as HTMLElement;
  await user.click(screen.getAllByRole('button', { name: 'Close' })[1]);
  fireEvent.transitionEnd(fader);

  expect(screen.queryByText('Oops')).not.toBeInTheDocument();
  expect(screen.getByText(/^Toast/)).toBeInTheDocument();
});

test('<ToastProvider /> keeps a toast added in the same millisecond', async () => {
  const user = setup();
  vi.spyOn(Date, 'now').mockReturnValue(Date.now());
  renderProvider();
  await user.click(screen.getByRole('button', { name: 'Show' }));
  await user.click(screen.getByRole('button', { name: 'Fail' }));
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

test('<Toast /> closes after ten seconds by default', () => {
  render(<Toast title="Saved" description="Done" onClose={() => {}} />);
  const fader = screen.getByText('Saved').closest('[style*="touch-action"]')!
    .parentElement as HTMLElement;

  act(() => {
    vi.advanceTimersByTime(9999);
  });

  expect(fader.style.opacity).toBe('1');

  act(() => {
    vi.advanceTimersByTime(1);
  });

  expect(fader.style.opacity).toBe('0');
});

describe('<ToastProvider duration />', () => {
  type Options = Parameters<ReturnType<typeof useToast>>[0];
  type Duration = ToastProviderProps['duration'];

  function ShowToast({ options }: { options: Partial<Options> }) {
    const toast = useToast();
    return (
      <button type="button" onClick={() => toast({ title: 'Hi', ...options })}>
        Show
      </button>
    );
  }

  // The element that fades out.
  function getFader() {
    return screen.getByText('Hi').closest('[style*="touch-action"]')!
      .parentElement as HTMLElement;
  }

  function showWith(duration: Duration, options: Partial<Options>) {
    render(
      <ToastProvider duration={duration}>
        <ShowToast options={options} />
      </ToastProvider>,
    );

    // Not userEvent, as its fake clock also moves with real time, and these
    // tests check the exact time.
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));

    return getFader();
  }

  const action = { label: 'Undo', onClick: () => {} };
  const perIntent = { success: 4000, error: 12000 };

  test.each<[string, Duration, Partial<Options>, number]>([
    ['one number for all', 3000, { intent: 'error' }, 3000],
    ['the number for the intent', perIntent, { intent: 'error' }, 12000],
    ['success when the toast has no intent', perIntent, {}, 4000],
    [
      'the default for an intent left out',
      perIntent,
      { intent: 'info' },
      10000,
    ],
    ['the default without a duration', undefined, {}, 10000],
    ['zero as a number', { success: 0 }, {}, 0],
    ['the duration of the toast first', perIntent, { duration: 2000 }, 2000],
    ['the default at least with an action', perIntent, { action }, 10000],
    [
      'the default at least with an action, one number',
      3000,
      { action },
      10000,
    ],
    [
      'a longer time with an action',
      perIntent,
      { action, intent: 'error' },
      12000,
    ],
    [
      'the duration of a toast with an action first',
      perIntent,
      { action, duration: 2000 },
      2000,
    ],
  ])('uses %s', (_, duration, options, expected) => {
    const fader = showWith(duration, options);

    if (expected > 0) {
      act(() => {
        vi.advanceTimersByTime(expected - 1);
      });

      expect(fader.style.opacity).toBe('1');
    }

    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(fader.style.opacity).toBe('0');
  });

  test.each<[string, Partial<Options>]>([
    ['without an action', {}],
    ['with an action', { action }],
  ])('keeps a toast until it is closed with Infinity, %s', (_, options) => {
    const fader = showWith({ success: Infinity }, options);

    act(() => {
      vi.advanceTimersByTime(2 ** 32);
    });

    expect(fader.style.opacity).toBe('1');
  });

  test('does not start again when the provider renders with a new object', () => {
    const app = () => (
      <ToastProvider duration={{ success: 4000 }}>
        <ShowToast options={{}} />
      </ToastProvider>
    );
    const { rerender } = render(app());

    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    const fader = getFader();

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    rerender(app());

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(fader.style.opacity).toBe('0');
  });
});

test('<Toast duration={Infinity} /> stays until it is closed', async () => {
  const user = setup();
  const { onClose, fader } = renderToast(Infinity);

  act(() => {
    vi.advanceTimersByTime(2 ** 32);
  });

  expect(fader.style.opacity).toBe('1');

  await user.click(screen.getByRole('button', { name: 'Close' }));

  expect(fader.style.opacity).toBe('0');

  fireEvent.transitionEnd(fader);

  expect(onClose).toHaveBeenCalledTimes(1);
});

test('useToast throws outside <ToastProvider />', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  function App() {
    useToast();
    return null;
  }

  expect(() => render(<App />)).toThrow();

  vi.restoreAllMocks();
});

test('<Toast action /> runs the action and closes', async () => {
  const user = setup();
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

function UndoApp() {
  const toast = useToast();
  const [undone, setUndone] = useState(0);
  return (
    <>
      <button
        type="button"
        onClick={() =>
          toast({
            title: 'Item removed',
            description: 'Milk',
            action: { label: 'Undo', onClick: () => setUndone((n) => n + 1) },
          })
        }
      >
        Remove
      </button>
      <output>Undone {undone}</output>
    </>
  );
}

async function focusUndo(user: ReturnType<typeof setup>) {
  const undo = await screen.findByRole('button', { name: 'Undo' });

  for (let i = 0; i < 5 && document.activeElement !== undo; i++) {
    await user.tab();
  }

  expect(undo).toHaveFocus();
}

test('<Toast action /> runs once, also when pressed again while it fades out', async () => {
  const user = setup();
  render(
    <ToastProvider>
      <UndoApp />
    </ToastProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'Remove' }));
  await focusUndo(user);

  // The toast fades out for 200ms, and does not take clicks then. Keys
  // still reach the button.
  await user.keyboard('{Enter}{Enter} ');

  expect(screen.getByText(/^Undone/)).toHaveTextContent('Undone 1');
});

test('<Toast action /> gives focus back to where it was when the toast goes', async () => {
  const user = setup();
  render(
    <ToastProvider>
      <UndoApp />
    </ToastProvider>,
  );
  const remove = screen.getByRole('button', { name: 'Remove' });
  await user.click(remove);
  await focusUndo(user);

  await user.keyboard('{Enter}');
  act(() => {
    vi.advanceTimersByTime(500);
  });

  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  expect(remove).toHaveFocus();
});

test('<Toast /> leaves focus alone when it is not in the toast', async () => {
  const user = setup();
  render(
    <ToastProvider>
      <UndoApp />
      <input aria-label="Other" />
    </ToastProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'Remove' }));
  await focusUndo(user);
  const other = screen.getByRole('textbox', { name: 'Other' });
  // Away from the toast, and then it closes.
  await user.click(other);
  await user.click(screen.getByRole('button', { name: 'Close' }));
  await user.click(other);
  act(() => {
    vi.advanceTimersByTime(500);
  });

  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  expect(other).toHaveFocus();
});

test('<ToastProvider /> gives focus back when a toast with focus is pushed out by a sixth', async () => {
  const user = setup();
  let addToast: ReturnType<typeof useToast> = () => {};

  function Capture() {
    addToast = useToast();
    return null;
  }
  render(
    <ToastProvider>
      <UndoApp />
      <Capture />
    </ToastProvider>,
  );
  const remove = screen.getByRole('button', { name: 'Remove' });
  await user.click(remove);
  await focusUndo(user);

  // Five more, without moving focus. The oldest, with focus, goes.
  act(() => {
    for (let i = 0; i < 5; i++) {
      addToast({ title: `Toast ${i}`, description: 'Text' });
    }
  });

  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  expect(remove).toHaveFocus();
});

test('<Toast action /> that throws still closes the toast once', async () => {
  const user = setup();
  const onClose = vi.fn();
  const action = vi.fn(() => {
    throw new Error('Undo failed');
  });
  // React reports an error from an event handler on the window.
  const onError = (event: ErrorEvent) => event.preventDefault();
  window.addEventListener('error', onError);
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  render(
    <>
      <button type="button">Before</button>
      <Toast
        title="Item removed"
        description="Milk"
        duration={Infinity}
        action={{ label: 'Undo', onClick: action }}
        onClose={onClose}
      />
    </>,
  );
  const before = screen.getByRole('button', { name: 'Before' });
  await user.click(before);
  await focusUndo(user);

  await user.keyboard('{Enter}{Enter}');
  act(() => {
    vi.advanceTimersByTime(500);
  });
  window.removeEventListener('error', onError);
  consoleError.mockRestore();

  expect(action).toHaveBeenCalledTimes(1);
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(before).toHaveFocus();
});

test('<ToastProvider /> lets clicks through a toast that fades out', async () => {
  const user = setup();
  renderProvider();
  await showToast(user, 'Fail');

  const fader = screen.getByRole('alert').closest('[style*="opacity:"]')!;

  // Nothing around the toast takes clicks itself, only the toast.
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

test('<ToastProvider /> puts toasts in a live region', async () => {
  const user = setup();
  renderProvider();
  await showToast(user, 'Fail');

  const alert = screen.getByRole('alert');

  expect(alert).toHaveTextContent('Oops');
  expect(alert.closest('[aria-live]')).toHaveAttribute('aria-live', 'polite');
});

test('Toast region has no backdrop, so iOS Safari shows a new theme behind the notch', () => {
  // The region is always open in the top layer. iOS Safari takes its
  // backdrop for a dimmed page and keeps the old color behind the notch.
  // jsdom does not draw, so check the compiled CSS.
  const { css } = compile(path.join(__dirname, 'Toast.module.scss'));
  const rules = css.split('}').map((rule) => rule.replace(/\s+/g, ' ').trim());

  expect(rules).toContain('.region::backdrop { display: none;');
});

test('useToast() says what is missing without a ToastProvider', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  function App() {
    useToast();
    return null;
  }

  expect(() => render(<App />)).toThrow(/<ToastProvider>/);
});

test('WithUndo story takes its Undo toast away when the story unmounts', async () => {
  const user = setup();
  // The storybook has a ToastProvider at the root, like an app.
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

  test('shows the toasts in the dialog while it is open, and on top', async () => {
    const user = setup();
    const app = (open: boolean) => (
      <ToastProvider>
        <ShowToast label="On the page" />
        <dialog open={open} data-modal data-testid="native">
          <ShowToast label="In the dialog" />
        </dialog>
      </ToastProvider>
    );
    const { rerender } = render(app(true));
    const native = screen.getByTestId('native');

    // The live region is there before a toast is added, so screen readers
    // read it.
    expect(native).toContainElement(region());

    const showPopover = vi.mocked(HTMLElement.prototype.showPopover);
    showPopover.mockClear();
    await user.click(screen.getByRole('button', { name: 'In the dialog' }));

    expect(native).toContainElement(screen.getByText('Saved.'));
    // Shown again, so it is above what opened since.
    expect(showPopover.mock.contexts).toContain(region());

    // A toggle of something else, like <details>, does not move it.
    fireEvent(
      screen.getByRole('button', { name: 'On the page' }),
      new Event('toggle'),
    );

    expect(native).toContainElement(region());

    // When the dialog closes, the toast stays, on the page.
    rerender(app(false));
    fireEvent(native, new Event('close'));

    expect(native).not.toContainElement(region());
    expect(screen.getByText('Saved.')).toBeInTheDocument();

    // And goes into a dialog that opens.
    rerender(app(true));
    fireEvent(native, new Event('toggle'));

    expect(native).toContainElement(screen.getByText('Saved.'));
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

    // In the region, which is in the top layer, so it is on top.
    expect(region()).toContainElement(popup);
    // Not in the live region, so it is not read out as a toast.
    expect(popup.closest('[aria-live]')).toBeNull();

    // A direct child of the region, which takes clicks (the region and the
    // live region do not).
    const child = [...region().children].find((element) =>
      element.contains(popup),
    )!;

    expect(child.matches('[aria-live]')).toBe(false);
  });

  test('takes the toasts out of a dialog that is removed', async () => {
    const user = setup();
    const app = (shown: boolean) => (
      <ToastProvider>
        {shown && (
          <dialog open data-modal>
            <ShowToast label="In the dialog" />
          </dialog>
        )}
      </ToastProvider>
    );
    const { rerender } = render(app(true));
    await user.click(screen.getByRole('button', { name: 'In the dialog' }));

    rerender(app(false));
    // The MutationObserver runs after the change.
    await act(() => Promise.resolve());

    expect(region().isConnected).toBe(true);
    expect(screen.getByText('Saved.')).toBeInTheDocument();
  });
});

test('<Toast /> ignores bubbled transitionend events from children while fading out', async () => {
  const user = setup();
  renderProvider();
  await showToast(user, 'Fail');

  const closeButton = screen.getByRole('button', { name: /close/i });
  await user.click(closeButton);

  // A child transition finishing while the toast fades out must not cut it short.
  fireEvent.transitionEnd(closeButton, { propertyName: 'opacity' });

  expect(screen.getByRole('alert')).toBeInTheDocument();

  // Only the outer fader's opacity transition removes the toast.
  const fader = screen.getByRole('alert').closest('[style*="opacity:"]')!;
  const event = new Event('transitionend', { bubbles: true });
  Object.defineProperty(event, 'propertyName', { value: 'opacity' });
  fireEvent(fader, event);

  expect(screen.queryByRole('alert')).toBeNull();
});

test('<Toast /> matches the Alert border radius on its shadow wrapper', async () => {
  const user = setup();
  renderProvider();
  await showToast(user, 'Fail');

  const swipeWrapper = screen.getByRole('alert').parentElement!;

  expect(swipeWrapper.style.borderRadius).toBe('var(--border-radius-m)');
});

test('a toast stays mounted for its swipe release', async () => {
  const { onClose, swipeArea } = renderToast();
  let finish!: () => void;
  const finished = new Promise<void>((resolve) => {
    finish = resolve;
  });
  Object.defineProperty(swipeArea, 'getAnimations', {
    value: () => [{ transitionProperty: 'transform', finished }],
  });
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
  fireEvent.pointerUp(swipeArea, { pointerId: 1 });

  expect(onClose).not.toHaveBeenCalled();

  await act(async () => {
    finish();
    await finished;
  });

  expect(onClose).toHaveBeenCalledTimes(1);
});
