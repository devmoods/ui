import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';

// Ariakit detects touch Safari once when its combobox store module loads, and
// turns virtualFocus off there. Set iPhone navigator properties before
// CommandPalette and Ariakit load so this file exercises that real path.
vi.hoisted(() => {
  Object.defineProperty(navigator, 'platform', {
    configurable: true,
    get: () => 'iPhone',
  });
  Object.defineProperty(navigator, 'vendor', {
    configurable: true,
    get: () => 'Apple Computer, Inc.',
  });
  Object.defineProperty(navigator, 'maxTouchPoints', {
    configurable: true,
    get: () => 5,
  });
});

import {
  CommandPalette,
  type CommandPaletteItem,
  type CommandPaletteProps,
} from './CommandPalette';

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    new DOMRect(0, 0, 100, 44),
  ] as unknown as DOMRectList);
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const ran = vi.fn<(id: string) => void>();

beforeEach(() => ran.mockClear());

const item = (
  id: string,
  rest: Partial<CommandPaletteItem> = {},
): CommandPaletteItem => ({
  id,
  label: id,
  onSelect: () => ran(id),
  ...rest,
});

const items: CommandPaletteProps['items'] = [
  item('Search'),
  {
    label: 'Pages',
    items: [item('Home'), item('Settings', { keywords: ['preferences'] })],
  },
];

function App(props: Partial<CommandPaletteProps>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <CommandPalette
        items={items}
        isOpen={open}
        onDismiss={() => setOpen(false)}
        {...props}
      />
    </>
  );
}

const input = () => screen.getByRole('combobox');
const option = (name: string) => screen.getByRole('option', { name });
const isOpen = () => screen.queryByRole('dialog', { name: 'Commands' });

async function openPalette(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Open' }));
  await waitFor(() => expect(input()).toHaveFocus());
}

test('Backspace keeps focus in the search field and keeps the palette open', async () => {
  const user = userEvent.setup();
  render(<App />);
  await openPalette(user);

  // Ariakit turns virtualFocus off on touch Safari.
  expect(input()).not.toHaveAttribute('aria-activedescendant');

  await user.keyboard('se');

  expect(input()).toHaveValue('se');
  expect(input()).toHaveFocus();

  await user.keyboard('{Backspace}');

  expect(input()).toHaveValue('s');
  expect(input()).toHaveFocus();
  expect(isOpen()).toBeInTheDocument();

  await user.keyboard('{Backspace}{Backspace}');

  expect(input()).toHaveValue('');
  expect(input()).toHaveFocus();
  expect(isOpen()).toBeInTheDocument();
});

test('hover does not activate an item even when hover matches (iPad trackpad)', async () => {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: query === '(hover: hover)',
        media: query,
      }) as MediaQueryList,
  );
  const user = userEvent.setup();
  render(<App />);
  await openPalette(user);
  await user.hover(option('Home'));

  expect(option('Home')).not.toHaveAttribute('data-active-item');

  await user.keyboard('a{Backspace}');

  expect(input()).toHaveFocus();
  expect(input()).toHaveValue('');
});

test('Enter in the search field runs the first enabled item, unless composing or empty', async () => {
  const user = userEvent.setup();
  render(
    <App
      items={[
        item('Locked', { disabled: true }),
        { label: 'Actions', items: [item('Run me')] },
      ]}
    />,
  );
  await openPalette(user);

  // Visually marks the first enabled item while the search field has focus.
  expect(option('Locked')).not.toHaveAttribute('data-default-active');
  expect(option('Run me')).toHaveAttribute('data-default-active', 'true');

  fireEvent.keyDown(input(), { key: 'Enter', isComposing: true });
  // Safari ends composition with isComposing false and keyCode 229.
  fireEvent.keyDown(input(), {
    key: 'Enter',
    keyCode: 229,
    isComposing: false,
  });

  expect(ran).not.toHaveBeenCalled();
  expect(isOpen()).toBeInTheDocument();
  expect(input()).toHaveFocus();

  await user.keyboard('zzz{Enter}');

  expect(ran).not.toHaveBeenCalled();
  expect(isOpen()).toBeInTheDocument();

  await user.clear(input());

  expect(option('Run me')).toHaveAttribute('data-default-active', 'true');

  await user.keyboard('{Enter}');
  await waitFor(() => expect(isOpen()).toBeNull());

  expect(ran).toHaveBeenCalledExactlyOnceWith('Run me');
});

test('Enter canceled in capture does not select or dismiss', async () => {
  const user = userEvent.setup();
  const onDismiss = vi.fn();
  const onSelect = vi.fn();
  render(
    <CommandPalette
      items={[item('Alpha')]}
      isOpen
      onDismiss={onDismiss}
      onSelect={onSelect}
      onKeyDownCapture={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
        }
      }}
    />,
  );
  await waitFor(() => expect(input()).toHaveFocus());
  await user.keyboard('{Enter}');

  expect(ran).not.toHaveBeenCalled();
  expect(onSelect).not.toHaveBeenCalled();
  expect(onDismiss).not.toHaveBeenCalled();
  expect(isOpen()).toBeInTheDocument();
  expect(input()).toHaveFocus();
});

test('default highlight clears when focus moves to an option or Close', async () => {
  const user = userEvent.setup();
  render(<App items={[item('Alpha'), item('Beta')]} />);
  await openPalette(user);

  expect(option('Alpha')).toHaveAttribute('data-default-active', 'true');
  expect(option('Beta')).not.toHaveAttribute('data-default-active');

  await user.tab();

  expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  expect(option('Alpha')).not.toHaveAttribute('data-default-active');

  await user.tab({ shift: true });

  expect(input()).toHaveFocus();
  expect(option('Alpha')).toHaveAttribute('data-default-active', 'true');

  await user.keyboard('{ArrowDown}');
  await waitFor(() => expect(option('Alpha')).toHaveFocus());

  expect(option('Alpha')).not.toHaveAttribute('data-default-active');
  expect(option('Alpha')).toHaveAttribute('data-active-item', 'true');
});

test('arrow navigation works with a hardware keyboard, and recovers if the focused item disappears or is disabled', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <App filter={false} items={[item('Alpha'), item('Beta')]} />,
  );
  await openPalette(user);
  await user.keyboard('{ArrowDown}{ArrowDown}');
  await waitFor(() => expect(option('Beta')).toHaveFocus());

  // Beta becomes disabled while focused; focus returns to the input.
  rerender(
    <App
      filter={false}
      items={[item('Alpha'), item('Beta', { disabled: true })]}
    />,
  );
  await waitFor(() => expect(input()).toHaveFocus());
  await user.keyboard('{Backspace}');

  expect(input()).toHaveFocus();

  // Arrow to Alpha and remove it while focused; focus returns to the input.
  await user.keyboard('{ArrowDown}');
  await waitFor(() => expect(option('Alpha')).toHaveFocus());
  rerender(<App filter={false} items={[item('Gamma')]} />);
  await waitFor(() => expect(input()).toHaveFocus());

  // Arrow to Gamma and run it with Enter.
  await user.keyboard('{ArrowDown}');
  await waitFor(() => expect(option('Gamma')).toHaveFocus());
  await user.keyboard('{Enter}');
  await waitFor(() => expect(isOpen()).toBeNull());

  expect(ran).toHaveBeenCalledExactlyOnceWith('Gamma');
});

test('tapping an item runs it in a single click', async () => {
  const user = userEvent.setup();
  render(<App />);
  await openPalette(user);
  await user.click(option('Home'));
  await waitFor(() => expect(isOpen()).toBeNull());

  expect(ran).toHaveBeenCalledExactlyOnceWith('Home');
});

test('does not steal focus from the close button when an item disappears', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <App filter={false} items={[item('Alpha'), item('Beta')]} />,
  );
  await openPalette(user);
  await user.keyboard('{ArrowDown}');
  await waitFor(() => expect(option('Alpha')).toHaveFocus());

  const closeButton = screen.getByRole('button', { name: 'Close' });
  await user.tab({ shift: true });

  expect(closeButton).toHaveFocus();

  rerender(<App filter={false} items={[item('Beta')]} />);
  await waitFor(() =>
    expect(screen.queryByRole('option', { name: 'Alpha' })).toBeNull(),
  );

  expect(closeButton).toHaveFocus();
});

test('scrolls the default option into view when refocusing search or shrinking the list', async () => {
  let onResize: ResizeObserverCallback | undefined;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        onResize = callback;
      }

      observe() {}
      disconnect() {}
    },
  );
  try {
    const user = userEvent.setup();
    render(
      <App
        items={[
          item('Locked', { disabled: true }),
          item('First enabled'),
          item('Second enabled'),
        ]}
      />,
    );
    await openPalette(user);

    const list = screen.getByRole('listbox');
    let listHeight = 200;
    Object.defineProperty(list, 'clientHeight', {
      configurable: true,
      get: () => listHeight,
    });

    // Simulate list scrolled past First enabled when refocusing the search field.
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await waitFor(() => expect(option('Second enabled')).toHaveFocus());
    list.scrollTop = 120;
    vi.spyOn(list, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, 100, 300, listHeight),
    );
    vi.spyOn(
      option('First enabled'),
      'getBoundingClientRect',
    ).mockReturnValueOnce(new DOMRect(0, 40, 300, 44));

    await user.click(input());

    expect(input()).toHaveFocus();
    expect(list.scrollTop).toBe(60);

    // Growing the list does not touch scrollTop.
    listHeight = 260;
    onResize?.([], {} as ResizeObserver);

    expect(list.scrollTop).toBe(60);

    // Shrinking the list reveals a default option below the bottom edge.
    vi.spyOn(
      option('First enabled'),
      'getBoundingClientRect',
    ).mockReturnValueOnce(new DOMRect(0, 260, 300, 44));
    listHeight = 140;
    onResize?.([], {} as ResizeObserver);

    // listRect.bottom is 240, itemRect.bottom is 304 -> scrolls by 64.
    expect(list.scrollTop).toBe(124);
  } finally {
    vi.unstubAllGlobals();
  }
});
