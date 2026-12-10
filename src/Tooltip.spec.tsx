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

test('<Tooltip /> shows on hover, wraps text in a span, and keeps child className', async () => {
  const { unmount } = render(
    <Tooltip title="Tooltip content">
      <a href="/" className="link">
        Hello
      </a>
    </Tooltip>,
  );
  const link = screen.getByRole('link');
  expect(link).toHaveClass('link', styles.anchor);
  expect(isShown()).toBe(false);

  await userEvent.hover(link);
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(screen.getByRole('tooltip')).toHaveTextContent('Tooltip content');
  unmount();

  const { container } = render(<Tooltip title="Title">Text</Tooltip>);
  expect(container.querySelector('span')).toHaveTextContent('Text');
});

test('<Tooltip /> with empty or falsy title shows nothing and lets a long press click', async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

  for (const title of [undefined, null, false, ''] as const) {
    const onClick = vi.fn();
    const { unmount } = render(
      <Tooltip title={title}>
        <button type="button" onClick={onClick}>
          Reset
        </button>
      </Tooltip>,
    );
    const button = screen.getByRole('button');

    await user.hover(button);
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(isShown(), `hover with title=${String(title)}`).toBe(false);

    await user.pointer({ keys: '[TouchA>]', target: button });
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect(isShown(), `long press with title=${String(title)}`).toBe(false);
    await user.pointer({ keys: '[/TouchA]', target: button });
    expect(onClick, `click with title=${String(title)}`).toHaveBeenCalledTimes(
      1,
    );
    unmount();
  }
});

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
  test('tapping text toggles the tooltip, outside tap hides it, and it auto-hides', async () => {
    render(
      <>
        <Tooltip title="Accessible Rich Internet Applications">
          <abbr>ARIA</abbr>
        </Tooltip>
        <p>Somewhere else</p>
      </>,
    );
    const abbr = screen.getByText('ARIA');

    // Tap shows, second tap hides.
    touch(abbr, 'pointerDown');
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(isShown()).toBe(true);

    touch(abbr, 'pointerDown');
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(isShown()).toBe(false);

    // Non-touch pointerDown on anchor does not hide; outside pointerDown hides.
    touch(abbr, 'pointerDown');
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(isShown()).toBe(true);

    fireEvent.pointerDown(abbr);
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(isShown()).toBe(true);

    fireEvent.pointerDown(screen.getByText('Somewhere else'));
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(isShown()).toBe(false);

    // Auto-hides after timeout.
    touch(abbr, 'pointerDown');
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(isShown()).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(2100));
    expect(isShown()).toBe(false);
  });

  test('short tap clicks a button, long press shows tooltip without clicking, and mouse presses are left alone', async () => {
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

    // Short tap presses button and shows nothing.
    await user.pointer({ keys: '[TouchA>]', target: button });
    await act(() => vi.advanceTimersByTimeAsync(100));
    await user.pointer({ keys: '[/TouchA]', target: button });
    expect(fireEvent.contextMenu(button)).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(isShown()).toBe(false);

    // Long press shows tooltip, prevents contextmenu, and suppresses click.
    await user.pointer({ keys: '[TouchA>]', target: button });
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect(isShown()).toBe(true);
    expect(fireEvent.contextMenu(button)).toBe(false);
    await user.pointer({ keys: '[/TouchA]', target: button });
    expect(onClick).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(2100));
    expect(isShown()).toBe(false);

    // Mouse press is left alone even when held.
    await user.pointer({ keys: '[MouseLeft>]', target: button });
    await act(() => vi.advanceTimersByTimeAsync(600));
    await user.pointer({ keys: '[/MouseLeft]', target: button });
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  test('when the browser sends no click after a long press, keyboard, mouse, tap, and delayed click still work', async () => {
    const renderButton = () => {
      const onClick = vi.fn();
      const { unmount } = render(
        <Tooltip title="Reset state">
          <button type="button" onClick={onClick}>
            Reset
          </button>
        </Tooltip>,
      );
      return { onClick, button: screen.getByRole('button'), unmount };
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

    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    for (const end of ['up', 'cancel'] as const) {
      const { onClick, button, unmount } = renderButton();
      await longPress(button, end);
      button.focus();
      await user.keyboard('{Enter}');
      expect(onClick, `keyboard after pointer ${end}`).toHaveBeenCalledTimes(1);
      await act(() => vi.advanceTimersByTimeAsync(2100));
      expect(isShown()).toBe(false);
      unmount();
    }

    // Mouse click after cancel.
    {
      const { onClick, button, unmount } = renderButton();
      await longPress(button, 'cancel');
      await user.click(button);
      expect(onClick, 'mouse click after cancel').toHaveBeenCalledTimes(1);
      unmount();
    }

    // Later tap after cancel.
    {
      const { onClick, button, unmount } = renderButton();
      await longPress(button, 'cancel');
      await user.pointer({ keys: '[TouchA]', target: button });
      expect(onClick, 'later tap after cancel').toHaveBeenCalledTimes(1);
      unmount();
    }

    // Delayed click without a prior press is not swallowed.
    {
      const { onClick, button, unmount } = renderButton();
      await longPress(button, 'up');
      await act(() => vi.advanceTimersByTimeAsync(1100));
      fireEvent.click(button, { detail: 1 });
      expect(onClick, 'delayed click after up').toHaveBeenCalledTimes(1);
      expect(fireEvent.contextMenu(button)).toBe(true);
      unmount();
    }
  });

  test('handles interactive wrappers, adjacent text, and ignores portals inside the anchor', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onClick = vi.fn();
    const { unmount } = render(
      <Tooltip title="Change color theme">
        <div>
          <span>Theme</span>
          <button type="button" onClick={onClick}>
            Open
          </button>
        </div>
      </Tooltip>,
    );
    const button = screen.getByRole('button');

    // Short tap on wrapped button clicks it.
    await user.pointer({ keys: '[TouchA>]', target: button });
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(isShown()).toBe(false);
    await user.pointer({ keys: '[/TouchA]', target: button });
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(isShown()).toBe(false);

    // Long press on wrapped button shows tooltip without clicking.
    await user.pointer({ keys: '[TouchA>]', target: button });
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect(isShown()).toBe(true);
    await user.pointer({ keys: '[/TouchA]', target: button });
    expect(onClick).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(2100));
    expect(isShown()).toBe(false);

    // Tapping non-interactive text next to the button shows tooltip immediately.
    touch(screen.getByText('Theme'), 'pointerDown');
    expect(isShown()).toBe(true);
    unmount();

    // A touch in a portal rendered from inside the anchor is left alone.
    const onOptionClick = vi.fn();
    render(
      <Tooltip title="Change locale">
        <div>
          Locale
          {createPortal(
            <button type="button" onClick={onOptionClick}>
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
    expect(onOptionClick).toHaveBeenCalledTimes(1);
  });

  test('moving the finger, pointerCancel, or unmounting cancels the long press', async () => {
    const { unmount } = render(
      <Tooltip title="Reset state">
        <button type="button">Reset</button>
      </Tooltip>,
    );
    const button = screen.getByRole('button');

    // Moving past threshold cancels long press.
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

    // pointerCancel cancels long press.
    touch(button, 'pointerDown');
    fireEvent.pointerCancel(button);
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect(isShown()).toBe(false);

    // Unmounting clears pending timers.
    touch(button, 'pointerDown');
    unmount();
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect(screen.queryByRole('tooltip', { hidden: true })).toBeNull();
  });
});
