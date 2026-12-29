import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useEffect, useState } from 'react';

import {
  type ActionSheetAction,
  type ActionSheetOptions,
  ActionSheetProvider,
  useActionSheet,
} from './ActionSheet';
import { type ButtonIntent } from './Button';
import { LocaleProvider, useLocale } from './LocaleProvider';
import { Modal } from './Modal';
import { ThemeProvider, createTheme } from './theme';

const actions = [
  { id: 'share', label: 'Share', icon: <span>Decorative</span> },
  { id: 'locked', label: 'Copy', disabled: true },
  { id: 'relocate', label: 'Move', description: 'Choose a workspace' },
  { id: 'delete', label: 'Delete', intent: 'danger' },
] as const;
const answers = vi.fn();

beforeEach(() => {
  answers.mockClear();
  // Ariakit only moves focus to elements that take up space.
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    new DOMRect(0, 0, 100, 44),
  ] as unknown as DOMRectList);
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function More(options: ActionSheetOptions) {
  const choose = useActionSheet();
  return (
    <button type="button" onClick={() => choose(options).then(answers)}>
      More
    </button>
  );
}

const button = (name: string) => screen.getByRole('button', { name });

test('filtering keeps the original ID, including with repeated labels', async () => {
  const user = userEvent.setup();
  render(
    <ActionSheetProvider>
      <More
        title="Project"
        searchable
        actions={[
          ...actions,
          { id: 'team', label: 'Café', disabled: true },
          { id: 'personal', label: 'Café' },
        ]}
      />
    </ActionSheetProvider>,
  );
  const trigger = button('More');
  await user.click(trigger);
  const dialog = await screen.findByRole('dialog', { name: 'Project' });
  const search = screen.getByRole('searchbox', { name: 'Search' });
  await waitFor(() => expect(search).toHaveFocus());
  // Arrow keys can be used by the input method while composing.
  fireEvent.keyDown(search, { key: 'ArrowDown', isComposing: true });
  fireEvent.keyDown(search, { key: 'ArrowDown', keyCode: 229 });

  expect(search).toHaveFocus();

  await user.type(search, '  CAFE ');

  expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
  expect(screen.getAllByRole('button', { name: 'Café' })).toHaveLength(2);

  await user.keyboard('{ArrowDown}{Enter}');
  await waitFor(() => expect(answers).toHaveBeenCalledWith('personal'));
  await waitFor(() => expect(dialog).not.toBeVisible());
  await waitFor(() => expect(trigger).toHaveFocus());
});

test('the message is the description of the dialog, and false clears it', async () => {
  const { result } = renderHook(useActionSheet, {
    wrapper: ActionSheetProvider,
  });
  await act(async () => {
    void result.current({
      title: 'Delete Summer trip?',
      message: 'This removes the project and all its files.',
      actions,
    });
  });
  const dialog = await screen.findByRole('dialog', {
    name: 'Delete Summer trip?',
  });

  expect(dialog).toHaveAccessibleDescription(
    'This removes the project and all its files.',
  );

  await act(async () => {
    void result.current({ title: 'Project', message: false, actions });
  });
  const next = await screen.findByRole('dialog', { name: 'Project' });

  // False from `cond && 'Text'` leaves no empty description.
  expect(next).not.toHaveAttribute('aria-describedby');
  expect(
    screen.queryByText('This removes the project and all its files.'),
  ).toBeNull();
});

test('a replacement in the same dialog starts with a new message', async () => {
  const user = userEvent.setup();
  function Details({ name }: { name: string }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        {name}{' '}
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          Details
        </button>
      </>
    );
  }
  let choose!: ReturnType<typeof useActionSheet>;
  function Keep() {
    const open = useActionSheet();
    useEffect(() => {
      choose = open;
    }, [open]);
    return null;
  }
  render(
    <ActionSheetProvider>
      <Keep />
      <More
        title="A"
        message={<Details name="Project A" />}
        actions={actions}
      />
    </ActionSheetProvider>,
  );
  await user.click(button('More'));
  const dialog = await screen.findByRole('dialog', { name: 'A' });
  await user.click(button('Details'));

  expect(button('Details')).toHaveAttribute('aria-expanded', 'true');

  await act(async () => {
    void choose({ title: 'B', message: <Details name="Project B" />, actions });
  });

  expect(await screen.findByRole('dialog', { name: 'B' })).toBe(dialog);
  expect(dialog).toHaveAccessibleDescription('Project B Details');
  expect(button('Details')).toHaveAttribute('aria-expanded', 'false');

  await act(async () => {
    void choose({ title: 'C', message: false, actions });
  });

  expect(await screen.findByRole('dialog', { name: 'C' })).toBe(dialog);
  expect(dialog).not.toHaveAttribute('aria-describedby');
});

test('search finds an action by its description when it is text', async () => {
  const user = userEvent.setup();
  render(
    <ActionSheetProvider>
      <More
        title="Move to workspace"
        searchable
        actions={[
          { id: 'design', label: 'Design', description: 'Owner: Åse' },
          { id: 'sales', label: 'Sales', description: 42 },
          { id: 'studio', label: 'Studio', description: <b>Owner: Ase</b> },
        ]}
      />
    </ActionSheetProvider>,
  );
  await user.click(button('More'));
  const search = await screen.findByRole('searchbox');
  await user.type(search, 'owner: ase');

  expect(button('Design')).toBeVisible();
  // An element has no text to search before it renders.
  expect(screen.queryByRole('button', { name: 'Studio' })).toBeNull();

  await user.clear(search);
  await user.type(search, '42');

  expect(button('Sales')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Design' })).toBeNull();

  // The end of the label and the start of the description are not one text.
  await user.clear(search);
  await user.type(search, 'signowner');

  expect(screen.getByRole('status')).toHaveTextContent('No matches');
});

test('Escape during composition leaves the filter and the sheet alone', async () => {
  const user = userEvent.setup();
  render(
    <ActionSheetProvider>
      <More title="Project" actions={actions} searchable />
    </ActionSheetProvider>,
  );
  await user.click(button('More'));
  const search = await screen.findByRole('searchbox');
  await user.type(search, 'mov');
  const handledByBrowser = fireEvent.keyDown(search, {
    key: 'Escape',
    isComposing: true,
  });

  expect(search).toHaveValue('mov');
  expect(handledByBrowser).toBe(true);
  expect(button('Move')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
  expect(answers).not.toHaveBeenCalled();

  await user.keyboard('{Escape}');
  await waitFor(() => expect(answers.mock.calls).toEqual([[null]]));
});

test('names actions by their labels and skips disabled actions with the keyboard', async () => {
  const user = userEvent.setup();
  render(
    <ActionSheetProvider>
      <More title="Project" actions={actions} />
    </ActionSheetProvider>,
  );
  await user.click(button('More'));
  await waitFor(() => expect(button('Share')).toHaveFocus());

  expect(screen.queryByRole('searchbox')).toBeNull();
  expect(button('Move')).toHaveAccessibleDescription('Choose a workspace');
  expect(button('Copy')).toBeDisabled();

  await user.keyboard('{ArrowDown}');

  expect(button('Move')).toHaveFocus();

  await user.keyboard('{End}');

  expect(button('Delete')).toHaveFocus();

  await user.keyboard('{Home}{ArrowUp}');

  expect(button('Delete')).toHaveFocus();

  await user.keyboard('{Enter}');
  await waitFor(() => expect(answers).toHaveBeenCalledWith('delete'));

  expect(answers).toHaveBeenCalledTimes(1);
});

test('opens inside a modal, cancels on Escape even while filtering and restores focus', async () => {
  const user = userEvent.setup();
  render(
    <ActionSheetProvider>
      <Modal title="Edit" onDismiss={vi.fn()}>
        <More title="Project" actions={actions} searchable />
      </Modal>
    </ActionSheetProvider>,
  );
  const trigger = await screen.findByRole('button', { name: 'More' });
  await user.click(trigger);
  const search = await screen.findByRole('searchbox');
  await user.type(search, 'none');

  expect(screen.getByRole('status')).toHaveTextContent('No matches');

  await user.keyboard('{ArrowDown}{Escape}');
  await waitFor(() => expect(answers).toHaveBeenCalledWith(null));
  await waitFor(() => expect(trigger).toHaveFocus());

  expect(screen.getByRole('dialog', { name: 'Edit' })).toBeVisible();

  await user.click(trigger);

  expect(await screen.findByRole('searchbox')).toHaveValue('');

  await user.click(button('Move'));
  await waitFor(() =>
    expect(answers.mock.calls).toEqual([[null], ['relocate']]),
  );
  await waitFor(() => expect(trigger).toHaveFocus());
});

test('uses the caller’s locale and translations for a long list and an empty result', async () => {
  function Locale() {
    return <>{useLocale()}</>;
  }
  const user = userEvent.setup();
  render(
    <ActionSheetProvider>
      <LocaleProvider
        locale="nb-NO"
        texts={{ 'picker.noMatches': 'Fant ingen valg' }}
      >
        <div lang="nb">
          <More
            title="Prosjekt"
            actions={Array.from({ length: 11 }, (_, i) => ({
              id: String(i),
              label: `Valg ${i}`,
              description: i === 0 ? <Locale /> : undefined,
            }))}
          />
        </div>
      </LocaleProvider>
    </ActionSheetProvider>,
  );
  await user.click(button('More'));
  const search = await screen.findByRole('searchbox', { name: 'Søk' });

  expect(button('Valg 0')).toHaveAccessibleDescription('nb-NO');

  await user.type(search, 'ingenting');

  expect(button('Tøm søket')).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent('Fant ingen valg');

  await user.click(button('Avbryt'));
  await waitFor(() => expect(answers.mock.calls).toEqual([[null]]));
});

test('a backdrop click cancels even with no actions', async () => {
  const user = userEvent.setup();
  render(
    <ActionSheetProvider>
      <More title="Project" actions={[]} cancelLabel="Back" />
    </ActionSheetProvider>,
  );
  const trigger = button('More');
  await user.click(trigger);
  await waitFor(() => expect(button('Back')).toHaveFocus());
  await user.click(document.querySelector('[data-backdrop]')!);
  await waitFor(() => expect(answers.mock.calls).toEqual([[null]]));
  await waitFor(() => expect(trigger).toHaveFocus());
});

test('replacement starts a new search, unmount and late calls cancel', async () => {
  const user = userEvent.setup();
  let choose!: ReturnType<typeof useActionSheet>;
  function Keep() {
    const open = useActionSheet();
    useEffect(() => {
      choose = open;
    }, [open]);
    return null;
  }
  const { unmount } = render(
    <ActionSheetProvider>
      <LocaleProvider locale="nb">
        <Keep />
      </LocaleProvider>
      <More title="Project" actions={actions} searchable />
    </ActionSheetProvider>,
  );
  await user.click(button('More'));
  await user.type(
    await screen.findByRole('searchbox', { name: 'Search' }),
    'share',
  );
  await act(async () => {
    const next: Promise<'share' | 'locked' | 'relocate' | 'delete' | null> =
      choose({ title: 'File', actions, searchable: true });
    void next.then(answers);
  });
  await screen.findByRole('dialog', { name: 'File' });

  expect(answers.mock.calls).toEqual([[null]]);

  const search = screen.getByRole('searchbox', { name: 'Søk' });

  expect(search).toHaveValue('');
  expect(search).toHaveFocus();

  await user.keyboard('{ArrowUp}');

  expect(button('Delete')).toHaveFocus();

  await user.click(button('Copy'));

  expect(answers.mock.calls).toEqual([[null]]);

  await user.click(button('Share'));
  await waitFor(() => expect(answers.mock.calls).toEqual([[null], ['share']]));
  await waitFor(() => expect(button('More')).toHaveFocus());
  await user.click(button('More'));
  await screen.findByRole('dialog');
  unmount();
  await waitFor(() =>
    expect(answers.mock.calls).toEqual([[null], ['share'], [null]]),
  );

  expect(await choose({ title: 'Late', actions })).toBeNull();
});

test('replacement moves focus when it adds or removes Search', async () => {
  const user = userEvent.setup();
  const { result } = renderHook(useActionSheet, {
    wrapper: ActionSheetProvider,
  });
  async function ask(searchable: boolean) {
    await act(async () => {
      void result
        .current({ title: 'Project', actions, searchable })
        .then(answers);
    });
  }

  await ask(false);
  await waitFor(() => expect(button('Share')).toHaveFocus());
  await ask(true);
  await waitFor(() => expect(screen.getByRole('searchbox')).toHaveFocus());
  await ask(false);

  expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();

  await waitFor(() => expect(button('Share')).toHaveFocus());
  await user.keyboard('{Enter}');
  await waitFor(() =>
    expect(answers.mock.calls).toEqual([[null], [null], ['share']]),
  );
});

test('a swipe cancels on phones without opening the on-screen keyboard', async () => {
  const original = window.matchMedia;
  window.matchMedia = (query) => {
    const media = original(query);
    Object.defineProperty(media, 'matches', {
      value: query.includes('min-width: 0px'),
    });
    return media;
  };
  try {
    const user = userEvent.setup();
    render(
      <ActionSheetProvider>
        <More title="Project" actions={actions} searchable />
      </ActionSheetProvider>,
    );
    const trigger = button('More');
    await user.click(trigger);
    await waitFor(() => expect(button('Share')).toHaveFocus());
    const header = screen.getByText('Project').closest('header')!;
    const touch = {
      pointerType: 'touch',
      isPrimary: true,
      pointerId: 1,
      clientX: 80,
    };
    fireEvent.pointerDown(header, { ...touch, clientY: 100 });
    fireEvent.pointerMove(header, { ...touch, clientY: 240 });
    fireEvent.pointerUp(header, { ...touch, clientY: 240 });
    await waitFor(() => expect(answers.mock.calls).toEqual([[null]]));
    await waitFor(() => expect(trigger).toHaveFocus());
  } finally {
    window.matchMedia = original;
  }
});

test.each(['document', 'heading'])(
  'a press on the %s replaces a stale pointer location and keeps the focused field as fallback',
  async (target) => {
    const user = userEvent.setup();
    const { result } = renderHook(useActionSheet, {
      wrapper: ActionSheetProvider,
    });
    render(
      <>
        <button type="button">Outside</button>
        <dialog open aria-label="Editor">
          <h2>Project details</h2>
          <input aria-label="Name" />
        </dialog>
      </>,
    );
    fireEvent.pointerDown(button('Outside'));
    const input = screen.getByRole('textbox');
    input.focus();
    fireEvent.pointerDown(
      target === 'document' ? document : screen.getByRole('heading'),
    );
    await act(async () => {
      void result.current({ title: 'Project', actions });
    });
    const editor = screen.getByRole('dialog', { name: 'Editor' });

    expect(editor).toContainElement(
      await screen.findByRole('dialog', { name: 'Project' }),
    );

    await waitFor(() => expect(button('Share')).toHaveFocus());
    await user.keyboard('{Escape}');
    await waitFor(() => expect(input).toHaveFocus());
  },
);

test('a keyboard request follows and restores focus inside a shadow root', async () => {
  const user = userEvent.setup();
  const host = document.createElement('div');
  document.body.append(host);
  const root = host.attachShadow({ mode: 'open' });
  const section = document.createElement('div');
  section.lang = 'nb';
  root.append(section);
  try {
    render(
      <ActionSheetProvider>
        <More title="Project" actions={actions} />
      </ActionSheetProvider>,
      { container: section },
    );
    const trigger = section.querySelector('button')!;
    trigger.focus();
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog', { name: 'Project' });

    expect(dialog).toHaveAttribute('lang', 'nb');

    await waitFor(() => expect(button('Share')).toHaveFocus());
    await user.keyboard('{Escape}');
    await waitFor(() => expect(root.activeElement).toBe(trigger));
  } finally {
    host.remove();
  }
});

test.each(['removed', 'hidden', 'inert'])(
  'focus returns to the previous field when the clicked trigger is %s',
  async (state) => {
    const user = userEvent.setup();
    const app = (showTrigger: boolean) => (
      <ActionSheetProvider>
        <input aria-label="Name" />
        <div
          hidden={!showTrigger && state === 'hidden'}
          inert={!showTrigger && state === 'inert'}
        >
          {(showTrigger || state !== 'removed') && (
            <More title="Project" actions={actions} />
          )}
        </div>
      </ActionSheetProvider>
    );
    const { rerender } = render(app(true));
    const name = screen.getByRole('textbox', { name: 'Name' });
    await user.click(name);
    // Like a Safari click that leaves focus in the input.
    const trigger = button('More');
    trigger.addEventListener('mousedown', (event) => event.preventDefault(), {
      once: true,
    });
    await user.click(trigger);
    await waitFor(() => expect(button('Share')).toHaveFocus());
    rerender(app(false));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(name).toHaveFocus());
  },
);

test('useActionSheet needs its provider', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});

  expect(() => render(<More title="Project" actions={actions} />)).toThrow(
    '<ActionSheetProvider>',
  );
});

test('an action takes any ButtonIntent, so old factories still compile', () => {
  function action(intent: ButtonIntent): ActionSheetAction {
    return { id: 'save', label: 'Save', intent };
  }

  expect(action('neutral').intent).toBe('neutral');
});

// matchMedia only matches the phone breakpoint, so the sheet is a phone
// sheet. Call the returned function to undo it.
function asPhone() {
  const original = window.matchMedia;
  window.matchMedia = (query) => {
    const media = original(query);
    Object.defineProperty(media, 'matches', {
      value: query.includes('min-width: 0px'),
    });
    return media;
  };
  return () => {
    window.matchMedia = original;
  };
}

// jsdom has no layout. A window of 1000 by 800, and a popover of 320 by
// 200.
function withLayout() {
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(
    1000,
  );
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(
    800,
  );
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(320);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(200);
}

test('grouped on larger screens is a popover by its button, without Cancel', async () => {
  withLayout();
  const user = userEvent.setup();
  render(
    <ActionSheetProvider>
      <More
        title="Summer trip"
        message="Shared with 4 people."
        appearance="grouped"
        actions={actions}
      />
    </ActionSheetProvider>,
  );
  const trigger = button('More');
  let anchor = new DOMRect(500, 100, 80, 44);
  vi.spyOn(trigger, 'getBoundingClientRect').mockImplementation(() => anchor);
  await user.click(trigger);
  const dialog = await screen.findByRole('dialog', { name: 'Summer trip' });

  expect(dialog).toHaveAccessibleDescription('Shared with 4 people.');
  // The title is in the card, as the heading that names the dialog.
  expect(
    screen.getByRole('heading', { name: 'Summer trip' }).closest('header'),
  ).toBeNull();
  // Centered below the button.
  expect(dialog.style.left).toBe(`${540 - 160}px`);
  expect(dialog.style.top).toBe(`${144 + 8}px`);

  // Above it when there is no room below, and inside the window.
  anchor = new DOMRect(980, 700, 20, 44);
  fireEvent(window, new Event('resize'));
  await waitFor(() => expect(dialog.style.top).toBe(`${700 - 8 - 200}px`));

  expect(dialog.style.left).toBe(`${1000 - 16 - 320}px`);
  // A tap outside or Escape cancels, as on an iPad.
  expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();

  await waitFor(() => expect(button('Share')).toHaveFocus());
  await user.keyboard('{ArrowDown}');

  expect(button('Move')).toHaveFocus();

  await user.keyboard('{Escape}');
  await waitFor(() => expect(answers.mock.calls).toEqual([[null]]));
  await waitFor(() => expect(trigger).toHaveFocus());
  // The closed panel stays, hidden, and no longer follows the button.
  await waitFor(() => expect(dialog).not.toBeVisible());

  expect(dialog.style.top).toBe('');

  anchor = new DOMRect(500, 100, 80, 44);
  fireEvent(window, new Event('resize'));
  await new Promise(requestAnimationFrame);

  expect(dialog.style.top).toBe('');
});

test('a new request with the list look in the same panel is placed by Modal again', async () => {
  withLayout();
  let choose: ReturnType<typeof useActionSheet>;
  function Ask() {
    choose = useActionSheet();
    return (
      <button
        type="button"
        onClick={() =>
          choose({ title: 'Grouped', appearance: 'grouped', actions })
        }
      >
        Ask
      </button>
    );
  }
  const user = userEvent.setup();
  render(
    <ActionSheetProvider>
      <Ask />
    </ActionSheetProvider>,
  );
  await user.click(button('Ask'));
  const dialog = await screen.findByRole('dialog', { name: 'Grouped' });

  expect(dialog.style.top).not.toBe('');

  await waitFor(() => expect(button('Share')).toHaveFocus());
  await act(async () => {
    void choose({ title: 'List', appearance: 'list', actions });
  });
  const list = await screen.findByRole('dialog', { name: 'List' });

  expect(list).toBe(dialog);
  expect(list.style.left).toBe('');
  expect(list.style.top).toBe('');
});

test('grouped without a button to show it by is centered', async () => {
  withLayout();
  const cancelFrame = vi.spyOn(window, 'cancelAnimationFrame');
  const { result, unmount } = renderHook(useActionSheet, {
    wrapper: ActionSheetProvider,
  });
  await act(async () => {
    void result.current({ title: 'Project', appearance: 'grouped', actions });
  });
  const dialog = await screen.findByRole('dialog', { name: 'Project' });

  expect(dialog.style.left).toBe(`${(1000 - 320) / 2}px`);
  expect(dialog.style.top).toBe(`${(800 - 200) / 2}px`);

  // A move that waits for the next frame is dropped when it closes.
  fireEvent.scroll(window);
  unmount();

  expect(cancelFrame).toHaveBeenCalled();
});

test('grouped on phones has Cancel in a card of its own', async () => {
  const restore = asPhone();
  try {
    const user = userEvent.setup();
    render(
      <ActionSheetProvider>
        <More title="Project" appearance="grouped" actions={actions} />
      </ActionSheetProvider>,
    );
    await user.click(button('More'));
    const dialog = await screen.findByRole('dialog', { name: 'Project' });

    // Placed by the sheet, not next to the button.
    expect(dialog.style.top).toBe('');

    await user.click(button('Cancel'));
    await waitFor(() => expect(answers.mock.calls).toEqual([[null]]));
  } finally {
    restore();
  }
});

test('the native look has a close button in place of Cancel', async () => {
  const restore = asPhone();
  try {
    const user = userEvent.setup();
    render(
      <ThemeProvider
        theme={createTheme({ sheet: { appearance: 'native' } })}
        injectCssCustomProperties={false}
      >
        <ActionSheetProvider>
          <More title="Project" actions={actions} />
        </ActionSheetProvider>
      </ThemeProvider>,
    );
    await user.click(button('More'));
    await screen.findByRole('dialog', { name: 'Project' });

    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();

    // The first action still has focus, not the close button.
    await waitFor(() => expect(button('Share')).toHaveFocus());

    await user.click(button('Close'));
    await waitFor(() => expect(answers.mock.calls).toEqual([[null]]));
  } finally {
    restore();
  }
});

test('the native look keeps Cancel when it has a text of its own', async () => {
  const restore = asPhone();
  try {
    const user = userEvent.setup();
    render(
      <ThemeProvider
        theme={createTheme({ sheet: { appearance: 'native' } })}
        injectCssCustomProperties={false}
      >
        <ActionSheetProvider>
          <More title="Project" cancelLabel="Not now" actions={actions} />
        </ActionSheetProvider>
      </ThemeProvider>,
    );
    await user.click(button('More'));
    await user.click(await screen.findByRole('button', { name: 'Not now' }));
    await waitFor(() => expect(answers.mock.calls).toEqual([[null]]));
  } finally {
    restore();
  }
});

test('the theme picks the look, and the options win', async () => {
  const user = userEvent.setup();
  render(
    <ThemeProvider
      theme={createTheme({ actionSheet: { appearance: 'grouped' } })}
      injectCssCustomProperties={false}
    >
      <ActionSheetProvider>
        <More title="Grouped" actions={actions} />
        <More title="List" appearance="list" actions={actions} />
      </ActionSheetProvider>
    </ThemeProvider>,
  );
  const [grouped, list] = screen.getAllByRole('button', { name: 'More' });
  await user.click(grouped);
  await screen.findByRole('dialog', { name: 'Grouped' });

  expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();

  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await user.click(list);
  await screen.findByRole('dialog', { name: 'List' });

  expect(button('Cancel')).toBeInTheDocument();
});

test('grouped is shown by a field that is not a button, and centered when it is gone', async () => {
  withLayout();
  function Row() {
    const choose = useActionSheet();
    return (
      <div
        role="row"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            void choose({ title: 'Row', appearance: 'grouped', actions });
          }
        }}
      />
    );
  }
  const user = userEvent.setup();
  const { rerender } = render(
    <ActionSheetProvider>
      <Row />
    </ActionSheetProvider>,
  );
  const row = screen.getByRole('row');
  vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(100, 100, 200, 40),
  );
  row.focus();
  await user.keyboard('{Enter}');
  const dialog = await screen.findByRole('dialog', { name: 'Row' });

  expect(dialog.style.left).toBe(`${200 - 160}px`);

  rerender(<ActionSheetProvider>{null}</ActionSheetProvider>);

  expect(row).not.toBeInTheDocument();

  fireEvent(window, new Event('resize'));
  await waitFor(() => expect(dialog.style.left).toBe(`${(1000 - 320) / 2}px`));
});

test.each([
  ['no actions', []],
  ['only disabled actions', [{ id: 'locked', label: 'Copy', disabled: true }]],
])(
  'a grouped popover replaced with %s keeps focus in the dialog',
  async (_, next) => {
    let choose: ReturnType<typeof useActionSheet>;
    function Ask() {
      choose = useActionSheet();
      return (
        <button
          type="button"
          onClick={() =>
            choose({ title: 'First', appearance: 'grouped', actions }).then(
              answers,
            )
          }
        >
          Ask
        </button>
      );
    }
    const user = userEvent.setup();
    render(
      <ActionSheetProvider>
        <Ask />
      </ActionSheetProvider>,
    );
    const trigger = button('Ask');
    await user.click(trigger);
    await waitFor(() => expect(button('Share')).toHaveFocus());
    await act(async () => {
      void choose({ title: 'Next', appearance: 'grouped', actions: next }).then(
        answers,
      );
    });
    const dialog = await screen.findByRole('dialog', { name: 'Next' });

    expect(dialog).toHaveFocus();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(answers.mock.calls).toEqual([[null], [null]]));
    await waitFor(() => expect(trigger).toHaveFocus());
  },
);

test('a grouped popover follows its button without an event', async () => {
  withLayout();
  const user = userEvent.setup();
  render(
    <ActionSheetProvider>
      <More title="Project" appearance="grouped" actions={actions} />
    </ActionSheetProvider>,
  );
  const trigger = button('More');
  let anchor = new DOMRect(500, 100, 80, 44);
  vi.spyOn(trigger, 'getBoundingClientRect').mockImplementation(() => anchor);
  await user.click(trigger);
  const dialog = await screen.findByRole('dialog', { name: 'Project' });

  expect(dialog.style.left).toBe(`${540 - 160}px`);

  // Content that loads moves the button, with no resize or scroll.
  anchor = new DOMRect(300, 100, 80, 44);
  await waitFor(() => expect(dialog.style.left).toBe(`${340 - 160}px`));
  // Hidden, the button has no size.
  anchor = new DOMRect(0, 0, 0, 0);
  await waitFor(() => expect(dialog.style.left).toBe(`${(1000 - 320) / 2}px`));
});

test('a grouped popover stays by its button when the click replaces the pressed icon', async () => {
  withLayout();
  function Busy() {
    const choose = useActionSheet();
    const [busy, setBusy] = useState(false);
    return (
      <button
        type="button"
        onClick={() => {
          setBusy(true);
          void choose({ title: 'Project', appearance: 'grouped', actions });
        }}
      >
        {busy ? <span key="busy">Wait</span> : <span key="idle">More</span>}
      </button>
    );
  }
  const user = userEvent.setup();
  render(
    <ActionSheetProvider>
      <Busy />
    </ActionSheetProvider>,
  );
  const trigger = button('More');
  vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(500, 100, 80, 44),
  );
  await user.click(screen.getByText('More'));
  const dialog = await screen.findByRole('dialog', { name: 'Project' });

  expect(screen.queryByText('More')).toBeNull();

  await waitFor(() => expect(button('Share')).toHaveFocus());

  expect(dialog.style.left).toBe(`${540 - 160}px`);
});

test('a grouped popover stays in the part of the window the keyboard leaves', async () => {
  withLayout();
  // The keyboard leaves 380px, 120px down the page.
  const visual = Object.assign(new EventTarget(), {
    scale: 1,
    offsetTop: 120,
    offsetLeft: 0,
    width: 1000,
    height: 380,
  });
  const original = window.visualViewport;
  vi.stubGlobal('visualViewport', visual);
  try {
    const user = userEvent.setup();
    render(
      <ActionSheetProvider>
        <More title="Project" appearance="grouped" actions={actions} />
      </ActionSheetProvider>,
    );
    const trigger = button('More');
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(500, 400, 80, 44),
    );
    await user.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: 'Project' });

    // Above the button, as there is no room below it over the keyboard.
    expect(dialog.style.top).toBe(`${400 - 8 - 200}px`);
    expect(dialog.style.maxHeight).toBe(`${380 - 32}px`);

    // Zoomed in, the visual viewport is only a part: the window counts.
    visual.scale = 2;
    await waitFor(() => expect(dialog.style.maxHeight).toBe(`${800 - 32}px`));
  } finally {
    vi.stubGlobal('visualViewport', original);
  }
});

test('a grouped popover is next to its button when iOS has moved the page', async () => {
  withLayout();
  const moved = 120;
  const visual = Object.assign(new EventTarget(), {
    scale: 1,
    offsetTop: moved,
    pageTop: moved,
    offsetLeft: 0,
    width: 1000,
    height: 380,
  });
  vi.stubGlobal('visualViewport', visual);
  vi.stubGlobal('scrollY', moved);
  try {
    const user = userEvent.setup();
    render(
      <ActionSheetProvider>
        <More title="Project" appearance="grouped" actions={actions} />
      </ActionSheetProvider>,
    );
    const trigger = button('More');
    // From the top of what the user sees.
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(500, 280, 80, 44),
    );

    await user.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: 'Project' });

    // `position: fixed` counts from the top of the window.
    expect(dialog.style.top).toBe(`${280 - 8 - 200 + moved}px`);
  } finally {
    vi.unstubAllGlobals();
  }
});

test('focus stays in a grouped sheet when the window gets wider or narrower', async () => {
  const { resize, restore } = switchableBreakpoints();
  try {
    const user = userEvent.setup();
    render(
      <ActionSheetProvider>
        <More title="Project" appearance="grouped" actions={actions} />
      </ActionSheetProvider>,
    );
    const trigger = button('More');
    await user.click(trigger);
    await screen.findByRole('dialog', { name: 'Project' });
    // Cancel is only on phones. It goes, and the first action takes focus.
    button('Cancel').focus();
    resize(false);

    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    expect(button('Share')).toHaveFocus();

    await user.keyboard('{ArrowDown}');

    expect(button('Move')).toHaveFocus();

    // An action that is still there keeps focus.
    resize(true);

    expect(button('Move')).toHaveFocus();

    resize(false);

    expect(button('Move')).toHaveFocus();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(answers.mock.calls).toEqual([[null]]));
    await waitFor(() => expect(trigger).toHaveFocus());
    // The closed sheet leaves focus alone.
    resize(true);

    expect(trigger).toHaveFocus();
  } finally {
    restore();
  }
});

test('focus stays in a native sheet when the window gets wider or narrower', async () => {
  const { resize, restore } = switchableBreakpoints();
  try {
    const user = userEvent.setup();
    render(
      <ThemeProvider
        theme={createTheme({ sheet: { appearance: 'native' } })}
        injectCssCustomProperties={false}
      >
        <ActionSheetProvider>
          <More title="Project" actions={actions} searchable />
        </ActionSheetProvider>
      </ThemeProvider>,
    );
    await user.click(button('More'));
    await screen.findByRole('dialog', { name: 'Project' });

    // Only phones have the close button.
    act(() => button('Close').focus());
    resize(false);

    expect(screen.getByRole('searchbox')).toHaveFocus();

    // Search is in both looks, so it keeps focus.
    resize(true);

    expect(screen.getByRole('searchbox')).toHaveFocus();

    // Only larger screens have Cancel.
    resize(false);
    act(() => button('Cancel').focus());
    resize(true);

    expect(button('Share')).toHaveFocus();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(button('More')).toHaveFocus());
  } finally {
    restore();
  }
});

test('the dialog takes focus when a wider window removes Cancel and no action is enabled', async () => {
  const { resize, restore } = switchableBreakpoints();
  try {
    const user = userEvent.setup();
    render(
      <ActionSheetProvider>
        <More
          title="Project"
          appearance="grouped"
          actions={[{ id: 'locked', label: 'Copy', disabled: true }]}
        />
      </ActionSheetProvider>,
    );
    await user.click(button('More'));
    const dialog = await screen.findByRole('dialog', { name: 'Project' });
    await waitFor(() => expect(button('Cancel')).toHaveFocus());
    resize(false);

    expect(dialog).toHaveFocus();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(button('More')).toHaveFocus());
  } finally {
    restore();
  }
});

// The breakpoints of a phone at first. `resize(false)` makes it a tablet,
// and tells the components.
function switchableBreakpoints() {
  let phone = true;
  const handlers = new Set<() => void>();
  const original = window.matchMedia;
  window.matchMedia = (query) =>
    ({
      media: query,
      // A phone, or a tablet: every breakpoint up to 600px matches.
      matches: phone
        ? query.includes('min-width: 0px')
        : !query.includes('1200px'),
      addEventListener: (_: string, handler: () => void) => {
        handlers.add(handler);
      },
      removeEventListener: (_: string, handler: () => void) => {
        handlers.delete(handler);
      },
    }) as unknown as MediaQueryList;
  return {
    resize: (toPhone: boolean) =>
      act(() => {
        phone = toPhone;
        handlers.forEach((handler) => handler());
      }),
    restore: () => {
      window.matchMedia = original;
    },
  };
}
