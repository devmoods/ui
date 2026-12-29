import styles from './Tooltip.module.scss';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createPortal } from 'react-dom';

import { Button } from './Button';
import { watchDialogEscape } from './testDialogEscape';
import { createTheme } from './theme';
import { ThemeScope } from './ThemeScope';
import { Tooltip } from './Tooltip';

const isShown = () =>
  screen.queryByRole('tooltip', { hidden: true }) != null &&
  !screen.getByRole('tooltip', { hidden: true }).hidden;

const touch = (element: Element, type: 'pointerDown' | 'pointerUp') =>
  fireEvent[type](element, {
    pointerType: 'touch',
    pointerId: 1,
    clientX: 10,
    clientY: 10,
  });

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
});

test('<Tooltip /> shows on hover', async () => {
  render(
    <Tooltip title="Tooltip content">
      <a href="/">Hello</a>
    </Tooltip>,
  );

  expect(isShown()).toBe(false);

  await userEvent.hover(screen.getByRole('link'));
  await act(() => vi.advanceTimersByTimeAsync(500));

  expect(screen.getByRole('tooltip')).toHaveTextContent('Tooltip content');
});

test('<Tooltip /> wraps text in a span', () => {
  const { container } = render(<Tooltip title="Title">Text</Tooltip>);

  expect(container.querySelector('span')).toHaveTextContent('Text');
});

test.each([undefined, null, false, ''])(
  '<Tooltip /> with title %j shows nothing and lets a long press click',
  async (title) => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onClick = vi.fn();
    render(
      <Tooltip title={title}>
        <button type="button" onClick={onClick}>
          Reset
        </button>
      </Tooltip>,
    );
    const button = screen.getByRole('button');

    await user.hover(button);
    await act(() => vi.advanceTimersByTimeAsync(500));

    expect(isShown()).toBe(false);

    await user.pointer({ keys: '[TouchA>]', target: button });
    await act(() => vi.advanceTimersByTimeAsync(600));

    expect(isShown()).toBe(false);

    await user.pointer({ keys: '[/TouchA]', target: button });

    expect(onClick).toHaveBeenCalledTimes(1);
  },
);

test('<Tooltip /> with an empty title stays closed on keyboard focus', async () => {
  // Real timers: Ariakit updates on focus in a timer, which fake timers run
  // outside act.
  vi.useRealTimers();
  const user = userEvent.setup();
  render(
    <>
      <Tooltip title="Save the draft">
        <button type="button">Save</button>
      </Tooltip>
      <Tooltip title="">
        <button type="button">Reset</button>
      </Tooltip>
    </>,
  );

  // Focus from the keyboard shows the first tooltip.
  await user.tab();

  expect(await screen.findByRole('tooltip')).toHaveTextContent(
    'Save the draft',
  );

  // The second has no title. Its focus must not open it, so the first
  // still waits for the delay on the next hover.
  await user.tab();

  expect(screen.getByRole('button', { name: 'Reset' })).toHaveFocus();

  await waitFor(() => expect(isShown()).toBe(false));
  await user.hover(screen.getByRole('button', { name: 'Save' }));

  expect(isShown()).toBe(false);
  expect(await screen.findByRole('tooltip')).toHaveTextContent(
    'Save the draft',
  );
});

test('<Tooltip /> closes when the title goes away, and keeps the child', async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const { rerender } = render(
    <Tooltip title="Reset state">
      <input aria-label="Name" />
    </Tooltip>,
  );
  const input = screen.getByRole('textbox');
  await user.hover(input);
  await act(() => vi.advanceTimersByTimeAsync(500));

  expect(isShown()).toBe(true);

  rerender(
    <Tooltip title="">
      <input aria-label="Name" />
    </Tooltip>,
  );
  await act(() => vi.advanceTimersByTimeAsync(0));

  expect(isShown()).toBe(false);
  // The same input, not a new one, so it keeps its text and focus.
  expect(screen.getByRole('textbox')).toBe(input);

  rerender(
    <Tooltip title="Reset state">
      <input aria-label="Name" />
    </Tooltip>,
  );
  await act(() => vi.advanceTimersByTimeAsync(500));

  expect(isShown()).toBe(false);
});

describe('on touch screens', () => {
  test('a tap on text shows the tooltip, and another tap hides it', async () => {
    render(
      <Tooltip title="Accessible Rich Internet Applications">
        <abbr>ARIA</abbr>
      </Tooltip>,
    );
    const abbr = screen.getByText('ARIA');

    touch(abbr, 'pointerDown');
    await act(() => vi.advanceTimersByTimeAsync(50));

    expect(isShown()).toBe(true);

    touch(abbr, 'pointerDown');
    await act(() => vi.advanceTimersByTimeAsync(50));

    expect(isShown()).toBe(false);
  });

  test('a tap somewhere else hides it', async () => {
    render(
      <>
        <Tooltip title="Title">
          <abbr>ARIA</abbr>
        </Tooltip>
        <p>Somewhere else</p>
      </>,
    );

    touch(screen.getByText('ARIA'), 'pointerDown');
    await act(() => vi.advanceTimersByTimeAsync(50));

    expect(isShown()).toBe(true);

    // Taps on the anchor itself are handled by the anchor.
    fireEvent.pointerDown(screen.getByText('ARIA'));
    await act(() => vi.advanceTimersByTimeAsync(50));

    expect(isShown()).toBe(true);

    fireEvent.pointerDown(screen.getByText('Somewhere else'));
    await act(() => vi.advanceTimersByTimeAsync(50));

    expect(isShown()).toBe(false);
  });

  test('it hides by itself after a while', async () => {
    render(
      <Tooltip title="Title">
        <abbr>ARIA</abbr>
      </Tooltip>,
    );

    touch(screen.getByText('ARIA'), 'pointerDown');
    await act(() => vi.advanceTimersByTimeAsync(50));

    expect(isShown()).toBe(true);

    await act(() => vi.advanceTimersByTimeAsync(2100));

    expect(isShown()).toBe(false);
  });

  test('removing the title cancels a pending long press without eating the click', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onClick = vi.fn();
    const view = (title: string) => (
      <Tooltip title={title}>
        <button type="button" onClick={onClick}>
          Reset
        </button>
      </Tooltip>
    );
    const { rerender } = render(view('Reset state'));
    const button = screen.getByRole('button');

    await user.pointer({ keys: '[TouchA>]', target: button });
    rerender(view(''));
    await act(() => vi.advanceTimersByTimeAsync(600));
    await user.pointer({ keys: '[/TouchA]', target: button });

    expect(isShown()).toBe(false);
    expect(onClick).toHaveBeenCalledOnce();
  });

  test('a long press on a button shows the tooltip without pressing it', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onClick = vi.fn();
    render(
      <Tooltip title="Reset state">
        <button type="button" onClick={onClick}>
          Reset
        </button>
      </Tooltip>,
    );
    const button = screen.getByRole('button');

    await user.pointer({ keys: '[TouchA>]', target: button });
    await act(() => vi.advanceTimersByTimeAsync(600));

    expect(isShown()).toBe(true);

    const contextMenu = fireEvent.contextMenu(button);

    expect(contextMenu).toBe(false); // default prevented

    // The finger goes up, and the browser sends a click.
    await user.pointer({ keys: '[/TouchA]', target: button });

    expect(onClick).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(2100));

    expect(isShown()).toBe(false);
  });

  describe('when the browser sends no click after a long press', () => {
    const renderButton = () => {
      const onClick = vi.fn();
      render(
        <Tooltip title="Reset state">
          <button type="button" onClick={onClick}>
            Reset
          </button>
        </Tooltip>,
      );
      return { onClick, button: screen.getByRole('button') };
    };

    const longPress = async (button: HTMLElement, end: 'up' | 'cancel') => {
      touch(button, 'pointerDown');
      await act(() => vi.advanceTimersByTimeAsync(600));

      expect(isShown()).toBe(true);

      if (end === 'up') {
        touch(button, 'pointerUp');
      } else {
        fireEvent.pointerCancel(button, { pointerType: 'touch' });
      }
    };

    test.each(['up', 'cancel'] as const)(
      'the keyboard still presses the button (pointer %s)',
      async (end) => {
        const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
        const { onClick, button } = renderButton();

        await longPress(button, end);
        button.focus();
        await user.keyboard('{Enter}');

        expect(onClick).toHaveBeenCalledTimes(1);

        await act(() => vi.advanceTimersByTimeAsync(2100));

        expect(isShown()).toBe(false);
      },
    );

    test('the mouse still presses the button', async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const { onClick, button } = renderButton();

      await longPress(button, 'cancel');
      await user.click(button);

      expect(onClick).toHaveBeenCalledTimes(1);
    });

    test('a later tap still presses the button', async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const { onClick, button } = renderButton();

      await longPress(button, 'cancel');
      await user.pointer({ keys: '[TouchA]', target: button });

      expect(onClick).toHaveBeenCalledTimes(1);
    });

    test('a later click without a press first is not swallowed', async () => {
      const { onClick, button } = renderButton();

      await longPress(button, 'up');
      await act(() => vi.advanceTimersByTimeAsync(1100));
      fireEvent.click(button, { detail: 1 });

      expect(onClick).toHaveBeenCalledTimes(1);
      expect(fireEvent.contextMenu(button)).toBe(true);
    });
  });

  test('a short tap on a button presses it and shows nothing', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onClick = vi.fn();
    render(
      <Tooltip title="Reset state">
        <button type="button" onClick={onClick}>
          Reset
        </button>
      </Tooltip>,
    );
    const button = screen.getByRole('button');

    await user.pointer({ keys: '[TouchA>]', target: button });
    await act(() => vi.advanceTimersByTimeAsync(100));
    await user.pointer({ keys: '[/TouchA]', target: button });

    expect(fireEvent.contextMenu(button)).toBe(true);

    await act(() => vi.advanceTimersByTimeAsync(600));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(isShown()).toBe(false);
  });

  test.each(['menuitem', 'menuitemcheckbox', 'menuitemradio'])(
    'a short tap on a %s presses it and shows nothing',
    async (role) => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const onClick = vi.fn();
      render(
        <Tooltip title="Sort by name">
          <div role={role} tabIndex={-1}>
            Name
          </div>
        </Tooltip>,
      );
      const item = screen.getByRole(role);
      item.addEventListener('click', onClick);

      await user.pointer({ keys: '[TouchA>]', target: item });
      await act(() => vi.advanceTimersByTimeAsync(100));
      await user.pointer({ keys: '[/TouchA]', target: item });

      await act(() => vi.advanceTimersByTimeAsync(600));

      expect(onClick).toHaveBeenCalledTimes(1);
      expect(isShown()).toBe(false);
    },
  );

  test('a wrapper around a button acts like the button: a tap presses it, a long press shows the tooltip', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onClick = vi.fn();
    render(
      <Tooltip title="Change color theme">
        <div>
          <button type="button" onClick={onClick}>
            Theme
          </button>
        </div>
      </Tooltip>,
    );
    const button = screen.getByRole('button');

    await user.pointer({ keys: '[TouchA>]', target: button });
    await act(() => vi.advanceTimersByTimeAsync(100));

    expect(isShown()).toBe(false);

    await user.pointer({ keys: '[/TouchA]', target: button });
    await act(() => vi.advanceTimersByTimeAsync(600));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(isShown()).toBe(false);

    await user.pointer({ keys: '[TouchA>]', target: button });
    await act(() => vi.advanceTimersByTimeAsync(600));

    expect(isShown()).toBe(true);

    await user.pointer({ keys: '[/TouchA]', target: button });

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('a tap on the text next to a button in a wrapper shows the tooltip', async () => {
    render(
      <Tooltip title="Change color theme">
        <div>
          <span>Theme</span>
          <button type="button">Open</button>
        </div>
      </Tooltip>,
    );

    touch(screen.getByText('Theme'), 'pointerDown');

    expect(isShown()).toBe(true);
  });

  test('a touch in a portal from inside the anchor is left alone', async () => {
    const onClick = vi.fn();
    render(
      <Tooltip title="Change locale">
        <div>
          Locale
          {createPortal(
            <button type="button" onClick={onClick}>
              nb-NO
            </button>,
            document.body,
          )}
        </div>
      </Tooltip>,
    );
    const option = screen.getByRole('button', { name: 'nb-NO' });

    touch(option, 'pointerDown');

    expect(isShown()).toBe(false);

    await act(() => vi.advanceTimersByTimeAsync(600));

    expect(isShown()).toBe(false);

    touch(option, 'pointerUp');
    fireEvent.click(option);

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('moving the finger or a cancel stops the long press', async () => {
    render(
      <Tooltip title="Reset state">
        <button type="button">Reset</button>
      </Tooltip>,
    );
    const button = screen.getByRole('button');

    touch(button, 'pointerDown');
    fireEvent.pointerMove(button, {
      pointerType: 'touch',
      clientX: 12,
      clientY: 12,
    });
    fireEvent.pointerMove(button, {
      pointerType: 'touch',
      clientX: 40,
      clientY: 10,
    });
    // Moves after the press is cancelled are ignored.
    fireEvent.pointerMove(button, { pointerType: 'touch' });
    await act(() => vi.advanceTimersByTimeAsync(600));

    expect(isShown()).toBe(false);

    touch(button, 'pointerDown');
    fireEvent.pointerCancel(button);
    await act(() => vi.advanceTimersByTimeAsync(600));

    expect(isShown()).toBe(false);
  });

  test('mouse presses are left alone', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onClick = vi.fn();
    render(
      <Tooltip title="Reset state">
        <button type="button" onClick={onClick}>
          Reset
        </button>
      </Tooltip>,
    );
    const button = screen.getByRole('button');

    await user.pointer({ keys: '[MouseLeft>]', target: button });
    await act(() => vi.advanceTimersByTimeAsync(600));
    await user.pointer({ keys: '[/MouseLeft]', target: button });

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('timers are cleared when it unmounts', async () => {
    const { unmount } = render(
      <Tooltip title="Reset state">
        <button type="button">Reset</button>
      </Tooltip>,
    );

    touch(screen.getByRole('button'), 'pointerDown');
    unmount();
    await act(() => vi.advanceTimersByTimeAsync(600));

    expect(screen.queryByRole('tooltip', { hidden: true })).toBeNull();
  });
});

// React sends no mouse events to a disabled button, only pointer events.
describe('on a disabled button', () => {
  const setup = () =>
    userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  test('shows on hover', async () => {
    const user = setup();
    render(
      <Tooltip title="Fill in the name first">
        <Button disabled>Save</Button>
      </Tooltip>,
    );

    await user.hover(screen.getByRole('button', { name: 'Save' }));
    await wait(500);

    expect(screen.getByRole('tooltip')).toHaveTextContent(
      'Fill in the name first',
    );
  });

  test('stays when the mouse moves onto the tooltip', async () => {
    const user = setup();
    render(
      <Tooltip title="Fill in the name first">
        <Button disabled>Save</Button>
      </Tooltip>,
    );
    await user.hover(screen.getByRole('button', { name: 'Save' }));
    await wait(500);

    await user.hover(screen.getByRole('tooltip'));
    await wait(500);

    expect(isShown()).toBe(true);
  });

  test('stays closed after Escape until the mouse comes back', async () => {
    const user = setup();
    render(
      <Tooltip title="Fill in the name first">
        <Button disabled>Save</Button>
      </Tooltip>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    await user.hover(button);
    await wait(500);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(isShown()).toBe(false));

    await user.pointer({ target: button, coords: { x: 5, y: 5 } });
    await user.pointer({ target: button, coords: { x: 9, y: 6 } });
    await wait(500);

    expect(isShown()).toBe(false);

    await user.unhover(button);
    await user.hover(button);
    await wait(500);

    expect(isShown()).toBe(true);
  });

  test('a quick pass shows nothing, also when the button is enabled meanwhile', async () => {
    const user = setup();
    const { rerender, unmount } = render(
      <Tooltip title="Fill in the name first">
        <button type="button" disabled>
          Save
        </button>
      </Tooltip>,
    );
    const button = screen.getByRole('button', { name: 'Save' });

    await user.hover(button);
    await wait(100);
    rerender(
      <Tooltip title="Fill in the name first">
        <button type="button">Save</button>
      </Tooltip>,
    );
    await user.unhover(button);
    await wait(500);

    expect(isShown()).toBe(false);

    // A timer that is left is cleared when it unmounts.
    rerender(
      <Tooltip title="Fill in the name first">
        <button type="button" disabled>
          Save
        </button>
      </Tooltip>,
    );
    await user.hover(button);
    unmount();
    await wait(500);
  });

  test('a button enabled during the delay is left to the normal hover', async () => {
    const user = setup();
    const tooltip = (disabled: boolean) => (
      <Tooltip title="Fill in the name first">
        <button type="button" disabled={disabled}>
          Save
        </button>
      </Tooltip>
    );
    const { rerender } = render(tooltip(true));

    await user.hover(screen.getByRole('button', { name: 'Save' }));
    await wait(100);
    rerender(tooltip(false));
    await wait(500);

    expect(isShown()).toBe(false);
  });

  test('a title that goes away during the delay does not show later', async () => {
    const user = setup();
    const tooltip = (title: string) => (
      <Tooltip title={title}>
        <Button disabled>Save</Button>
      </Tooltip>
    );
    const { rerender } = render(tooltip('Fill in the name first'));

    await user.hover(screen.getByRole('button', { name: 'Save' }));
    await wait(100);
    rerender(tooltip(''));
    await wait(500);
    rerender(tooltip('Fill in the name first'));
    await wait(500);

    expect(isShown()).toBe(false);
  });
});

test('keeps the className of the child', () => {
  render(
    <Tooltip title="Opens the invoice">
      <a href="/invoice" className="link">
        Invoice
      </a>
    </Tooltip>,
  );

  expect(screen.getByRole('link')).toHaveClass('link', styles.anchor);
});

describe('in a portal', () => {
  const showTooltip = async (anchor: HTMLElement) => {
    await userEvent.hover(anchor);
    await act(() => vi.advanceTimersByTimeAsync(500));
    return screen.getByRole('tooltip');
  };

  test('keeps the colors and language of the section it is in', async () => {
    render(
      <ThemeScope
        theme={createTheme({ colors: { surface: '#06131c' } })}
        data-testid="scope"
        lang="nb"
      >
        <Tooltip title="Lagre">
          <button>Lagre</button>
        </Tooltip>
      </ThemeScope>,
    );

    const tooltip = await showTooltip(screen.getByRole('button'));

    expect(screen.getByTestId('scope')).not.toContainElement(tooltip);
    expect(tooltip.style.getPropertyValue('--colors-surface')).toBe('#06131c');
    expect(tooltip.closest('[lang]')).toHaveAttribute('lang', 'nb');
  });

  test('inside a native <dialog>, it goes into the dialog, and Escape closes only the tooltip', async () => {
    render(
      <dialog open data-testid="native">
        <Tooltip title="Saves the draft">
          <button>Save</button>
        </Tooltip>
      </dialog>,
    );

    const tooltip = await showTooltip(screen.getByRole('button'));

    // A modal <dialog> is in the top layer, above the body.
    expect(screen.getByTestId('native')).toContainElement(tooltip);

    const native = watchDialogEscape(screen.getByTestId('native'));
    await userEvent.keyboard('{Escape}');

    expect(native.closed).toEqual([false]);
    expect(isShown()).toBe(false);

    // With the tooltip closed, Escape closes the <dialog>.
    await userEvent.keyboard('{Escape}');

    expect(native.closed).toEqual([false, true]);
  });
});

test('a second touch finger does not cancel a long press, and Escape removes the outside listener', async () => {
  const removeSpy = vi.spyOn(document, 'removeEventListener');
  render(
    <Tooltip title="Save draft">
      <button type="button">Save</button>
    </Tooltip>,
  );
  const button = screen.getByRole('button', { name: 'Save' });

  fireEvent.pointerDown(button, {
    pointerType: 'touch',
    pointerId: 1,
    isPrimary: true,
    clientX: 10,
    clientY: 10,
  });
  // A second finger lands and moves far away, then lifts.
  fireEvent.pointerDown(button, {
    pointerType: 'touch',
    pointerId: 2,
    isPrimary: false,
    clientX: 20,
    clientY: 20,
  });
  fireEvent.pointerMove(button, {
    pointerType: 'touch',
    pointerId: 2,
    isPrimary: false,
    clientX: 200,
    clientY: 200,
  });
  fireEvent.pointerUp(button, {
    pointerType: 'touch',
    pointerId: 2,
    isPrimary: false,
  });

  await act(() => vi.advanceTimersByTimeAsync(600));

  expect(isShown()).toBe(true);

  removeSpy.mockClear();
  await userEvent.keyboard('{Escape}');

  expect(isShown()).toBe(false);
  expect(removeSpy).toHaveBeenCalledWith(
    'pointerdown',
    expect.any(Function),
    true,
  );

  removeSpy.mockRestore();
});
