import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useState } from 'react';

import { ConfirmProvider, useConfirm } from './Confirm';
import { HapticsProvider } from './haptics';
import { Input } from './Input';
import { LinkOverlay } from './LinkOverlay';
import {
  ListGroup,
  ListGroupItem,
  type ListGroupItemAction,
} from './ListGroup';
import { LocaleProvider } from './LocaleProvider';
import { MobileNavigationStack } from './MobileNavigationStack';
import { PullToRefresh } from './PullToRefresh';

const ROW_WIDTH = 400;
const BUTTONS_WIDTH = 159;

const { matchMedia } = window;

let now = 0;

// The menu is loaded when a list shows. With its file here already, the tests
// do not wait for Ariakit on a slow machine. ListGroupActionsLoad.spec.tsx
// tests the wait.
beforeAll(async () => {
  await import('./ListGroupMenu');
});

beforeEach(() => {
  now = 0;
  Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  // jsdom has no layout. The buttons get 160px, with the pixel for rounding.
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(
    function offsetWidth(this: HTMLElement) {
      return this.hasAttribute('data-swipe-row') ? ROW_WIDTH : BUTTONS_WIDTH;
    },
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.matchMedia = matchMedia;
});

const pointer = (extra: object = {}) => ({
  pointerId: 1,
  isPrimary: true,
  pointerType: 'touch',
  clientX: 300,
  clientY: 20,
  ...extra,
});

/** Moves a finger over the row, slowly, so it is not a flick. */
function drag(
  target: Element,
  dx: number,
  { from = 300, step = 200, release = true, dy = 0 } = {},
) {
  fireEvent.pointerDown(target, pointer({ clientX: from }));

  for (let part = 1; part <= 4; part++) {
    now += step;
    fireEvent.pointerMove(
      target,
      pointer({
        clientX: from + (dx * part) / 4,
        clientY: 20 + (dy * part) / 4,
      }),
    );
  }
  if (release) {
    now += step;
    fireEvent.pointerUp(target, pointer({ clientX: from + dx }));
  }
}

const rowOf = (name: string) =>
  screen.getByText(name).closest<HTMLElement>('[data-swipe-row]')!;

const isOpen = (name: string) => rowOf(name).dataset.swipeRow === 'open';

// A drag starts 10px into the first of four moves, so the row follows from
// there: it moves three quarters of the distance.
const OPEN = -160;
const FULL = -360;

function Messages({
  onSelect,
  extra,
}: {
  onSelect: (action: string) => void;
  extra?: Partial<ListGroupItemAction>;
}) {
  const actionsFor = (name: string): ListGroupItemAction[] => [
    { id: 'pin', label: 'Pin', onSelect: () => onSelect(`pin ${name}`) },
    {
      id: 'delete',
      label: 'Delete',
      intent: 'danger',
      fullSwipe: true,
      onSelect: () => onSelect(`delete ${name}`),
      ...extra,
    },
  ];

  return (
    <ListGroup>
      {['Kari', 'Ola'].map((name) => (
        <ListGroupItem
          key={name}
          title={<LinkOverlay href={`#${name}`}>{name}</LinkOverlay>}
          actions={actionsFor(name)}
        />
      ))}
    </ListGroup>
  );
}

describe('a swipe', () => {
  test('shows the actions, and a tap on one runs it and closes the row', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Messages onSelect={onSelect} />);

    expect(rowOf('Kari')).toHaveAttribute('data-swipe-row', '');
    expect(screen.queryByRole('button', { name: 'Pin' })).toBeNull();

    drag(screen.getByText('Kari'), OPEN);

    expect(isOpen('Kari')).toBe(true);
    expect(rowOf('Kari').style.translate).toBe('-160px');

    await user.click(screen.getByRole('button', { name: 'Pin' }));

    expect(onSelect.mock.calls).toEqual([['pin Kari']]);
    expect(isOpen('Kari')).toBe(false);
    expect(rowOf('Kari').style.translate).toBe('');
    expect(screen.queryByRole('button', { name: 'Pin' })).toBeNull();
  });

  test('that is short slides back, and a quick one opens', () => {
    render(<Messages onSelect={() => {}} />);

    drag(screen.getByText('Kari'), -60);

    expect(isOpen('Kari')).toBe(false);

    drag(screen.getByText('Kari'), -60, { step: 16 });

    expect(isOpen('Kari')).toBe(true);
  });

  test('to the right leaves a closed row, and closes an open one', () => {
    const onMove = vi.fn();
    render(
      <div onPointerMove={onMove}>
        <Messages onSelect={() => {}} />
      </div>,
    );

    drag(screen.getByText('Kari'), 200);

    // The navigation stack around the list gets it.
    expect(onMove).toHaveBeenCalledTimes(4);
    expect(rowOf('Kari').style.translate).toBe('');

    onMove.mockClear();
    drag(screen.getByText('Kari'), OPEN);

    expect(isOpen('Kari')).toBe(true);
    // A drawer around the list does not follow.
    expect(onMove).not.toHaveBeenCalled();

    drag(screen.getByText('Kari'), 200);

    expect(isOpen('Kari')).toBe(false);
    expect(onMove).not.toHaveBeenCalled();
  });

  test.each([
    ['from the edge', true, 5, 200, 1, true],
    ['from the edge, the other way,', true, 20, -60, 0, true],
    ['from the middle', true, 100, 200, 0, false],
    ['from the edge, with no swipe back,', false, 5, 200, 0, false],
  ])(
    'on an open row in a navigation stack %s goes to the right one',
    (_, swipeBack, from, dx, backs, staysOpen) => {
      const onBack = vi.fn();
      render(
        <MobileNavigationStack
          views={[
            { key: 'home', content: 'Home' },
            { key: 'list', content: <Messages onSelect={() => {}} /> },
          ]}
          onBack={onBack}
          swipeBack={swipeBack}
          swipeArea="screen"
        />,
      );
      drag(screen.getByText('Kari'), OPEN);

      expect(isOpen('Kari')).toBe(true);

      drag(screen.getByText('Kari'), dx, { from });

      expect(onBack).toHaveBeenCalledTimes(backs);
      expect(isOpen('Kari')).toBe(staysOpen);
    },
  );

  test('is mirrored in right to left', () => {
    render(
      <div style={{ direction: 'rtl' }}>
        <Messages onSelect={() => {}} />
      </div>,
    );

    drag(screen.getByText('Kari'), -200);

    expect(isOpen('Kari')).toBe(false);

    drag(screen.getByText('Kari'), 160);

    expect(isOpen('Kari')).toBe(true);
    expect(rowOf('Kari').style.translate).toBe('160px');
  });

  test('up or down is a scroll, and so is one the browser takes', () => {
    render(<Messages onSelect={() => {}} />);

    drag(screen.getByText('Kari'), -100, { dy: 200 });

    expect(isOpen('Kari')).toBe(false);

    drag(screen.getByText('Kari'), OPEN, { release: false });
    fireEvent.pointerCancel(screen.getByText('Kari'), pointer());

    expect(isOpen('Kari')).toBe(false);
    expect(rowOf('Kari').style.translate).toBe('');
  });

  test('with a mouse or a second finger does nothing', () => {
    render(<Messages onSelect={() => {}} />);
    const title = screen.getByText('Kari');

    for (const extra of [
      { pointerType: 'mouse' },
      { pointerId: 2, isPrimary: false },
    ]) {
      fireEvent.pointerDown(title, pointer(extra));
      fireEvent.pointerMove(title, pointer({ ...extra, clientX: 200 }));
      fireEvent.pointerMove(title, pointer({ ...extra, clientX: 100 }));
      fireEvent.pointerUp(title, pointer({ ...extra, clientX: 100 }));

      expect(isOpen('Kari')).toBe(false);
    }
  });

  test('in a text field selects text', () => {
    render(
      <ListGroup>
        <ListGroupItem
          title={<Input label="Name" />}
          actions={[{ id: 'pin', label: 'Pin', onSelect: () => {} }]}
        />
      </ListGroup>,
    );

    drag(screen.getByRole('textbox', { name: 'Name' }), OPEN);

    expect(isOpen('Name')).toBe(false);
  });

  test('has a limit without a long swipe', () => {
    render(<Messages onSelect={() => {}} extra={{ fullSwipe: false }} />);

    drag(screen.getByText('Kari'), FULL, { release: false });

    const moved = -parseFloat(rowOf('Kari').style.translate);

    expect(moved).toBeGreaterThan(160);
    expect(moved).toBeLessThan(220);

    fireEvent.pointerUp(screen.getByText('Kari'), pointer());

    expect(rowOf('Kari').style.translate).toBe('-160px');
  });
});

describe('a long swipe', () => {
  test('ticks when it is far enough, and runs its action when let go', () => {
    const onSelect = vi.fn();
    const haptic = vi.fn();
    render(
      <HapticsProvider haptic={haptic}>
        <Messages onSelect={onSelect} />
      </HapticsProvider>,
    );

    drag(screen.getByText('Kari'), FULL, { release: false });

    expect(haptic.mock.calls).toEqual([['impact']]);
    expect(onSelect).not.toHaveBeenCalled();

    fireEvent.pointerUp(screen.getByText('Kari'), pointer());

    expect(onSelect.mock.calls).toEqual([['delete Kari']]);
    expect(isOpen('Kari')).toBe(false);
  });

  test('that goes back does not run it', () => {
    const onSelect = vi.fn();
    render(<Messages onSelect={onSelect} />);

    drag(screen.getByText('Kari'), FULL, { release: false });
    now += 200;
    fireEvent.pointerMove(screen.getByText('Kari'), pointer({ clientX: 60 }));
    now += 200;
    fireEvent.pointerUp(screen.getByText('Kari'), pointer({ clientX: 60 }));

    expect(onSelect).not.toHaveBeenCalled();
    expect(isOpen('Kari')).toBe(true);
  });

  test('never runs a disabled action', () => {
    const onSelect = vi.fn();
    render(<Messages onSelect={onSelect} extra={{ disabled: true }} />);

    drag(screen.getByText('Kari'), FULL);

    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
  });

  test('closes the row also when the action throws', () => {
    const onError = vi.fn((event: ErrorEvent) => event.preventDefault());
    window.addEventListener('error', onError);
    render(
      <Messages
        onSelect={() => {
          throw new Error('Offline');
        }}
      />,
    );

    drag(screen.getByText('Kari'), FULL);
    window.removeEventListener('error', onError);

    expect(onError).toHaveBeenCalledTimes(1);
    expect(isOpen('Kari')).toBe(false);
    expect(rowOf('Kari').style.translate).toBe('');
  });
});

describe('an open row', () => {
  function openKari() {
    drag(screen.getByText('Kari'), OPEN);

    expect(isOpen('Kari')).toBe(true);
  }

  test('closes when another one opens', () => {
    render(<Messages onSelect={() => {}} />);
    openKari();

    drag(screen.getByText('Ola'), OPEN);

    expect(isOpen('Kari')).toBe(false);
    expect(isOpen('Ola')).toBe(true);
  });

  test('closes with a scroll of what it is in', () => {
    render(
      <>
        <div data-testid="other" />
        <Messages onSelect={() => {}} />
      </>,
    );
    openKari();

    fireEvent.scroll(screen.getByTestId('other'));

    expect(isOpen('Kari')).toBe(true);

    fireEvent.scroll(document);

    expect(isOpen('Kari')).toBe(false);
  });

  // The browser scrolls to a button that is behind the edge of the screen.
  describe('with Tab to one of its buttons', () => {
    const SCREEN = 600;
    const deleteButton = () => screen.getByRole('button', { name: 'Delete' });

    const passFrames = (count: number) => {
      for (let i = 0; i < count; i++) {
        vi.advanceTimersToNextFrame();
      }
    };

    /** `bottom` is where the buttons end. */
    async function tabToDelete(bottom: number) {
      const user = userEvent.setup();
      render(
        <div data-testid="scroller" style={{ overflowY: 'auto' }}>
          <Messages onSelect={() => {}} />
        </div>,
      );
      openKari();
      act(() => screen.getByRole('button', { name: 'Pin' }).focus());

      const scroller = screen.getByTestId('scroller');

      for (const element of [document.documentElement, scroller]) {
        vi.spyOn(element, 'clientHeight', 'get').mockReturnValue(SCREEN);
      }
      vi.spyOn(deleteButton(), 'getBoundingClientRect').mockReturnValue(
        new DOMRect(ROW_WIDTH - 80, bottom - 44, 80, 44),
      );
      vi.useFakeTimers({
        toFake: ['requestAnimationFrame', 'cancelAnimationFrame'],
      });

      await user.tab();

      expect(deleteButton()).toHaveFocus();

      return { user, scroller };
    }

    test('stays open for each step of the scroll to it', async () => {
      const { user, scroller } = await tabToDelete(SCREEN + 20);

      for (let step = 0; step < 5; step++) {
        passFrames(6);
        fireEvent.scroll(scroller);
        fireEvent.scroll(document);
      }

      expect(isOpen('Kari')).toBe(true);

      // The page can still scroll when Shift+Tab starts.
      await user.keyboard('{Shift>}');
      fireEvent.scroll(document);

      expect(isOpen('Kari')).toBe(true);
    });

    // Chrome can do it before it tells that the button has focus.
    test('stays open when the page has scrolled to it already', async () => {
      const scrollTop = vi
        .spyOn(document.documentElement, 'scrollTop', 'get')
        .mockReturnValue(0);
      const onKeyDown = () => scrollTop.mockReturnValue(20);
      // After the row has seen the key, and before focus moves.
      window.addEventListener('keydown', onKeyDown, { once: true });

      await tabToDelete(SCREEN);
      fireEvent.scroll(document);

      expect(scrollTop).toHaveReturnedWith(20);
      expect(isOpen('Kari')).toBe(true);
    });

    test('closes with any scroll when it was in view already', async () => {
      await tabToDelete(SCREEN);

      fireEvent.scroll(document);

      expect(isOpen('Kari')).toBe(false);
    });

    test('closes with the next scroll after the one to it', async () => {
      const { scroller } = await tabToDelete(SCREEN + 20);
      fireEvent.scroll(scroller);
      fireEvent(scroller, new Event('scrollend'));

      expect(isOpen('Kari')).toBe(true);

      fireEvent.scroll(scroller);

      expect(isOpen('Kari')).toBe(false);
    });

    // Safari before 26.2 has no `scrollend`.
    test('closes with a scroll some frames after the one to it', async () => {
      await tabToDelete(SCREEN + 20);
      fireEvent.scroll(document);
      passFrames(10);

      expect(isOpen('Kari')).toBe(true);

      fireEvent.scroll(document);

      expect(isOpen('Kari')).toBe(false);
    });

    test.each([
      ['the wheel', () => fireEvent.wheel(deleteButton())],
      ['a finger', () => fireEvent.pointerDown(deleteButton(), pointer())],
      [
        'Page Down',
        () => fireEvent.keyDown(deleteButton(), { key: 'PageDown' }),
      ],
    ])('closes at once when the user scrolls with %s', async (_, start) => {
      await tabToDelete(SCREEN + 20);

      start();

      expect(isOpen('Kari')).toBe(true);

      fireEvent.scroll(document);

      expect(isOpen('Kari')).toBe(false);
    });
  });

  test('closes with Escape, and only that', () => {
    const onKeyDown = vi.fn();
    render(
      <div role="presentation" onKeyDown={onKeyDown}>
        <Messages onSelect={() => {}} />
      </div>,
    );
    openKari();

    fireEvent.keyDown(screen.getByText('Kari'), { key: 'Escape' });

    expect(isOpen('Kari')).toBe(false);
    expect(onKeyDown).not.toHaveBeenCalled();

    fireEvent.keyDown(screen.getByText('Kari'), { key: 'Escape' });

    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });

  test('closes with a tap in the list, which opens no link', () => {
    render(<Messages onSelect={() => {}} />);
    const tap = (name: string) => {
      const title = screen.getByText(name);
      fireEvent.pointerDown(title, pointer());
      fireEvent.pointerUp(title, pointer());
      // False when it is prevented.
      return fireEvent.click(title, { detail: 1 });
    };
    openKari();

    expect(tap('Ola')).toBe(false);
    expect(isOpen('Kari')).toBe(false);

    openKari();

    expect(tap('Kari')).toBe(false);
    expect(isOpen('Kari')).toBe(false);
    expect(tap('Kari')).toBe(true);
  });

  test('gives focus on a button to the menu button when it closes', () => {
    render(<Messages onSelect={() => {}} />);
    openKari();

    act(() => screen.getByRole('button', { name: 'Pin' }).focus());
    fireEvent.scroll(document);

    expect(screen.getByRole('button', { name: 'Actions Kari' })).toHaveFocus();
  });

  test('closes when it gets no actions, and keeps its content', async () => {
    const user = userEvent.setup();

    function Row() {
      const [canPin, setCanPin] = useState(true);
      return (
        <>
          <ListGroup>
            <ListGroupItem
              title="Kari"
              actions={
                canPin ? [{ id: 'pin', label: 'Pin', onSelect: () => {} }] : []
              }
            >
              <input aria-label="Note" />
            </ListGroupItem>
          </ListGroup>
          <button onClick={() => setCanPin((value) => !value)}>Toggle</button>
        </>
      );
    }
    render(<Row />);
    const note = screen.getByLabelText('Note');
    await user.type(note, 'Hi');
    openKari();

    await user.click(screen.getByRole('button', { name: 'Toggle' }));

    expect(screen.getByRole('listitem').style.translate).toBe('');
    expect(screen.queryByRole('button', { name: 'Pin' })).toBeNull();
    expect(screen.getByLabelText('Note')).toBe(note);

    await user.click(screen.getByRole('button', { name: 'Toggle' }));

    expect(isOpen('Kari')).toBe(false);
    expect(note).toHaveValue('Hi');
  });

  test('leaves no listeners when it is removed', () => {
    const { unmount } = render(
      <StrictMode>
        <Messages onSelect={() => {}} />
      </StrictMode>,
    );
    openKari();

    unmount();
    render(<Messages onSelect={() => {}} />);
    drag(screen.getByText('Ola'), OPEN);
    fireEvent.scroll(document);

    expect(isOpen('Ola')).toBe(false);
  });
});

describe('the menu', () => {
  const menu = (name: string) =>
    screen.findByRole('menu', { name: `Actions ${name}` });

  test('opens with a right click, and runs an action', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Messages onSelect={onSelect} />);

    await user.pointer({
      keys: '[MouseRight]',
      target: screen.getByText('Ola'),
    });

    expect(await menu('Ola')).toBeVisible();

    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));

    expect(onSelect.mock.calls).toEqual([['delete Ola']]);

    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });

  test('opens with a long press, which does not open the link', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const haptic = vi.fn();
    const onContextMenu = vi.fn();
    render(
      <div role="presentation" onContextMenu={onContextMenu}>
        <HapticsProvider haptic={haptic}>
          <Messages onSelect={() => {}} />
        </HapticsProvider>
      </div>,
    );
    const title = screen.getByText('Kari');

    fireEvent.pointerDown(title, pointer());
    await act(() => vi.advanceTimersByTimeAsync(400));

    expect(screen.queryByRole('menu')).toBeNull();

    await act(() => vi.advanceTimersByTimeAsync(200));

    expect(await menu('Kari')).toBeVisible();
    // Android sends this too, and then the click when the finger lifts. It
    // must not reach the page, as Ariakit closes the menu when it does.
    expect(fireEvent.contextMenu(title)).toBe(false);
    expect(onContextMenu).not.toHaveBeenCalled();

    fireEvent.pointerUp(title, pointer());

    expect(fireEvent.click(title, { detail: 1 })).toBe(false);

    await act(() => vi.advanceTimersByTimeAsync(300));

    expect(await menu('Kari')).toBeVisible();
    expect(haptic.mock.calls).toEqual([['impact']]);
  });

  test('does not open when the finger moves or lifts', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<Messages onSelect={() => {}} />);
    const title = screen.getByText('Kari');

    fireEvent.pointerDown(title, pointer());
    fireEvent.pointerMove(title, pointer({ clientY: 60 }));
    await act(() => vi.advanceTimersByTimeAsync(700));
    fireEvent.pointerUp(title, pointer());

    fireEvent.pointerDown(title, pointer());
    fireEvent.pointerUp(title, pointer());
    await act(() => vi.advanceTimersByTimeAsync(700));

    expect(screen.queryByRole('menu')).toBeNull();
  });

  test('leaves the menu of the browser to fields and other links in the row', async () => {
    render(
      <ListGroup>
        <ListGroupItem
          title="Kari"
          description={<a href="#shop">Shop</a>}
          end={<input aria-label="Amount" />}
          actions={[{ id: 'pin', label: 'Pin', onSelect: () => {} }]}
        />
      </ListGroup>,
    );

    expect(fireEvent.contextMenu(screen.getByText('Shop'))).toBe(true);
    expect(fireEvent.contextMenu(screen.getByLabelText('Amount'))).toBe(true);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(fireEvent.contextMenu(screen.getByText('Kari'))).toBe(false);
    expect(await menu('Kari')).toBeVisible();
  });

  test('calls the handlers of the app first, and they can stop it', () => {
    const onContextMenu = vi.fn((event: React.MouseEvent) =>
      event.preventDefault(),
    );
    const onPointerDown = vi.fn();
    render(
      <ListGroup>
        <ListGroupItem
          title="Kari"
          onContextMenu={onContextMenu}
          onPointerDown={onPointerDown}
          actions={[{ id: 'pin', label: 'Pin', onSelect: () => {} }]}
        />
      </ListGroup>,
    );

    fireEvent.contextMenu(screen.getByText('Kari'));
    drag(screen.getByText('Kari'), OPEN);

    expect(onContextMenu).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(onPointerDown).toHaveBeenCalledTimes(1);
    expect(isOpen('Kari')).toBe(true);
  });

  test('opens from its button with the keyboard, and gives focus back', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Messages onSelect={onSelect} />);

    await user.tab();
    await user.tab();

    const button = screen.getByRole('button', { name: 'Actions Kari' });

    expect(button).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(await menu('Kari')).toBeVisible();
    expect(button).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{Escape}');

    await waitFor(() => expect(button).toHaveFocus());

    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  test('has a Norwegian name', () => {
    render(
      <LocaleProvider locale="nb-NO">
        <Messages onSelect={() => {}} />
      </LocaleProvider>,
    );

    expect(
      screen.getByRole('button', { name: 'Handlinger Kari' }),
    ).toBeInTheDocument();
  });
});

describe('a row that is a link itself', () => {
  test('keeps the buttons outside the link', async () => {
    const user = userEvent.setup();
    const ref = vi.fn();
    render(
      <ListGroup as="div">
        <ListGroupItem
          as="a"
          href="#kari"
          ref={ref}
          className="mine"
          title="Kari"
          actions={[{ id: 'pin', label: 'Pin', onSelect: () => {} }]}
        />
      </ListGroup>,
    );
    const link = screen.getByRole('link', { name: 'Kari' });

    expect(link).toHaveClass('mine');
    expect(ref).toHaveBeenCalledWith(link);
    expect(link.querySelector('button')).toBeNull();

    drag(link, OPEN);

    expect(isOpen('Kari')).toBe(true);
    expect(screen.getByRole('button', { name: 'Pin' }).closest('a')).toBeNull();

    await user.click(document.body);

    expect(fireEvent.contextMenu(link)).toBe(false);
    expect(
      await screen.findByRole('menu', { name: 'Actions Kari' }),
    ).toBeVisible();
  });

  test.each([
    ['ul', 'LI'],
    ['div', 'DIV'],
  ] as const)(
    'as a component, in a %s the row moves in a %s',
    (as, tagName) => {
      const Custom = (props: React.ComponentProps<'li'>) =>
        as === 'ul' ? <li {...props} /> : <a href="#kari">{props.children}</a>;
      render(
        <ListGroup as={as as 'ul'}>
          <ListGroupItem
            as={Custom}
            title="Kari"
            actions={[{ id: 'pin', label: 'Pin', onSelect: () => {} }]}
          />
        </ListGroup>,
      );

      expect(rowOf('Kari').tagName).toBe(tagName);
    },
  );
});

test('a list in a row has its own rows', () => {
  render(
    <ListGroup>
      <ListGroupItem
        title="Outer"
        actions={[{ id: 'pin', label: 'Pin', onSelect: () => {} }]}
      >
        <ListGroup>
          <ListGroupItem
            title="Inner"
            actions={[{ id: 'pin', label: 'Pin', onSelect: () => {} }]}
          />
        </ListGroup>
      </ListGroupItem>
    </ListGroup>,
  );

  drag(screen.getByText('Inner'), OPEN);

  expect(isOpen('Inner')).toBe(true);
  expect(isOpen('Outer')).toBe(false);
});

describe('while the row slides', () => {
  /** Slides that end when the test says so, like in a browser. */
  function stubSlides() {
    const slides: { end: () => void }[] = [];

    Element.prototype.getAnimations = function getAnimations(
      this: HTMLElement,
    ) {
      if (this.dataset.rowSlide !== 'on') {
        return [];
      }
      const finished = new Promise<Animation>((resolve) =>
        slides.push({ end: () => resolve({} as Animation) }),
      );
      return [
        { transitionProperty: 'background-color' },
        { transitionProperty: 'translate', finished },
      ] as unknown as Animation[];
    };
    return slides;
  }

  afterEach(() => {
    delete (Element.prototype as Partial<Element>).getAnimations;
  });

  test('the buttons stay until it is back in place', async () => {
    const slides = stubSlides();
    render(<Messages onSelect={() => {}} />);
    drag(screen.getByText('Kari'), OPEN);
    await act(async () => slides[0].end());

    expect(rowOf('Kari').dataset.rowSlide).toBeUndefined();

    fireEvent.scroll(document);

    expect(isOpen('Kari')).toBe(false);
    expect(screen.getByText('Pin').closest('[inert]')).not.toBeNull();

    await act(async () => slides[1].end());

    expect(screen.queryByText('Pin')).toBeNull();
  });

  test('a new swipe keeps the buttons when the old slide ends', async () => {
    const slides = stubSlides();
    render(<Messages onSelect={() => {}} />);
    drag(screen.getByText('Kari'), OPEN);
    fireEvent.scroll(document);

    drag(screen.getByText('Kari'), OPEN);
    await act(async () => slides[1].end());

    expect(isOpen('Kari')).toBe(true);
    expect(screen.getByRole('button', { name: 'Pin' })).toBeInTheDocument();
  });

  test('it does not slide with reduced motion', () => {
    const slides = stubSlides();
    window.matchMedia = (query) =>
      Object.assign(matchMedia(query), {
        matches: query.includes('reduced-motion'),
      });
    render(<Messages onSelect={() => {}} />);

    drag(screen.getByText('Kari'), OPEN);

    expect(slides).toHaveLength(0);
    expect(isOpen('Kari')).toBe(true);
  });
});

test('an open row moves when its buttons get wider', () => {
  const { rerender } = render(<Messages onSelect={() => {}} />);
  drag(screen.getByText('Kari'), OPEN);

  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(
    function offsetWidth(this: HTMLElement) {
      return this.hasAttribute('data-swipe-row') ? ROW_WIDTH : 199;
    },
  );
  rerender(<Messages onSelect={() => {}} extra={{ label: 'Delete it' }} />);

  expect(rowOf('Kari').style.translate).toBe('-200px');
});

test('a second finger does not move the row or let it go', () => {
  render(<Messages onSelect={() => {}} />);
  const title = screen.getByText('Kari');
  const other = { pointerId: 2, isPrimary: false, clientX: 10 };
  drag(title, OPEN, { release: false });

  fireEvent.pointerMove(title, pointer(other));
  fireEvent.pointerUp(title, pointer(other));
  fireEvent.pointerCancel(title, pointer(other));

  expect(rowOf('Kari').style.translate).toBe('-120px');
  expect(isOpen('Kari')).toBe(false);

  now += 200;
  fireEvent.pointerUp(title, pointer());

  expect(isOpen('Kari')).toBe(true);
});

test('a touch that the browser takes before a swipe changes nothing', () => {
  render(<Messages onSelect={() => {}} />);
  const title = screen.getByText('Kari');

  fireEvent.pointerDown(title, pointer());
  fireEvent.pointerCancel(title, pointer());
  fireEvent.pointerMove(title, pointer({ clientX: 100 }));

  expect(rowOf('Kari').style.translate).toBe('');
});

test('a row without a title is named by its content', () => {
  render(
    <ListGroup>
      <ListGroupItem
        actions={[
          {
            id: 'pin',
            label: 'Pin',
            icon: <svg data-testid="icon" />,
            onSelect: () => {},
          },
        ]}
      >
        Kari
      </ListGroupItem>
    </ListGroup>,
  );

  expect(
    screen.getByRole('button', { name: 'Actions Kari' }),
  ).toBeInTheDocument();

  drag(screen.getByText('Kari'), OPEN);

  expect(screen.getByRole('button', { name: 'Pin' })).toContainElement(
    screen.getByTestId('icon'),
  );
});

test('a finger that shakes a little still taps', () => {
  render(<Messages onSelect={() => {}} />);
  const title = screen.getByText('Kari');

  fireEvent.pointerDown(title, pointer());
  fireEvent.pointerMove(title, pointer({ clientX: 295 }));
  fireEvent.pointerUp(title, pointer({ clientX: 295 }));

  expect(fireEvent.click(title, { detail: 1 })).toBe(true);
});

test('a part that scrolls sideways keeps its swipe', () => {
  render(
    <ListGroup>
      <ListGroupItem
        title="Kari"
        description={<span style={{ overflowX: 'auto' }}>Photos</span>}
        actions={[{ id: 'pin', label: 'Pin', onSelect: () => {} }]}
      />
    </ListGroup>,
  );
  vi.spyOn(screen.getByText('Photos'), 'scrollWidth', 'get').mockReturnValue(
    900,
  );

  drag(screen.getByText('Photos'), OPEN);

  expect(isOpen('Kari')).toBe(false);

  drag(screen.getByText('Kari'), OPEN);

  expect(isOpen('Kari')).toBe(true);
});

test('a screen reader can press a link right after a swipe', () => {
  render(<Messages onSelect={() => {}} />);

  drag(screen.getByText('Kari'), OPEN);

  // Its click has no detail, and is not the one from the swipe.
  expect(fireEvent.click(screen.getByText('Ola'), { detail: 0 })).toBe(true);
  expect(fireEvent.click(screen.getByText('Ola'), { detail: 1 })).toBe(false);
});

test('another key than Escape leaves the row open', () => {
  render(<Messages onSelect={() => {}} />);
  drag(screen.getByText('Kari'), OPEN);

  fireEvent.keyDown(document.body, { key: 'a' });

  expect(isOpen('Kari')).toBe(true);
});

describe('the finger that opened the menu', () => {
  test.each([
    ['a hold', () => {}],
    [
      'the long press of the browser',
      () => fireEvent.contextMenu(screen.getByText('Kari')),
    ],
  ])(
    'does not move a sheet around the list, after %s',
    async (_, longPress) => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const onMove = vi.fn();
      render(
        <div onPointerMove={onMove}>
          <Messages onSelect={() => {}} />
        </div>,
      );
      const title = screen.getByText('Kari');
      const move = (extra?: object) =>
        fireEvent.pointerMove(title, pointer({ clientY: 200, ...extra }));

      fireEvent.pointerDown(title, pointer());
      longPress();
      await act(() => vi.advanceTimersByTimeAsync(500));
      move();

      expect(onMove).not.toHaveBeenCalled();

      // Another finger is not stopped, and nor is this one when it is back.
      move({ pointerId: 2, isPrimary: false });

      expect(onMove).toHaveBeenCalledTimes(1);

      fireEvent.pointerUp(title, pointer());
      move();

      expect(onMove).toHaveBeenCalledTimes(2);
    },
  );

  test.each([
    ['', () => {}],
    [
      ', also when the browser cancels the pointer',
      () => fireEvent.pointerCancel(screen.getByText('Kari'), pointer()),
    ],
  ])('does not refresh the page%s', async (_, afterHold) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onRefresh = vi.fn();
    render(
      <PullToRefresh onRefresh={onRefresh}>
        <Messages onSelect={() => {}} />
      </PullToRefresh>,
    );
    const title = screen.getByText('Kari');
    const at = (clientY: number) => ({ touches: [{ clientX: 300, clientY }] });

    const pull = async (hold: () => unknown) => {
      fireEvent.pointerDown(title, pointer());
      fireEvent.touchStart(title, at(20));
      await hold();
      fireEvent.touchMove(title, at(120));
      fireEvent.touchMove(title, at(320));
      fireEvent.pointerUp(title, pointer());
      fireEvent.touchEnd(title, { touches: [] });
    };

    await pull(async () => {
      await act(() => vi.advanceTimersByTimeAsync(500));
      afterHold();
    });

    expect(await screen.findByRole('menu')).toBeVisible();
    expect(onRefresh).not.toHaveBeenCalled();

    // Without a hold it does.
    await pull(() => {});

    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  test('moves it again when the end of the touch never came', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onMove = vi.fn();
    render(
      <div onPointerMove={onMove}>
        <Messages onSelect={() => {}} />
      </div>,
    );
    fireEvent.pointerDown(screen.getByText('Kari'), pointer());
    await act(() => vi.advanceTimersByTimeAsync(500));

    fireEvent.pointerDown(document.body, pointer());
    fireEvent.pointerMove(screen.getByText('Ola'), pointer());

    expect(onMove).toHaveBeenCalledTimes(1);
  });
});

describe('the long press of the browser', () => {
  test('opens the menu once when it comes first', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const haptic = vi.fn();
    render(
      <HapticsProvider haptic={haptic}>
        <Messages onSelect={() => {}} />
      </HapticsProvider>,
    );
    const title = screen.getByText('Kari');

    fireEvent.pointerDown(title, pointer());
    fireEvent.contextMenu(title, { clientX: 300, clientY: 20 });
    await act(() => vi.advanceTimersByTimeAsync(700));
    fireEvent.pointerUp(title, pointer());

    expect(
      await screen.findByRole('menu', { name: 'Actions Kari' }),
    ).toBeVisible();
    expect(haptic).toHaveBeenCalledTimes(1);
    expect(fireEvent.click(title, { detail: 1 })).toBe(false);
  });

  test('does nothing in a swipe', () => {
    render(<Messages onSelect={() => {}} />);
    drag(screen.getByText('Kari'), OPEN, { release: false });

    fireEvent.contextMenu(screen.getByText('Kari'));

    expect(screen.queryByRole('menu')).toBeNull();
    expect(rowOf('Kari').style.translate).toBe('-120px');
  });
});

test('the menu closes with a tap outside, or when the actions go away', async () => {
  const user = userEvent.setup();
  const row = (actions: ListGroupItemAction[]) => (
    <ListGroup>
      <ListGroupItem title="Kari" actions={actions} />
    </ListGroup>
  );
  const pin = [{ id: 'pin', label: 'Pin', icon: <svg />, onSelect: () => {} }];
  const { rerender } = render(row(pin));
  const open = async () => {
    fireEvent.contextMenu(screen.getByText('Kari'), { clientX: 9, clientY: 9 });
    return screen.findByRole('menu');
  };
  const menu = await open();

  await user.click(
    document.querySelector(`[data-backdrop="${menu.id}"]`) as Element,
  );

  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());

  await open();
  rerender(row([]));

  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());

  rerender(row(pin));

  expect(screen.queryByRole('menu')).toBeNull();
});

describe('an action that asks with useConfirm', () => {
  function Row() {
    const confirm = useConfirm();
    return (
      <ListGroup>
        <ListGroupItem
          title={<LinkOverlay href="#kari">Kari</LinkOverlay>}
          actions={[
            {
              id: 'delete',
              label: 'Delete',
              onSelect: () => void confirm({ title: 'Delete it?' }),
            },
          ]}
        />
      </ListGroup>
    );
  }

  /** Ariakit only moves focus to elements that take up room. */
  function renderRow() {
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(
      () => [new DOMRect(0, 0, 100, 20)] as unknown as DOMRectList,
    );
    render(
      <ConfirmProvider>
        <Row />
      </ConfirmProvider>,
    );
  }

  async function cancel(user: ReturnType<typeof userEvent.setup>) {
    await screen.findByRole('dialog', { name: 'Delete it?' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  }

  test('gives focus back to the menu button with the keyboard', async () => {
    const user = userEvent.setup();
    renderRow();
    await user.tab();
    await user.tab();
    await user.keyboard('{Enter}');
    await screen.findByRole('menu');
    await user.keyboard('{Enter}');

    await cancel(user);

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Actions Kari' }),
      ).toHaveFocus(),
    );
  });

  test('gives focus back to the menu button after a right click', async () => {
    const user = userEvent.setup();
    renderRow();
    await user.tab();
    fireEvent.contextMenu(screen.getByText('Kari'), { clientX: 9, clientY: 9 });
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));

    await cancel(user);

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Actions Kari' }),
      ).toHaveFocus(),
    );
  });
});

describe('when the actions change under the finger', () => {
  function List({ actions }: { actions: ListGroupItemAction[] }) {
    return (
      <ListGroup>
        <ListGroupItem title="Kari" actions={actions} />
      </ListGroup>
    );
  }

  const action = (
    id: string,
    onSelect: () => void,
    extra?: Partial<ListGroupItemAction>,
  ): ListGroupItemAction => ({
    id,
    label: id,
    fullSwipe: true,
    onSelect,
    ...extra,
  });

  test.each([
    ['is replaced', (remove: () => void) => [action('delete', remove)]],
    [
      'is disabled',
      (remove: () => void, archive: () => void) => [
        action('archive', archive, { disabled: true }),
        action('delete', remove),
      ],
    ],
    [
      'can no longer be swiped to',
      (remove: () => void, archive: () => void) => [
        action('archive', archive, { fullSwipe: false }),
        action('delete', remove),
      ],
    ],
  ])('a long swipe runs nothing when its action %s', (_, next) => {
    const archive = vi.fn();
    const remove = vi.fn();
    const haptic = vi.fn();
    const list = (actions: ListGroupItemAction[]) => (
      <HapticsProvider haptic={haptic}>
        <List actions={actions} />
      </HapticsProvider>
    );
    const { rerender } = render(
      list([action('archive', archive), action('delete', remove)]),
    );
    const title = screen.getByText('Kari');
    drag(title, FULL, { release: false });
    rerender(list(next(remove, archive)));

    // A small move further out does not choose the new one either.
    now += 200;
    fireEvent.pointerMove(title, pointer({ clientX: -70 }));
    now += 200;
    fireEvent.pointerUp(title, pointer({ clientX: -70 }));

    expect(archive).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(haptic).toHaveBeenCalledTimes(1);
    expect(isOpen('Kari')).toBe(true);
  });

  test('back and out again chooses the new one, with a tick', () => {
    const remove = vi.fn();
    const haptic = vi.fn();
    const list = (actions: ListGroupItemAction[]) => (
      <HapticsProvider haptic={haptic}>
        <List actions={actions} />
      </HapticsProvider>
    );
    const { rerender } = render(list([action('archive', () => {})]));
    const title = screen.getByText('Kari');
    drag(title, FULL, { release: false });
    rerender(list([action('delete', remove)]));

    fireEvent.pointerMove(title, pointer({ clientX: 100 }));
    fireEvent.pointerMove(title, pointer({ clientX: -60 }));

    expect(haptic).toHaveBeenCalledTimes(2);

    fireEvent.pointerUp(title, pointer({ clientX: -60 }));

    expect(remove).toHaveBeenCalledTimes(1);
  });

  test('the same action runs its newest onSelect, also with another before it', () => {
    const old = vi.fn();
    const newest = vi.fn();
    const other = vi.fn();
    const { rerender } = render(<List actions={[action('archive', old)]} />);
    drag(screen.getByText('Kari'), FULL, { release: false });

    rerender(
      <List actions={[action('other', other), action('archive', newest)]} />,
    );
    fireEvent.pointerUp(screen.getByText('Kari'), pointer());

    expect(old).not.toHaveBeenCalled();
    expect(other).not.toHaveBeenCalled();
    expect(newest).toHaveBeenCalledTimes(1);
  });
});

describe('an open row and the keyboard', () => {
  test('focus on the content of a row closes it, and on a button not', () => {
    render(<Messages onSelect={() => {}} />);

    for (const name of ['Kari', 'Ola']) {
      drag(screen.getByText('Kari'), OPEN);
      act(() => screen.getByRole('button', { name: 'Delete' }).focus());

      expect(isOpen('Kari')).toBe(true);

      act(() => screen.getByRole('link', { name }).focus());

      expect(isOpen('Kari')).toBe(false);
      expect(screen.getByRole('link', { name })).toHaveFocus();
    }
  });

  test('one Escape closes the menu of another row', async () => {
    const user = userEvent.setup();
    render(<Messages onSelect={() => {}} />);
    drag(screen.getByText('Kari'), OPEN);

    // A screen reader can press the button without focus on it.
    fireEvent.click(screen.getByRole('button', { name: 'Actions Ola' }));

    expect(await screen.findByRole('menu')).toBeVisible();
    expect(isOpen('Kari')).toBe(false);

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });
});

test('the menu closes when its action throws, and the app gets the error', async () => {
  const onError = vi.fn((event: ErrorEvent) => event.preventDefault());
  const user = userEvent.setup();
  render(
    <Messages
      onSelect={() => {
        throw new Error('Offline');
      }}
    />,
  );
  const button = screen.getByRole('button', { name: 'Actions Kari' });
  act(() => button.focus());
  await user.keyboard('{Enter}');
  await screen.findByRole('menu');

  window.addEventListener('error', onError);
  await user.keyboard('{Enter}');
  window.removeEventListener('error', onError);

  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());

  expect(onError).toHaveBeenCalledTimes(1);
  expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(document.querySelector('[data-backdrop]')).toBeNull();
});

describe('the style of the app on a row', () => {
  const row = (style: React.CSSProperties, actions = true) => (
    <ListGroup>
      <ListGroupItem
        title="Kari"
        style={style}
        actions={
          actions ? [{ id: 'pin', label: 'Pin', onSelect: () => {} }] : []
        }
      />
    </ListGroup>
  );
  const own = { transition: 'opacity 1s', translate: '10px 5px' };
  const styleOf = (name: string) => {
    const { transition, translate } = screen
      .getByText(name)
      .closest('li')!.style;
    return { transition, translate };
  };

  test('is back after a swipe, a touch that is taken, and without actions', () => {
    const { rerender } = render(row(own));
    const title = screen.getByText('Kari');
    drag(title, OPEN);

    // The row moves from where the app has it.
    expect(styleOf('Kari')).toEqual({ ...own, translate: '-150px 5px' });

    fireEvent.keyDown(title, { key: 'Escape' });

    expect(styleOf('Kari')).toEqual(own);

    drag(title, OPEN, { release: false });
    fireEvent.pointerCancel(title, pointer());

    expect(styleOf('Kari')).toEqual(own);

    drag(title, OPEN);
    rerender(row(own, false));

    expect(styleOf('Kari')).toEqual(own);
  });

  test('that is new while the row is open stays', () => {
    const { rerender } = render(row(own));
    drag(screen.getByText('Kari'), OPEN);

    const next = { transition: 'color 2s', translate: '20px' };
    rerender(row(next));
    fireEvent.scroll(document);

    expect(styleOf('Kari')).toEqual(next);
  });
});

test('a row with no room for its buttons shows the one of a long swipe and More', async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  const names = ['Pin', 'Read', 'Archive', 'Move', 'Delete'];
  // 50px each, in a row of 200px, so 160px for the buttons.
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(
    function offsetWidth(this: HTMLElement) {
      if (this.hasAttribute('data-swipe-row')) {
        return 200;
      }
      return this.matches('button')
        ? 50
        : this.querySelectorAll('button:not([hidden])').length * 50;
    },
  );
  render(
    <ListGroup>
      <ListGroupItem
        title="Kari"
        actions={names.map((label) => ({
          id: label,
          label,
          fullSwipe: label === 'Archive',
          onSelect: () => onSelect(label),
        }))}
      />
    </ListGroup>,
  );

  drag(screen.getByText('Kari'), -130);

  const buttons = Array.from(
    document.querySelectorAll('[data-row-actions]:not([hidden], [id])'),
    (button) => button.textContent,
  );

  expect(buttons).toEqual(['More', 'Archive', 'Delete']);

  await user.click(screen.getByRole('button', { name: 'More' }));

  expect(isOpen('Kari')).toBe(false);
  expect(await screen.findAllByRole('menuitem')).toHaveLength(5);

  await user.click(screen.getByRole('menuitem', { name: 'Pin' }));

  expect(onSelect.mock.calls).toEqual([['Pin']]);
});

test('a row without actions in a row with them does not use those', () => {
  vi.useFakeTimers();
  const onSelect = vi.fn();
  const inner = (name: string, actions?: ListGroupItemAction[]) => (
    <ListGroup>
      <ListGroupItem title={name} actions={actions} />
    </ListGroup>
  );
  render(
    <ListGroup>
      <ListGroupItem
        title="Order"
        actions={[{ id: 'delete', label: 'Delete', fullSwipe: true, onSelect }]}
      >
        {inner('Omitted')}
        {inner('Empty', [])}
      </ListGroupItem>
    </ListGroup>,
  );

  for (const name of ['Omitted', 'Empty']) {
    const title = screen.getByText(name);
    drag(title, FULL);
    fireEvent.pointerDown(title, pointer());
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    fireEvent.pointerUp(title, pointer());

    // The browser's own menu.
    expect(fireEvent.contextMenu(title, { clientX: 9, clientY: 9 })).toBe(true);
    expect(isOpen('Order')).toBe(false);
    expect(screen.queryByRole('menu')).toBeNull();
  }

  expect(onSelect).not.toHaveBeenCalled();

  drag(screen.getByText('Order'), FULL);

  expect(onSelect).toHaveBeenCalledTimes(1);
});

test('the buttons and the menu do not count as a click on the row', async () => {
  const user = userEvent.setup();
  const onRow = vi.fn();
  const onSelect = vi.fn();
  render(
    <ListGroup>
      <ListGroupItem
        title="Kari"
        onClick={onRow}
        actions={[{ id: 'pin', label: 'Pin', onSelect }]}
      />
    </ListGroup>,
  );

  act(() => screen.getByRole('button', { name: 'Actions Kari' }).focus());
  await user.keyboard('{Enter}');
  await user.click(await screen.findByRole('menuitem', { name: 'Pin' }));
  drag(screen.getByText('Kari'), OPEN);
  await user.click(screen.getByRole('button', { name: 'Pin' }));

  expect(onSelect).toHaveBeenCalledTimes(2);
  expect(onRow).not.toHaveBeenCalled();

  await user.click(screen.getByText('Kari'));

  expect(onRow).toHaveBeenCalledTimes(1);
});

describe('focus that is in the row when it opens', () => {
  const list = (disabled = false) => (
    <ListGroup>
      <ListGroupItem
        start={<button>Start</button>}
        title="Kari"
        actions={[{ id: 'pin', label: 'Pin', disabled, onSelect: () => {} }]}
      />
    </ListGroup>
  );

  test('goes to the first button, and back when it closes', () => {
    render(list());
    const start = screen.getByRole('button', { name: 'Start' });
    act(() => start.focus());

    drag(screen.getByText('Kari'), OPEN);

    expect(isOpen('Kari')).toBe(true);
    expect(screen.getByRole('button', { name: 'Pin' })).toHaveFocus();

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });

    expect(start).toHaveFocus();
  });

  test('is dropped when no button can have it', () => {
    render(list(true));
    act(() => screen.getByRole('button', { name: 'Start' }).focus());

    drag(screen.getByText('Kari'), OPEN);

    expect(isOpen('Kari')).toBe(true);
    expect(document.body).toHaveFocus();
  });
});

test('a row that is another element starts closed, and can be swiped', async () => {
  const user = userEvent.setup();
  const list = (as: 'div' | 'section') => (
    <ListGroup as="div">
      <ListGroupItem
        as={as}
        title="Kari"
        actions={[{ id: 'pin', label: 'Pin', onSelect: () => {} }]}
      />
    </ListGroup>
  );
  const { rerender } = render(list('div'));
  drag(screen.getByText('Kari'), OPEN);

  rerender(list('section'));

  expect(isOpen('Kari')).toBe(false);
  expect(screen.queryByRole('button', { name: 'Pin' })).toBeNull();

  drag(screen.getByText('Kari'), OPEN);

  expect(isOpen('Kari')).toBe(true);
  expect(rowOf('Kari').style.translate).toBe('-160px');

  // Also an open menu goes with the old element.
  fireEvent.keyDown(document.body, { key: 'Escape' });
  act(() => screen.getByRole('button', { name: 'Actions Kari' }).focus());
  await user.keyboard('{Enter}');
  await screen.findByRole('menu');
  rerender(list('div'));

  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
});
