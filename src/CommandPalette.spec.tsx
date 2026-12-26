import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef, type ReactNode, useState } from 'react';

import {
  CommandPalette,
  type CommandPaletteGroup,
  type CommandPaletteItem,
  type CommandPaletteProps,
} from './CommandPalette';
import { SearchOnTheServer } from './CommandPalette.stories';
import { LocaleProvider } from './LocaleProvider';
import { Modal } from './Modal';
import { searchText } from './searchText';

// The real function, counted.
vi.mock('./searchText', async (original) => {
  const real = await original<{ searchText: typeof searchText }>();
  return { searchText: vi.fn(real.searchText) };
});

beforeEach(() => {
  // Ariakit only moves focus to elements that take up space.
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
    items: [
      item('Home', { icon: <svg data-testid="home-icon" /> }),
      item('Settings', { keywords: ['preferences'] }),
      item('Café menu'),
    ],
  },
  {
    label: 'Actions',
    items: [
      item('Archive', { disabled: true }),
      item('Save', { shortcut: '⌘S', description: 'Keep your changes' }),
    ],
  },
];

function App({
  children,
  ...props
}: Partial<CommandPaletteProps> & { children?: ReactNode }) {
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
      {children}
    </>
  );
}

const input = () => screen.getByRole('combobox');
const option = (name: string) => screen.getByRole('option', { name });

const options = () =>
  screen.queryAllByRole('option').map((element) => element.textContent);

const isOpen = () => screen.queryByRole('dialog', { name: 'Commands' });

async function openPalette(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Open' }));
  await waitFor(() => expect(input()).toHaveFocus());
}

test('opens with focus in the search, and Enter runs the first item', async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  render(<App onSelect={onSelect} />);

  expect(isOpen()).toBeNull();

  await openPalette(user);

  expect(isOpen()).toBeInTheDocument();
  expect(input()).toHaveAttribute('placeholder', 'Type a command or search');
  expect(options()).toEqual([
    'Search',
    'Home',
    'Settings',
    'Café menu',
    'Archive',
    'SaveKeep your changes⌘S',
  ]);
  expect(screen.getByRole('group', { name: 'Pages' })).toContainElement(
    option('Home'),
  );

  await waitFor(() =>
    expect(input()).toHaveAttribute(
      'aria-activedescendant',
      option('Search').id,
    ),
  );

  await user.keyboard('{Enter}');
  await waitFor(() => expect(isOpen()).toBeNull());

  expect(ran).toHaveBeenCalledExactlyOnceWith('Search');
  expect(onSelect).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ id: 'Search' }),
  );
  expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
});

test('arrow keys move past disabled items', async () => {
  const user = userEvent.setup();
  render(<App />);
  await openPalette(user);
  await user.keyboard('{End}');
  // End moves the caret in the field. Arrows move in the list.
  for (let i = 0; i < 4; i++) {
    await user.keyboard('{ArrowDown}');
  }

  expect(input()).toHaveAttribute('aria-activedescendant', option('Save').id);

  await user.keyboard('{ArrowUp}');

  expect(input()).toHaveAttribute(
    'aria-activedescendant',
    option('Café menu').id,
  );

  await user.keyboard('{Enter}');

  expect(ran).toHaveBeenCalledExactlyOnceWith('Café menu');
});

test('a disabled item does nothing and keeps it open', async () => {
  // Ariakit turns off pointer events on it. Click it anyway.
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(<App />);
  await openPalette(user);

  expect(option('Archive')).toHaveAttribute('aria-disabled', 'true');

  await user.click(option('Archive'));

  expect(ran).not.toHaveBeenCalled();
  expect(isOpen()).toBeInTheDocument();
});

test('a click runs the item', async () => {
  const user = userEvent.setup();
  render(<App />);
  await openPalette(user);
  await user.click(option('Home'));
  await waitFor(() => expect(isOpen()).toBeNull());

  expect(ran).toHaveBeenCalledExactlyOnceWith('Home');
});

test('search matches labels and keywords, without case and accents', async () => {
  const user = userEvent.setup();
  render(<App />);
  await openPalette(user);

  await user.keyboard('PREF');

  expect(options()).toEqual(['Settings']);
  // A group without matches is left out.
  expect(screen.queryByRole('group', { name: 'Actions' })).toBeNull();
  expect(input()).toHaveAttribute(
    'aria-activedescendant',
    option('Settings').id,
  );

  await user.clear(input());
  await user.keyboard('cafe');

  expect(options()).toEqual(['Café menu']);

  await user.keyboard('xyz');

  expect(options()).toEqual([]);
  expect(screen.getByRole('status')).toHaveTextContent('No results');

  await user.keyboard('{Enter}');

  expect(ran).not.toHaveBeenCalled();
  expect(isOpen()).toBeInTheDocument();
});

test('a custom filter, or none', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <App filter={(entry, search) => entry.id.endsWith(search)} />,
  );
  await openPalette(user);
  await user.keyboard('e');

  expect(options()).toEqual(['Home', 'Archive', 'SaveKeep your changes⌘S']);

  rerender(<App filter={false} />);

  expect(options()).toHaveLength(6);

  await waitFor(() =>
    expect(input()).toHaveAttribute(
      'aria-activedescendant',
      option('Search').id,
    ),
  );
});

test('description and shortcut are read as a description', async () => {
  const user = userEvent.setup();
  render(<App />);
  await openPalette(user);

  expect(option('Save')).toHaveAccessibleDescription('Keep your changes ⌘S');
  expect(option('Home')).not.toHaveAttribute('aria-describedby');
});

test('Escape closes it, and focus goes back', async () => {
  const user = userEvent.setup();
  const onDismiss = vi.fn();
  function Closable() {
    const [open, setOpen] = useState(true);
    return (
      <CommandPalette
        items={items}
        isOpen={open}
        onDismiss={() => {
          onDismiss();
          setOpen(false);
        }}
      />
    );
  }
  render(<Closable />);
  await waitFor(() => expect(input()).toHaveFocus());
  await user.keyboard('{Escape}');
  await waitFor(() => expect(isOpen()).toBeNull());

  expect(onDismiss).toHaveBeenCalledTimes(1);
});

test('keys of an input method do not run or close it', async () => {
  const user = userEvent.setup();
  render(<App />);
  await openPalette(user);
  const active = input().getAttribute('aria-activedescendant');
  fireEvent.keyDown(input(), { key: 'ArrowDown', isComposing: true });
  fireEvent.keyDown(input(), { key: 'Enter', isComposing: true });
  // Safari ends composition with isComposing false and keyCode 229.
  fireEvent.keyDown(input(), {
    key: 'Enter',
    keyCode: 229,
    isComposing: false,
  });
  fireEvent.keyDown(input(), { key: 'Escape', isComposing: true });
  // Ariakit handles Escape after the key press.
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

  expect(ran).not.toHaveBeenCalled();
  expect(isOpen()).toBeInTheDocument();
  expect(active).toBeTruthy();
  expect(input()).toHaveAttribute('aria-activedescendant', active);
});

test('opens again with an empty search and the first item active', async () => {
  const user = userEvent.setup();
  render(<App />);
  await openPalette(user);
  await user.keyboard('se');
  await user.keyboard('{ArrowDown}');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(isOpen()).toBeNull());

  await openPalette(user);

  expect(input()).toHaveValue('');
  expect(options()).toHaveLength(6);

  await waitFor(() =>
    expect(input()).toHaveAttribute(
      'aria-activedescendant',
      option('Search').id,
    ),
  );
});

test('an item can move focus', async () => {
  const user = userEvent.setup();
  render(
    <App
      items={[
        item('Go to name', {
          onSelect: () => screen.getByRole('textbox', { name: 'Name' }).focus(),
        }),
      ]}
    >
      <input aria-label="Name" />
    </App>,
  );
  await openPalette(user);
  await user.keyboard('{Enter}');
  await waitFor(() => expect(isOpen()).toBeNull());

  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
});

test('an item can open a modal', async () => {
  const user = userEvent.setup();
  function WithModal() {
    const [modal, setModal] = useState(false);
    return (
      <App items={[item('New project', { onSelect: () => setModal(true) })]}>
        <Modal
          title="New project"
          isOpen={modal}
          onDismiss={() => setModal(false)}
        >
          <input aria-label="Project name" />
        </Modal>
      </App>
    );
  }
  render(<WithModal />);
  await openPalette(user);
  await user.keyboard('{Enter}');
  const modal = await screen.findByRole('dialog', { name: 'New project' });
  await waitFor(() =>
    expect(modal).toContainElement(document.activeElement as HTMLElement),
  );

  await waitFor(() => expect(isOpen()).toBeNull());
});

test('runs the item when the app keeps it open', async () => {
  const user = userEvent.setup();
  render(<CommandPalette items={items} isOpen onDismiss={() => {}} />);
  await waitFor(() => expect(input()).toHaveFocus());
  await user.click(option('Home'));
  await user.click(option('Home'));

  expect(ran.mock.calls).toEqual([['Home'], ['Home']]);
  expect(isOpen()).toBeInTheDocument();
});

test('runs the item when the app unmounts it on close', async () => {
  const user = userEvent.setup();
  function Unmounting() {
    const [open, setOpen] = useState(true);
    return open ? (
      <CommandPalette items={items} isOpen onDismiss={() => setOpen(false)} />
    ) : null;
  }
  render(<Unmounting />);
  await waitFor(() => expect(input()).toHaveFocus());
  await user.click(option('Home'));

  expect(ran).toHaveBeenCalledExactlyOnceWith('Home');
  expect(isOpen()).toBeNull();
});

test('search done by the app, with loading', async () => {
  const user = userEvent.setup();
  const all = ['Ada', 'Grace', 'Linus'].map((name) => item(name));
  const searches = vi.fn();
  function Remote() {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const found = all.filter((entry) => entry.id.includes(search));
    return (
      <>
        <button
          type="button"
          onClick={() => {
            setSearch('');
            setOpen(true);
          }}
        >
          Open
        </button>
        <button
          type="button"
          onClick={() => {
            setSearch('Li');
            setOpen(true);
          }}
        >
          Find Li
        </button>
        <CommandPalette
          isOpen={open}
          onDismiss={() => setOpen(false)}
          search={search}
          onSearchChange={(next) => {
            searches(next);
            setSearch(next);
          }}
          items={search === 'G' ? [] : found}
          loading={search === 'G'}
          filter={false}
        />
      </>
    );
  }
  render(<Remote />);
  await openPalette(user);
  await user.keyboard('G');

  expect(searches).toHaveBeenLastCalledWith('G');
  expect(options()).toEqual([]);
  expect(screen.getByRole('status')).toHaveTextContent('Loading');
  expect(screen.getByRole('listbox', { hidden: true })).toHaveAttribute(
    'aria-busy',
    'true',
  );

  await user.keyboard('r');

  expect(options()).toEqual(['Grace']);
  expect(screen.getByRole('status')).toHaveTextContent('');

  // The search is the app's. It empties it when it opens the palette.
  await user.keyboard('{Escape}');
  await waitFor(() => expect(isOpen()).toBeNull());
  await openPalette(user);

  expect(input()).toHaveValue('');
  expect(options()).toEqual(['Ada', 'Grace', 'Linus']);

  // Or opens it with a search of its own, which the palette keeps.
  await user.keyboard('{Escape}');
  await waitFor(() => expect(isOpen()).toBeNull());
  searches.mockClear();
  await user.click(screen.getByRole('button', { name: 'Find Li' }));
  await waitFor(() => expect(input()).toHaveFocus());

  expect(input()).toHaveValue('Li');
  expect(options()).toEqual(['Linus']);
  expect(searches).not.toHaveBeenCalled();
});

test('an item and a group with the same name stay apart', async () => {
  const user = userEvent.setup();
  render(
    <App
      items={[
        item('Home'),
        item('Pages'),
        { label: 'Pages', items: [item('Grace')] },
      ]}
    />,
  );
  await openPalette(user);
  await user.keyboard('gr');

  expect(options()).toEqual(['Grace']);

  await waitFor(() =>
    expect(input()).toHaveAttribute(
      'aria-activedescendant',
      option('Grace').id,
    ),
  );
  await user.keyboard('{Enter}');
  await waitFor(() => expect(isOpen()).toBeNull());

  expect(ran).toHaveBeenCalledExactlyOnceWith('Grace');
});

test('the handlers of the choice run, also when onDismiss changes them', async () => {
  const user = userEvent.setup();
  const calls: string[] = [];
  function Projects() {
    const [project, setProject] = useState<string | null>(null);
    return (
      <>
        <button type="button" onClick={() => setProject('A')}>
          Open
        </button>
        <CommandPalette
          isOpen={project != null}
          // Closing forgets the project, and removes onSelect.
          onDismiss={() => setProject(null)}
          items={[
            {
              id: 'rename',
              label: 'Rename',
              onSelect: () => calls.push(`item ${project}`),
            },
          ]}
          onSelect={
            project
              ? (chosen) => calls.push(`palette ${chosen.id} ${project}`)
              : undefined
          }
        />
      </>
    );
  }
  render(<Projects />);
  await openPalette(user);
  await user.keyboard('{Enter}');
  await waitFor(() => expect(isOpen()).toBeNull());

  expect(calls).toEqual(['item A', 'palette rename A']);
});

test('the list is in the page only while open or fading out', async () => {
  const user = userEvent.setup();
  const icons = vi.fn();
  function Icon() {
    icons();
    return <svg data-testid="icon" />;
  }
  render(
    <App
      // Ariakit waits for the transition before it hides the dialog.
      style={{ transition: 'opacity 1s' }}
      items={[item('Home', { icon: <Icon /> })]}
    />,
  );

  expect(icons).not.toHaveBeenCalled();
  expect(screen.queryByRole('option', { hidden: true })).toBeNull();

  await openPalette(user);

  expect(screen.getByTestId('icon')).toBeInTheDocument();

  await user.keyboard('ho{Escape}');

  // Still there while it fades out, with the same search.
  expect(screen.getByRole('option', { hidden: true })).toHaveTextContent(
    'Home',
  );
  expect(screen.getByRole('combobox', { hidden: true })).toHaveValue('ho');

  const dialog = screen.getByRole('dialog', { hidden: true });
  await waitFor(() => expect(dialog).toHaveAttribute('data-leave'));
  fireEvent.transitionEnd(dialog);
  await waitFor(() =>
    expect(screen.queryByRole('option', { hidden: true })).toBeNull(),
  );

  expect(screen.queryByTestId('icon')).toBeNull();

  await openPalette(user);

  expect(input()).toHaveValue('');
  expect(screen.getByTestId('icon')).toBeInTheDocument();
});

test('the server search story runs no old result while it waits', async () => {
  const user = userEvent.setup();
  render(<SearchOnTheServer />);
  // The first results, for an empty search.
  await user.click(screen.getByRole('button', { name: 'Find a person' }));

  expect(
    await screen.findByRole(
      'option',
      { name: 'Ada Lovelace' },
      { timeout: 3000 },
    ),
  ).toBeInTheDocument();

  await user.keyboard('Grace');

  expect(options()).toEqual([]);
  expect(screen.getByRole('status')).toHaveTextContent('Loading');

  await user.keyboard('{Enter}');

  expect(screen.getByRole('dialog')).toBeInTheDocument();

  const grace = await screen.findByRole(
    'option',
    { name: 'Grace Hopper' },
    { timeout: 3000 },
  );
  await waitFor(() =>
    expect(input()).toHaveAttribute('aria-activedescendant', grace.id),
  );
  await user.keyboard('{Enter}');

  expect(await screen.findByText('Opened Grace Hopper.')).toBeInTheDocument();
});

test('a new list without the active item makes its first item active', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <App
      filter={false}
      items={['Alpha', 'Beta', 'Delta'].map((id) => item(id))}
    />,
  );
  await openPalette(user);
  await user.keyboard('{ArrowDown}');

  expect(input()).toHaveAttribute('aria-activedescendant', option('Beta').id);

  rerender(
    <App filter={false} items={['New', 'Alpha'].map((id) => item(id))} />,
  );
  await waitFor(() =>
    expect(input()).toHaveAttribute('aria-activedescendant', option('New').id),
  );
  rerender(
    <App filter={false} items={['New', 'Second'].map((id) => item(id))} />,
  );
  // New stays active, as it is still there.
  await waitFor(() =>
    expect(input()).toHaveAttribute('aria-activedescendant', option('New').id),
  );
  await user.keyboard('{Enter}');

  expect(ran).toHaveBeenCalledExactlyOnceWith('New');
});

test('an active item that becomes disabled is left for the first one', async () => {
  const user = userEvent.setup();
  const list = (betaDisabled: boolean) => [
    item('Alpha'),
    item('Beta', { disabled: betaDisabled }),
  ];
  const { rerender } = render(<App items={list(false)} />);
  await openPalette(user);
  await user.keyboard('{ArrowDown}');

  expect(input()).toHaveAttribute('aria-activedescendant', option('Beta').id);

  rerender(<App items={list(true)} />);
  await waitFor(() =>
    expect(input()).toHaveAttribute(
      'aria-activedescendant',
      option('Alpha').id,
    ),
  );
  await user.keyboard('{Enter}');

  expect(ran).toHaveBeenCalledExactlyOnceWith('Alpha');
});

test('the search text is made ready once, however long the list', async () => {
  const user = userEvent.setup();
  const calls = async (count: number) => {
    const { unmount } = render(
      <App
        items={Array.from({ length: count }, (_, i) => item(`Item ${i}`))}
      />,
    );
    await openPalette(user);
    vi.mocked(searchText).mockClear();
    await user.keyboard('Ø');
    const made = vi
      .mocked(searchText)
      .mock.calls.filter(([text]) => text === 'Ø').length;
    unmount();
    return made;
  };
  const few = await calls(3);

  expect(few).toBeGreaterThan(0);
  expect(await calls(100)).toBe(few);
});

test('a custom filter gets the text as typed, and no index is made', async () => {
  const user = userEvent.setup();
  const filter = vi.fn(() => true);
  render(<App filter={filter} />);
  await openPalette(user);
  vi.mocked(searchText).mockClear();
  await user.keyboard('  Café ');

  expect(filter).toHaveBeenLastCalledWith(expect.anything(), 'Café');
  expect(searchText).not.toHaveBeenCalled();
});

// An item that tells `rendered` each time it renders. Only the item on screen
// reads the icon.
const countedItem = (
  id: string,
  label: string,
  rendered: (label: string) => void,
): CommandPaletteItem => ({
  id,
  label,
  get icon() {
    rendered(label);
    return undefined;
  },
});

test('typing renders only the items that change', async () => {
  const user = userEvent.setup();
  const rendered = vi.fn<(label: string) => void>();
  const animals = ['Bat', 'Cat', 'Dog'].map((name) =>
    countedItem(name, name, rendered),
  );

  render(<App items={animals} />);
  await openPalette(user);

  expect(rendered).toHaveBeenCalledWith('Cat');

  rendered.mockClear();
  await user.keyboard('at');

  expect(options()).toEqual(['Bat', 'Cat']);
  expect(rendered).not.toHaveBeenCalled();

  await user.keyboard('{Backspace}{Backspace}');

  expect(options()).toEqual(['Bat', 'Cat', 'Dog']);
  expect(rendered).toHaveBeenCalledWith('Dog');
  expect(rendered).not.toHaveBeenCalledWith('Cat');
});

test('a new list renders only the items that are new objects', async () => {
  const rendered = vi.fn<(label: string) => void>();
  const bat = countedItem('bat', 'Bat', rendered);
  const cat = countedItem('cat', 'Cat', rendered);
  const lion = countedItem('cat', 'Lion', rendered);

  const palette = (list: CommandPaletteItem[]) => (
    <CommandPalette isOpen items={list} onDismiss={() => {}} />
  );

  const { rerender } = render(palette([bat, cat]));
  await waitFor(() => expect(input()).toHaveFocus());
  rendered.mockClear();

  rerender(palette([bat, lion]));

  expect(options()).toEqual(['Bat', 'Lion']);
  expect(rendered).toHaveBeenCalledWith('Lion');
  expect(rendered).not.toHaveBeenCalledWith('Bat');
});

test('the newest handlers run, also when the items stay the same', async () => {
  const user = userEvent.setup();
  const calls: string[] = [];

  const palette = (name: string) => (
    <CommandPalette
      isOpen
      items={items}
      onDismiss={() => calls.push(`dismiss ${name}`)}
      onSelect={(chosen) => calls.push(`${chosen.id} ${name}`)}
    />
  );

  const { rerender } = render(palette('old'));
  await waitFor(() => expect(input()).toHaveFocus());

  rerender(palette('new'));
  await user.click(option('Home'));

  expect(calls).toEqual(['dismiss new', 'Home new']);
});

test('keeps className, style, ref and other props', async () => {
  const ref = createRef<HTMLDivElement>();
  render(
    <CommandPalette
      items={items}
      isOpen
      onDismiss={() => {}}
      ref={ref}
      className="mine"
      style={{ width: 300 }}
      aria-label="Jump to"
      data-testid="palette"
    />,
  );
  const dialog = await screen.findByRole('dialog', { name: 'Jump to' });

  expect(ref.current).toBe(dialog);
  expect(dialog).toHaveClass('mine');
  expect(dialog).toHaveStyle({ width: '300px' });
  expect(dialog).toHaveAttribute('data-testid', 'palette');
});

test('an icon is only a picture, and a heading can name it', async () => {
  const user = userEvent.setup();
  render(<App aria-labelledby="palette-title" />);
  await openPalette(user);

  expect(screen.getByTestId('home-icon').parentElement).toHaveAttribute(
    'aria-hidden',
    'true',
  );
  expect(option('Home')).toHaveAccessibleName('Home');

  const dialog = screen.getByRole('dialog');

  expect(dialog).toHaveAttribute('aria-labelledby', 'palette-title');
  expect(dialog).not.toHaveAttribute('aria-label');
});

test('own texts, and the texts of the locale', async () => {
  render(
    <LocaleProvider locale="nb">
      <CommandPalette items={[]} isOpen onDismiss={() => {}} />
    </LocaleProvider>,
  );

  expect(
    await screen.findByRole('dialog', { name: 'Kommandoer' }),
  ).toBeInTheDocument();
  expect(input()).toHaveAttribute('placeholder', 'Skriv en kommando eller søk');
  expect(screen.getByRole('status')).toHaveTextContent('Ingen treff');
});

test('the close button for screen readers is in the language of the locale', async () => {
  const user = userEvent.setup();
  render(
    <LocaleProvider locale="nb">
      <App />
    </LocaleProvider>,
  );
  await openPalette(user);
  const dialog = screen.getByRole('dialog', { name: 'Kommandoer' });

  expect(
    within(dialog).queryByRole('button', { name: 'Dismiss popup' }),
  ).toBeNull();

  await user.click(within(dialog).getByRole('button', { name: 'Lukk' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Kommandoer' })).toBeNull(),
  );

  expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
});

test('placeholder and emptyText props win', async () => {
  render(
    <CommandPalette
      items={[]}
      isOpen
      onDismiss={() => {}}
      placeholder="Find a page"
      emptyText="Nothing here"
    />,
  );

  expect(await screen.findByRole('combobox', { name: 'Find a page' })).toBe(
    input(),
  );
  expect(screen.getByRole('status')).toHaveTextContent('Nothing here');
});

test('the item and group types compile', () => {
  const group: CommandPaletteGroup = { label: 'Pages', items: [item('Home')] };
  const list: CommandPaletteProps['items'] = [group, item('Search')];

  expect(list).toHaveLength(2);
});

test('the search field disables autocorrect and auto-capitalization', async () => {
  const user = userEvent.setup();
  render(<App />);
  await openPalette(user);

  expect(input()).toHaveAttribute('autocorrect', 'off');
  expect(input()).toHaveAttribute('autocapitalize', 'none');
});

test('hovering an item makes it active only on devices that can hover', async () => {
  const user = userEvent.setup();
  // Default jsdom matchMedia returns false (touch device, no hover).
  const { unmount } = render(<App />);
  await openPalette(user);
  await waitFor(() =>
    expect(option('Search')).toHaveAttribute('data-active-item', 'true'),
  );
  await user.hover(option('Home'));

  expect(option('Search')).toHaveAttribute('data-active-item', 'true');
  expect(option('Home')).not.toHaveAttribute('data-active-item');

  unmount();

  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: query === '(hover: hover)',
        media: query,
      }) as MediaQueryList,
  );
  render(<App />);
  await openPalette(user);
  await user.hover(option('Home'));

  expect(option('Home')).toHaveAttribute('data-active-item', 'true');
});

test('moving between options with arrows and hover does not rerun the filter', async () => {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: query === '(hover: hover)',
        media: query,
      }) as MediaQueryList,
  );
  const user = userEvent.setup();
  const filter = vi.fn((entry: CommandPaletteItem, query: string) =>
    entry.label.toLowerCase().includes(query.toLowerCase()),
  );
  render(<App filter={filter} />);
  await openPalette(user);
  await user.keyboard('e');

  expect(filter).toHaveBeenCalled();

  filter.mockClear();
  await user.keyboard('{ArrowDown}');

  expect(input()).toHaveAttribute('aria-activedescendant', option('Home').id);

  await user.keyboard('{ArrowUp}');

  expect(input()).toHaveAttribute('aria-activedescendant', option('Search').id);

  await user.hover(option('Settings'));

  expect(option('Settings')).toHaveAttribute('data-active-item', 'true');
  expect(filter).not.toHaveBeenCalled();
});
