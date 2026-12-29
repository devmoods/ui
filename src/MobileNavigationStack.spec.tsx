import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Children, createRef, type ReactNode, useState } from 'react';
import { createPortal } from 'react-dom';

import { MobileNavigationStack } from './MobileNavigationStack';
import { PagesInTheUrl } from './MobileNavigationStack.stories';
import { Modal } from './Modal';
import { Popover } from './Popover';
import { Tooltip } from './Tooltip';

function Editor() {
  const [draft, setDraft] = useState('');
  return (
    <input
      aria-label="Draft"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
    />
  );
}

const list = { key: 'list', content: <button type="button">Open</button> };
const detail = { key: 'detail', content: <Editor /> };
const preview = {
  key: 'preview',
  content: <button type="button">Back</button>,
};

// The moving panel wraps the focusable scroll area.
function movingPanel(child: HTMLElement) {
  return child.closest('[tabindex="0"]')!.parentElement!;
}

function holdSlide(panel: HTMLElement) {
  let finish!: () => void;
  let cancel!: () => void;
  const finished = new Promise<void>((resolve, reject) => {
    finish = resolve;
    cancel = () => reject(new DOMException('Cancelled', 'AbortError'));
  });
  Object.defineProperty(panel, 'getAnimations', {
    configurable: true,
    value: () => [{ transitionProperty: 'transform', finished }],
  });
  return { finish, cancel };
}

test.each(['finish', 'cancel'] as const)(
  'keeps the outgoing panel mounted and inert until the slide ends (%s)',
  async (outcome) => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    const stack = (open: boolean) => (
      <MobileNavigationStack
        views={open ? [list, detail] : [{ ...list }]}
        onBack={onBack}
      />
    );
    const { rerender } = render(stack(false));
    const open = screen.getByText('Open');
    await user.click(open);
    rerender(stack(true));
    const draft = screen.getByRole('textbox');
    await user.click(draft);
    const panel = movingPanel(draft);
    const slide = holdSlide(panel);
    rerender(stack(false));

    expect(open).toHaveFocus();
    expect(panel).toBeInTheDocument();
    expect(panel.firstElementChild).toHaveAttribute('inert');
    expect(draft).toBeInTheDocument();

    await user.click(panel);

    expect(open).toHaveFocus();

    rerender(stack(false));

    expect(panel).toBeInTheDocument();

    await act(async () => slide[outcome]());

    expect(panel).not.toBeInTheDocument();
    expect(onBack).not.toHaveBeenCalled();
  },
);

test('turning off animation ends a pop immediately and skips future slides', async () => {
  const views = [list];
  const stack = (items: typeof views, animate = true) => (
    <MobileNavigationStack views={items} animate={animate} onBack={vi.fn()} />
  );
  const { rerender } = render(stack([list, preview]));
  const panel = movingPanel(screen.getByText('Back'));
  const slide = holdSlide(panel);
  rerender(stack(views));

  expect(panel).toBeInTheDocument();

  rerender(stack(views, false));

  expect(panel).not.toBeInTheDocument();

  rerender(stack([list, preview], false));
  const next = movingPanel(screen.getByText('Back'));
  holdSlide(next);
  rerender(stack(views, false));

  expect(next).not.toBeInTheDocument();

  await act(async () => slide.cancel());
});

test('replacing the parent or resetting the stack skips the pop', () => {
  const stack = (views: (typeof list)[]) => (
    <MobileNavigationStack views={views} onBack={vi.fn()} />
  );
  const { rerender } = render(stack([list, detail, preview]));
  const panel = movingPanel(screen.getByText('Back'));
  holdSlide(panel);
  rerender(stack([list, { ...detail, key: 'other' }]));

  expect(panel).not.toBeInTheDocument();

  rerender(stack([list, detail, preview]));
  const next = movingPanel(screen.getByText('Back'));
  holdSlide(next);
  rerender(stack([list]));

  expect(next).not.toBeInTheDocument();
});

test('a delayed pop after a completed swipe does not start another slide', async () => {
  let resolve!: () => void;
  const onBack = vi.fn(
    () =>
      new Promise<void>((done) => {
        resolve = done;
      }),
  );
  const stack = (open: boolean) => (
    <MobileNavigationStack
      swipeBack
      views={open ? [list, preview] : [list]}
      onBack={onBack}
    />
  );
  const { rerender } = render(stack(true));
  const panel = movingPanel(screen.getByText('Back'));
  const slide = holdSlide(panel);
  drag(panel);
  await act(async () => slide.finish());

  expect(onBack).toHaveBeenCalledOnce();

  rerender(stack(true));

  expect(panel.firstElementChild).toHaveAttribute('inert');

  holdSlide(panel);
  rerender(stack(false));

  expect(panel).not.toBeInTheDocument();

  await act(async () => resolve());

  expect(onBack).toHaveBeenCalledOnce();
});

test('a late slide cannot remove a reopened view or finish a later pop', async () => {
  const onBack = vi.fn();
  const stack = (open: boolean) => (
    <MobileNavigationStack
      swipeBack
      views={open ? [list, detail] : [list]}
      onBack={onBack}
    />
  );
  const { rerender } = render(stack(true));
  const panel = movingPanel(screen.getByRole('textbox'));
  panel.style.direction = 'rtl';
  const first = holdSlide(panel);
  rerender(stack(false));
  const push = holdSlide(panel);
  rerender(stack(true));

  expect(panel.firstElementChild).not.toHaveAttribute('inert');

  // The right edge in jsdom is at x = 0.
  drag(panel, -5, -185);

  expect(onBack).not.toHaveBeenCalled();

  const second = holdSlide(panel);
  rerender(stack(false));
  await act(async () => {
    first.finish();
    push.cancel();
  });

  expect(panel).toBeInTheDocument();

  await act(async () => second.finish());

  expect(panel).not.toBeInTheDocument();
  expect(onBack).not.toHaveBeenCalled();
});

test('only inactive panels cancel touch starts, until reactivated or removed', async () => {
  const stack = (open: boolean) => (
    <MobileNavigationStack
      views={open ? [list, preview] : [list]}
      onBack={vi.fn()}
    />
  );
  const { rerender } = render(stack(false));
  const parent = movingPanel(screen.getByText('Open'));
  const touch = (panel: HTMLElement) =>
    fireEvent.touchStart(panel, { cancelable: true });

  expect(touch(parent)).toBe(true);

  rerender(stack(true));
  const child = movingPanel(screen.getByText('Back'));

  expect(fireEvent.touchStart(parent, { cancelable: false })).toBe(true);
  expect(touch(parent)).toBe(false);
  expect(touch(child)).toBe(true);

  const slide = holdSlide(child);
  rerender(stack(false));

  expect(touch(parent)).toBe(true);
  expect(touch(child)).toBe(false);

  await act(async () => slide.finish());

  expect(touch(child)).toBe(true);
});

test('the exposed editor waits for the pop to finish before accepting a swipe', async () => {
  const onBack = vi.fn();
  const stack = (open: boolean) => (
    <MobileNavigationStack
      views={open ? [list, detail, preview] : [list, detail]}
      swipeBack
      onBack={onBack}
    />
  );
  const { rerender } = render(stack(true));
  const slide = holdSlide(movingPanel(screen.getByText('Back')));
  const editor = movingPanel(screen.getByRole('textbox', { hidden: true }));
  rerender(stack(false));
  drag(editor);

  expect(onBack).not.toHaveBeenCalled();

  await act(async () => slide.finish());
  drag(editor);

  expect(onBack).toHaveBeenCalledOnce();
});

test('keeps state and focus by key until the app removes a view', async () => {
  const user = userEvent.setup();
  const onBack = vi.fn();
  const ref = createRef<HTMLDivElement>();
  function App() {
    const [depth, setDepth] = useState(1);
    const views = [
      {
        key: 'list',
        content: (
          <button type="button" onClick={() => setDepth(2)}>
            Open
          </button>
        ),
      },
      {
        key: 'detail',
        content: (
          <>
            <Editor />
            <button type="button" onClick={() => setDepth(3)}>
              Preview
            </button>
            <button type="button" onClick={() => setDepth(1)}>
              Close
            </button>
          </>
        ),
      },
      {
        key: 'preview',
        content: (
          <button type="button" onClick={() => setDepth(2)}>
            Back
          </button>
        ),
      },
    ];
    return (
      <MobileNavigationStack
        ref={ref}
        className="app"
        style={{ height: 400 }}
        views={views.slice(0, depth)}
        onBack={onBack}
      />
    );
  }
  render(<App />);

  expect(ref.current).toHaveClass('app');
  expect(ref.current).toHaveStyle({ height: '400px' });
  expect(document.body).toHaveFocus();

  const open = screen.getByRole('button');
  await user.click(open);

  expect(open.closest('[inert]')).not.toBeNull();

  const draft = screen.getByRole('textbox');
  await user.type(draft, 'Meet at noon');
  const show = screen.getByText('Preview');
  await user.click(show);

  expect(draft.closest('[inert]')).not.toBeNull();

  await user.tab();

  expect(screen.getByRole('button', { name: 'Back' })).toHaveFocus();

  await user.keyboard('{Enter}');

  expect(show).toHaveFocus();
  expect(draft).toHaveValue('Meet at noon');

  await user.click(screen.getByText('Close'));

  expect(open).toHaveFocus();
  expect(draft).not.toBeInTheDocument();

  await user.click(open);

  expect(screen.getByRole('textbox')).toHaveValue('');
  expect(onBack).not.toHaveBeenCalled();
});

test('a modal in a nested stack keeps its draft when the outer view returns', async () => {
  const user = userEvent.setup();
  const modal = {
    key: 'modal',
    content: (
      <Modal title="Edit">
        <Editor />
      </Modal>
    ),
  };
  const inner = {
    key: 'inner',
    content: <MobileNavigationStack views={[modal]} onBack={vi.fn()} />,
  };
  const stack = (covered: boolean) => (
    <MobileNavigationStack
      views={covered ? [inner, preview] : [inner]}
      onBack={vi.fn()}
    />
  );
  const { rerender } = render(stack(false));
  await user.type(await screen.findByRole('textbox'), 'Keep this');
  rerender(stack(true));

  expect(screen.queryByRole('dialog')).toBeNull();

  rerender(stack(false));

  expect(await screen.findByRole('textbox')).toHaveValue('Keep this');
});

const pointer = {
  pointerId: 1,
  pointerType: 'touch',
  isPrimary: true,
  clientY: 100,
};
function drag(
  target: Element,
  start = 5,
  end = 190,
  y = 100,
  pointerType = 'touch',
) {
  fireEvent.pointerDown(target, { ...pointer, pointerType, clientX: start });
  fireEvent.pointerMove(target, {
    ...pointer,
    pointerType,
    clientX: end,
    clientY: y,
  });
  fireEvent.pointerUp(target, {
    ...pointer,
    pointerType,
    clientX: end,
    clientY: y,
  });
}

test('only an enabled touch from the leading edge requests Back, once', () => {
  const onBack = vi.fn();
  const stack = (swipeBack?: boolean, views = [list, preview]) => (
    <MobileNavigationStack
      views={views}
      onBack={onBack}
      swipeBack={swipeBack}
    />
  );
  const { rerender } = render(stack());
  const target = screen.getByText('Back');
  drag(target);
  rerender(stack(true, [preview]));
  drag(target);
  rerender(stack(true));
  drag(target, 60);
  drag(target, 5, 190, 100, 'mouse');
  drag(target, 5, 190, 350);
  drag(target, 5, 12);

  expect(onBack).not.toHaveBeenCalled();

  drag(target);
  fireEvent.pointerUp(target, pointer);

  expect(onBack).toHaveBeenCalledTimes(1);
  expect(target).toBeInTheDocument();
});

test('leaves gestures to fields and dialogs including portals', () => {
  const onBack = vi.fn();
  const controls = {
    key: 'controls',
    content: (
      <>
        <input aria-label="Volume" type="range" />
        <dialog>Dialog</dialog>
        {createPortal(<button type="button">Portal</button>, document.body)}
      </>
    ),
  };
  render(
    <MobileNavigationStack
      views={[list, controls]}
      onBack={onBack}
      swipeBack
    />,
  );
  for (const target of [
    screen.getByRole('slider'),
    screen.getByText('Portal'),
  ]) {
    drag(target);
  }
  const dialog = screen.getByText('Dialog');
  dialog.setAttribute('open', '');
  drag(dialog);

  expect(onBack).not.toHaveBeenCalled();
});

test('a carousel keeps its drags, but a swipe back from the edge goes over it', () => {
  const onBack = vi.fn();
  const photos = {
    key: 'photos',
    content: <div style={{ overflowX: 'auto' }}>Carousel</div>,
  };
  render(
    <MobileNavigationStack
      views={[list, photos]}
      onBack={onBack}
      swipeBack
      swipeArea="screen"
    />,
  );
  const carousel = screen.getByText('Carousel');
  Object.defineProperty(carousel, 'scrollWidth', { value: 500 });
  // It can scroll both ways.
  carousel.scrollLeft = 100;

  drag(carousel, 120, 310);
  // Up from the edge, and to the left, is not a swipe back.
  drag(carousel, 5, 8, 400);
  drag(carousel, 25, 5, 0);

  expect(onBack).not.toHaveBeenCalled();

  drag(carousel);

  expect(onBack).toHaveBeenCalledTimes(1);
});

test.each(['edge', 'screen'] as const)(
  'a scroll up can start at the edge over a carousel, with swipeArea %s',
  (swipeArea) => {
    const photos = {
      key: 'photos',
      content: <div style={{ overflowX: 'auto' }}>Carousel</div>,
    };
    render(
      <MobileNavigationStack
        views={[list, photos]}
        onBack={vi.fn()}
        swipeBack
        swipeArea={swipeArea}
      />,
    );
    const carousel = screen.getByText('Carousel');
    Object.defineProperty(carousel, 'scrollWidth', { value: 500 });
    const at = (x: number, y: number) => ({
      ...pointer,
      clientX: x,
      clientY: y,
    });

    // Says if the browser can scroll.
    const moveTo = (x: number, y: number) => {
      fireEvent.pointerMove(carousel, at(x, y));
      return fireEvent.touchMove(carousel, { cancelable: true });
    };

    fireEvent.pointerDown(carousel, at(5, 200));

    // A bit to the side first, and then up.
    expect(moveTo(6, 200)).toBe(true);
    expect(moveTo(8, 180)).toBe(true);

    fireEvent.pointerUp(carousel, at(8, 180));
    fireEvent.pointerDown(carousel, at(5, 200));

    expect(moveTo(10, 200)).toBe(false);
  },
);

test('a cancelled drag does not swallow the next ordinary tap', async () => {
  const user = userEvent.setup();
  const onBack = vi.fn();
  const onClick = vi.fn();
  const button = {
    key: 'link',
    content: (
      <button type="button" onClick={onClick}>
        Link
      </button>
    ),
  };
  render(
    <MobileNavigationStack views={[list, button]} onBack={onBack} swipeBack />,
  );
  const target = screen.getByText('Link');
  drag(target, 5, 16);
  await user.click(target);

  expect(onClick).toHaveBeenCalledTimes(1);
  expect(onBack).not.toHaveBeenCalled();
});

test('a portaled dialog blocks a swipe only in the stack that owns it', async () => {
  const user = userEvent.setup();
  const back = vi.fn();
  const other = vi.fn();
  const editor = {
    key: 'editor',
    content: (
      <>
        <span>Edge</span>
        <Popover content="Draft">
          <button type="button">Edit</button>
        </Popover>
      </>
    ),
  };
  render(
    <>
      <MobileNavigationStack views={[list, editor]} swipeBack onBack={back} />
      <MobileNavigationStack views={[list, preview]} swipeBack onBack={other} />
    </>,
  );
  await user.click(screen.getByText('Edit'));
  await screen.findByRole('dialog');
  drag(screen.getByText('Edge'));
  drag(screen.getByText('Back'));

  expect(back).not.toHaveBeenCalled();
  expect(other).toHaveBeenCalledOnce();

  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByText('Draft')).toBeNull());
  drag(screen.getByText('Edge'));

  expect(back).toHaveBeenCalledOnce();
});

test('a pending Back without a transition cannot be repeated or clear a later swipe', async () => {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const back = vi
    .fn()
    .mockReturnValueOnce(
      new Promise<void>((done) => {
        resolve = done;
      }),
    )
    .mockReturnValueOnce(
      new Promise<void>((_, fail) => {
        reject = fail;
      }),
    );
  const stack = (enabled: boolean) => (
    <MobileNavigationStack
      views={[list, preview]}
      swipeBack={enabled}
      onBack={back}
    />
  );
  const { rerender } = render(stack(true));
  const target = screen.getByText('Back');
  drag(target);
  drag(target);

  expect(back).toHaveBeenCalledOnce();

  rerender(stack(false));
  rerender(stack(true));
  drag(target);
  await act(async () => resolve());
  drag(target);

  expect(back).toHaveBeenCalledTimes(2);

  await act(async () => reject(new Error('Cancelled')));
  drag(target);

  expect(back).toHaveBeenCalledTimes(3);
});

test('a tooltip in a portal still lets the user swipe back', async () => {
  const user = userEvent.setup();
  const back = vi.fn();
  const tip = {
    key: 'help',
    content: (
      <Tooltip title="Info">
        <button type="button">Help</button>
      </Tooltip>
    ),
  };
  render(<MobileNavigationStack views={[list, tip]} swipeBack onBack={back} />);
  await user.tab({ shift: true });
  await screen.findByRole('tooltip');
  drag(screen.getByText('Help'));

  expect(back).toHaveBeenCalledOnce();
});

test('leaves focus outside and ignores focus in portals when returning', async () => {
  const user = userEvent.setup();
  const stack = (depth: number) => (
    <>
      <button type="button">Outside</button>
      <MobileNavigationStack
        views={[
          {
            key: 'home',
            content: (
              <>
                <button type="button">Start</button>
                {createPortal(
                  <button type="button">Portal</button>,
                  document.body,
                )}
              </>
            ),
          },
          detail,
        ].slice(0, depth)}
        onBack={vi.fn()}
      />
    </>
  );
  const { rerender } = render(stack(1));
  const outside = screen.getByText('Outside');
  await user.click(outside);
  rerender(stack(2));

  expect(outside).toHaveFocus();

  rerender(stack(1));
  const start = screen.getByText('Start');
  await user.click(start);
  await user.click(screen.getByText('Portal'));
  rerender(stack(2));
  await user.click(screen.getByRole('textbox'));
  rerender(stack(1));

  expect(start).toHaveFocus();

  rerender(stack(0));

  expect(start).not.toBeInTheDocument();
});

test('the leading edge of an RTL view is on the right', () => {
  const onBack = vi.fn();
  render(
    <MobileNavigationStack swipeBack views={[list, preview]} onBack={onBack} />,
  );
  const target = screen.getByText('Back');
  const panel = movingPanel(target);
  panel.style.direction = 'rtl';
  vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(30, 0, 300, 600),
  );
  drag(target, 50, 200);

  expect(onBack).not.toHaveBeenCalled();

  drag(target, 324, 145);

  expect(onBack).toHaveBeenCalledTimes(1);
});

test.each(['rerender', 'cover', 'disable', 'unmount'])(
  'when a swipe is finishing, handle %s',
  async (change) => {
    const first = vi.fn();
    const next = vi.fn();
    const { rerender, unmount } = render(
      <MobileNavigationStack views={[list, detail]} onBack={first} swipeBack />,
    );
    const panel = movingPanel(screen.getByRole('textbox'));
    let finish!: () => void;
    const finished = new Promise<void>((resolve) => {
      finish = resolve;
    });
    Object.defineProperty(panel, 'getAnimations', {
      value: () => [
        { transitionProperty: 'opacity' },
        { transitionProperty: 'transform', finished },
      ],
    });
    drag(panel);

    expect(first).not.toHaveBeenCalled();

    if (change === 'unmount') {
      unmount();
    } else {
      rerender(
        <MobileNavigationStack
          views={change === 'cover' ? [list, detail, preview] : [list, detail]}
          onBack={next}
          swipeBack={change !== 'disable'}
        />,
      );
    }
    await act(async () => {
      finish();
      await finished;
    });

    expect(first).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(change === 'rerender' ? 1 : 0);
  },
);

test.each(['cancel', 'decline', 'reject', 'throw', 'unmount'])(
  'releases the view after a swipe ends with %s',
  async (outcome) => {
    vi.useFakeTimers();
    try {
      const onBack = vi.fn(() => {
        if (outcome === 'throw') {
          throw new Error('Navigation failed');
        }
        if (outcome === 'reject') {
          return Promise.reject(new Error('Navigation failed'));
        }
      });
      const { unmount } = render(
        <MobileNavigationStack
          views={[list, preview]}
          swipeBack
          onBack={onBack}
        />,
      );
      const panel = movingPanel(screen.getByText('Back'));
      let returning = false;
      Object.defineProperty(panel, 'getAnimations', {
        value: () =>
          returning && outcome === 'decline'
            ? []
            : [
                {
                  transitionProperty: 'transform',
                  finished:
                    outcome === 'cancel'
                      ? Promise.reject(
                          new DOMException('Cancelled', 'AbortError'),
                        )
                      : Promise.resolve(),
                },
              ],
      });
      await act(async () => drag(panel));
      returning = true;
      if (outcome === 'unmount') {
        unmount();
      }
      await act(async () => vi.runAllTimersAsync());

      expect(onBack).toHaveBeenCalledTimes(outcome === 'cancel' ? 0 : 1);
      expect(panel.style.transform).toBe('');
      expect(panel.style.transition).toBe('');
    } finally {
      vi.useRealTimers();
    }
  },
);

test('a view focused after a tap hides its focus ring until a key', async () => {
  const user = userEvent.setup();
  function App() {
    const [depth, setDepth] = useState(1);
    const views = [
      {
        key: 'list',
        content: (
          <button type="button" onClick={() => setDepth(2)}>
            Open
          </button>
        ),
      },
      {
        key: 'detail',
        content: (
          <button type="button" onClick={() => setDepth(1)}>
            Back
          </button>
        ),
      },
    ];
    return (
      <>
        <button type="button">Outside</button>
        <MobileNavigationStack views={views.slice(0, depth)} onBack={vi.fn()} />
      </>
    );
  }
  render(<App />);
  const open = screen.getByRole('button', { name: 'Open' });
  const listView = open.parentElement!;
  // A new detail view each time it opens.
  const detailView = () =>
    screen.getByRole('button', { name: 'Back' }).parentElement!;
  await user.click(open);
  let shown = detailView();

  expect(shown).toHaveFocus();
  expect(shown).toHaveAttribute('data-pointer-focus');

  await user.keyboard('{ArrowDown}');

  expect(shown).not.toHaveAttribute('data-pointer-focus');

  // Back to the control the user came from: the view is not focused.
  await user.click(screen.getByRole('button', { name: 'Back' }));

  expect(open).toHaveFocus();
  expect(listView).not.toHaveAttribute('data-pointer-focus');

  await user.click(open);
  shown = detailView();

  expect(shown).toHaveAttribute('data-pointer-focus');

  act(() => screen.getByRole('button', { name: 'Outside' }).focus());

  expect(shown).not.toHaveAttribute('data-pointer-focus');

  // With the keyboard, the browser decides as usual.
  act(() => screen.getByRole('button', { name: 'Back' }).focus());
  await user.keyboard('{Enter}');

  expect(open).toHaveFocus();

  await user.keyboard('{Enter}');
  shown = detailView();

  expect(shown).toHaveFocus();
  expect(shown).not.toHaveAttribute('data-pointer-focus');
});

test('hides the focus ring after a tap when `as` drops the ref', async () => {
  const user = userEvent.setup();
  function Section({ children }: { children?: ReactNode }) {
    return <section>{children}</section>;
  }

  function App() {
    const [open, setOpen] = useState(false);
    const views = [
      {
        key: 'list',
        content: (
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
        ),
      },
      { key: 'detail', content: 'Detail' },
    ];
    return (
      <MobileNavigationStack
        as={Section}
        views={views.slice(0, open ? 2 : 1)}
        onBack={vi.fn()}
      />
    );
  }
  render(<App />);
  await user.click(screen.getByRole('button', { name: 'Open' }));
  const view = screen.getByText('Detail');

  expect(view).toHaveFocus();
  expect(view).toHaveAttribute('data-pointer-focus');
});

test('ordinary focus entering a view ignores an earlier pointer event', async () => {
  const user = userEvent.setup();
  render(
    <>
      <button type="button">Outside</button>
      <MobileNavigationStack views={[list]} onBack={vi.fn()} />
    </>,
  );
  await user.click(screen.getByText('Outside'));
  const view = screen.getByText('Open').parentElement!;
  // Tab from another document brings focus here without a local keydown.
  act(() => view.focus());

  expect(view).toHaveFocus();
  expect(view).not.toHaveAttribute('data-pointer-focus');
});

test('a keyboard return shows the ring even if an old mark was left', async () => {
  const user = userEvent.setup();
  const stack = (depth: number) => (
    <MobileNavigationStack
      views={[
        { key: 'list', content: 'List' },
        { key: 'detail', content: 'Detail' },
      ].slice(0, depth)}
      onBack={vi.fn()}
    />
  );
  const { rerender } = render(stack(1));
  const listView = screen.getByText('List');
  act(() => listView.focus());
  await user.keyboard('{Shift}');
  rerender(stack(2));

  expect(screen.getByText('Detail')).toHaveFocus();

  // Like focus that left an inert view without a blur event.
  listView.setAttribute('data-pointer-focus', '');
  rerender(stack(1));

  expect(listView).toHaveFocus();
  expect(listView).not.toHaveAttribute('data-pointer-focus');
});

test('a pointer on a view focused with the keyboard hides its ring', async () => {
  const user = userEvent.setup();
  render(<MobileNavigationStack views={[list]} onBack={vi.fn()} />);
  const button = screen.getByRole('button', { name: 'Open' });
  const view = button.parentElement!;
  await user.click(button);

  expect(view).not.toHaveAttribute('data-pointer-focus');

  await user.tab({ shift: true });

  expect(view).toHaveFocus();
  expect(view).not.toHaveAttribute('data-pointer-focus');

  fireEvent.pointerDown(view, pointer);

  expect(view).toHaveAttribute('data-pointer-focus');

  await user.keyboard('{ArrowDown}');

  expect(view).not.toHaveAttribute('data-pointer-focus');
});

test('touching the outer view hides only a focused navigation view inside it', async () => {
  const user = userEvent.setup();
  const outer = {
    key: 'outer',
    content: (
      <>
        <span>Outer</span>
        <MobileNavigationStack views={[detail]} onBack={vi.fn()} />
      </>
    ),
  };
  render(
    <>
      <MobileNavigationStack views={[outer]} onBack={vi.fn()} />
      <MobileNavigationStack views={[list]} onBack={vi.fn()} />
    </>,
  );
  const outside = screen.getByText('Open');
  const edge = screen.getByText('Outer');
  const field = screen.getByRole('textbox');
  const inner = field.parentElement!;
  await user.tab();
  await user.tab();

  expect(inner).toHaveFocus();

  fireEvent.pointerDown(outside, pointer);

  expect(inner).not.toHaveAttribute('data-pointer-focus');

  fireEvent.pointerDown(edge, pointer);

  expect(inner).toHaveAttribute('data-pointer-focus');
  expect(edge.parentElement).not.toHaveAttribute('data-pointer-focus');

  await user.tab();

  expect(field).toHaveFocus();

  fireEvent.pointerDown(edge, pointer);

  expect(field).not.toHaveAttribute('data-pointer-focus');
});

test('a nested view focused again after a tap has no ring until a key', async () => {
  const user = userEvent.setup();
  const item = {
    key: 'item',
    content: <button type="button">Show preview</button>,
  };
  function stack(open: boolean, covered = false) {
    const inner = {
      key: 'inner',
      content: (
        <MobileNavigationStack
          views={open ? [list, item] : [list]}
          onBack={vi.fn()}
        />
      ),
    };
    return (
      <MobileNavigationStack
        // Safari on iOS leaves focus on the view when a button is tapped.
        onMouseDownCapture={(event) => event.preventDefault()}
        views={covered ? [inner, preview] : [inner]}
        onBack={vi.fn()}
      />
    );
  }
  const { rerender } = render(stack(false));
  await user.click(screen.getByRole('button', { name: 'Open' }));
  rerender(stack(true));
  const show = screen.getByRole('button', { name: 'Show preview' });
  const itemView = show.parentElement!;

  expect(itemView).toHaveFocus();

  await user.click(show);
  rerender(stack(true, true));
  const back = screen.getByRole('button', { name: 'Back' });

  expect(back.parentElement).toHaveFocus();

  await user.click(back);
  rerender(stack(true));

  expect(itemView).toHaveFocus();
  expect(itemView).toHaveAttribute('data-pointer-focus');

  await user.keyboard('{ArrowDown}');

  expect(itemView).not.toHaveAttribute('data-pointer-focus');
});

const rows = {
  key: 'rows',
  content: (
    <>
      <p>Text</p>
      <ul>
        <li data-swipe-row="" style={{ touchAction: 'pan-y' }}>
          Closed
        </li>
        <li data-swipe-row="open" style={{ touchAction: 'pan-y' }}>
          Opened
        </li>
      </ul>
      <div style={{ touchAction: 'pan-y' }}>Chart</div>
      {/* oxlint-disable-next-line jsx_a11y/media-has-caption */}
      <audio controls data-testid="audio" />
      <textarea aria-label="Note" />
    </>
  ),
};

test.each([
  ['edge', 5, ['Text', 'Closed', 'Opened', 'audio']],
  ['edge', 100, []],
  ['screen', 5, ['Text', 'Closed', 'Opened', 'audio']],
  ['screen', 100, ['Text', 'Closed']],
] as const)(
  'with the area %s, a swipe from %ipx goes back on %j',
  (swipeArea, start, expected) => {
    const targets = {
      Text: () => screen.getByText('Text'),
      Closed: () => screen.getByText('Closed'),
      Opened: () => screen.getByText('Opened'),
      Chart: () => screen.getByText('Chart'),
      audio: () => screen.getByTestId('audio'),
      Note: () => screen.getByRole('textbox'),
    };
    const went = Object.entries(targets).filter(([, getTarget]) => {
      const onBack = vi.fn();
      const { unmount } = render(
        <MobileNavigationStack
          views={[list, rows]}
          onBack={onBack}
          swipeBack
          swipeArea={swipeArea}
        />,
      );
      drag(getTarget(), start, start + 200);
      unmount();
      return onBack.mock.calls.length > 0;
    });

    expect(went.map(([name]) => name)).toEqual(expected);
  },
);

test('the page under a swipe moves in from the side and gets lighter', () => {
  const { rerender } = render(
    <MobileNavigationStack
      swipeBack
      views={[list, preview]}
      onBack={vi.fn()}
    />,
  );
  const panel = movingPanel(screen.getByText('Back'));
  const under = panel.previousElementSibling as HTMLElement;
  const dim = under.lastElementChild as HTMLElement;
  Object.defineProperty(panel, 'offsetWidth', { value: 400 });

  expect(under).toHaveAttribute('data-covered', 'left');

  fireEvent.pointerDown(panel, { ...pointer, clientX: 0 });
  fireEvent.pointerMove(panel, { ...pointer, clientX: 100 });

  expect(under.style.transform).toBe('translateX(-22.5%)');
  expect(dim.style.opacity).toBe('0.75');

  rerender(<MobileNavigationStack views={[list]} onBack={vi.fn()} />);

  expect(under).not.toHaveAttribute('data-covered');
  expect(under.style.transform).toBe('');
  expect(dim.style.opacity).toBe('');
});

test('with reduced motion the page under a swipe only gets lighter', () => {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) => ({ matches: query.includes('reduce') }) as MediaQueryList,
  );
  render(
    <MobileNavigationStack
      swipeBack
      views={[list, preview]}
      onBack={vi.fn()}
    />,
  );
  const panel = movingPanel(screen.getByText('Back'));
  const under = panel.previousElementSibling as HTMLElement;
  Object.defineProperty(panel, 'offsetWidth', { value: 400 });
  fireEvent.pointerDown(panel, { ...pointer, clientX: 0 });
  fireEvent.pointerMove(panel, { ...pointer, clientX: 200 });

  expect(under.style.transform).toBe('');
  expect((under.lastElementChild as HTMLElement).style.opacity).toBe('0.5');

  vi.restoreAllMocks();
});

test('a stack that wraps its views still swipes back', () => {
  // The page is back at once after the canceled swipe, so the next can start.
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) => ({ matches: query.includes('reduce') }) as MediaQueryList,
  );

  function Wrapped({ children }: { children?: ReactNode }) {
    return (
      <div>
        {Children.map(children, (child) => (
          <section>{child}</section>
        ))}
      </div>
    );
  }
  const onBack = vi.fn();
  render(
    <MobileNavigationStack
      as={Wrapped}
      swipeBack
      views={[list, preview]}
      onBack={onBack}
    />,
  );
  const panel = movingPanel(screen.getByText('Back'));
  const under = movingPanel(screen.getByText('Open'));
  Object.defineProperty(panel, 'offsetWidth', {
    configurable: true,
    value: 400,
  });

  fireEvent.pointerDown(panel, { ...pointer, clientX: 0 });
  fireEvent.pointerMove(panel, { ...pointer, clientX: 200 });

  expect((under.lastElementChild as HTMLElement).style.opacity).toBe('0.5');

  fireEvent.pointerCancel(panel, { ...pointer, clientX: 200 });
  Reflect.deleteProperty(panel, 'offsetWidth');
  drag(screen.getByText('Back'));

  expect(onBack).toHaveBeenCalledOnce();
});

test('two quick pops keep both pages until each has slid out', async () => {
  const stack = (views: Array<typeof list>) => (
    <MobileNavigationStack views={views} onBack={vi.fn()} />
  );
  const { rerender } = render(stack([list, detail, preview]));
  const top = movingPanel(screen.getByText('Back'));
  const middle = movingPanel(screen.getByRole('textbox', { hidden: true }));
  const first = holdSlide(top);
  const second = holdSlide(middle);

  rerender(stack([list, detail]));
  rerender(stack([list]));

  expect(top).toBeInTheDocument();
  expect(middle).toHaveAttribute('data-slide', 'pop');

  await act(async () => first.finish());

  expect(top).not.toBeInTheDocument();
  expect(middle).toBeInTheDocument();

  await act(async () => second.finish());

  expect(middle).not.toBeInTheDocument();
});

test('a page that opens during a pop comes over the one that leaves', async () => {
  const stack = (views: Array<typeof list>) => (
    <MobileNavigationStack views={views} onBack={vi.fn()} />
  );
  const other = { key: 'other', content: <p>Other</p> };
  const { rerender } = render(stack([list, preview]));
  const leaving = movingPanel(screen.getByText('Back'));
  const pop = holdSlide(leaving);
  rerender(stack([list]));
  // Hold the push too, which starts as the page is mounted.
  const push = holdSlide(HTMLElement.prototype as HTMLElement);
  holdSlide(leaving);

  rerender(stack([list, other]));
  Reflect.deleteProperty(HTMLElement.prototype, 'getAnimations');
  const entering = movingPanel(screen.getByText('Other'));

  expect(leaving.nextElementSibling).toBe(entering);
  expect(entering).toHaveAttribute('data-slide', 'push');

  await act(async () => push.finish());

  // Swipes wait for both.
  expect(entering).not.toHaveAttribute('data-slide');
  expect(leaving).toBeInTheDocument();

  await act(async () => pop.finish());

  expect(leaving).not.toBeInTheDocument();
  expect(entering).toBeInTheDocument();
});

test('a page that opens again during its pop comes over the page under it now', () => {
  const stack = (...views: Array<typeof list>) => (
    <MobileNavigationStack views={views} onBack={vi.fn()} />
  );
  const other = { key: 'other', content: <p>Other</p> };
  const { rerender } = render(stack(list, preview));
  const again = movingPanel(screen.getByText('Back'));
  holdSlide(again);
  rerender(stack(list));
  rerender(stack(list, other));

  rerender(stack(list, other, preview));

  expect(movingPanel(screen.getByText('Back'))).toBe(again);
  expect(again).toHaveAttribute('data-slide', 'push');
  expect(again.previousElementSibling).toBe(
    movingPanel(screen.getByText('Other')),
  );
});

test('a covered page rests at the side of the direction now', () => {
  render(
    <MobileNavigationStack
      swipeBack
      views={[list, preview]}
      onBack={vi.fn()}
    />,
  );
  const panel = movingPanel(screen.getByText('Back'));
  const under = panel.previousElementSibling as HTMLElement;
  const stack = panel.parentElement!;

  expect(under).toHaveAttribute('data-covered', 'left');

  stack.style.direction = 'rtl';
  fireEvent.pointerDown(panel, { ...pointer, clientX: 0 });

  expect(under).toHaveAttribute('data-covered', 'right');
  expect(under.style.transition).toBe('');
});

test.each([
  ['#park/%', 'Parks'],
  ['#park/constructor', 'Parks'],
  ['#cabin/constructor/name', 'Parks'],
  ['#cabin/Jotunheimen/Nothing', 'Jotunheimen'],
  ['#cabin/Rondane/Bj%C3%B8rnhollia', 'Bjørnhollia'],
])('the story with pages in the URL can open %s', (hash, title) => {
  window.history.replaceState(null, '', hash);
  render(<PagesInTheUrl />);

  expect(
    screen.getByRole('heading', { level: 3, name: title }),
  ).toBeInTheDocument();

  cleanup();
  window.history.replaceState(null, '', window.location.pathname);
});

test.each([
  ['#cabin/Jotunheimen/Nothing', '#park/Jotunheimen'],
  ['#cabin/Nowhere/Nothing', ''],
])('the story goes from %s to the page it shows', async (hash, shown) => {
  window.history.replaceState(null, '', hash);
  render(<PagesInTheUrl />);

  await waitFor(() => expect(window.location.hash).toBe(shown));

  cleanup();
  window.history.replaceState(null, '', window.location.pathname);
});

test('in the story, Back from a cabin that is not there needs one click', async () => {
  const user = userEvent.setup();
  window.history.replaceState(null, '', '#cabin/Jotunheimen/Nothing');
  render(<PagesInTheUrl />);

  await waitFor(() => expect(window.location.hash).toBe('#park/Jotunheimen'));
  await user.click(screen.getByRole('button', { name: 'All parks' }));

  await waitFor(() => expect(window.location.hash).toBe(''));
  await waitFor(() =>
    expect(
      screen.queryByRole('heading', { name: 'Jotunheimen' }),
    ).not.toBeInTheDocument(),
  );

  cleanup();
  window.history.replaceState(null, '', window.location.pathname);
});
