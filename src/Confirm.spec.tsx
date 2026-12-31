import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import {
  Activity,
  StrictMode,
  Suspense,
  startTransition,
  use,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { type ConfirmOptions, ConfirmProvider, useConfirm } from './Confirm';
import { DropdownMenu } from './DropdownMenu';
import { ListGroup, ListGroupItem } from './ListGroup';
import { LocaleProvider } from './LocaleProvider';
import { Modal } from './Modal';
import { watchRejections } from './testRejections';
import { convertToDarkTheme, createTheme, ThemeProvider } from './theme';
import { ThemeScope } from './ThemeScope';

const answers: boolean[] = [];

beforeEach(() => {
  answers.length = 0;
  // jsdom has no layout, and Ariakit only moves focus to what is visible.
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    {},
  ] as unknown as DOMRectList);
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function Ask({
  label = 'Ask',
  ...options
}: ConfirmOptions & { label?: string }) {
  const confirm = useConfirm();
  return (
    <button
      type="button"
      onClick={async () => {
        answers.push(await confirm(options));
      }}
    >
      {label}
    </button>
  );
}

test('resolves to true when the user confirms', async () => {
  const user = userEvent.setup();
  render(
    <ConfirmProvider>
      <Ask
        intent="danger"
        title="Delete the file?"
        description="It can not be brought back."
        confirmLabel="Delete file"
        cancelLabel="Keep"
      />
    </ConfirmProvider>,
  );

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Ask' }));
  const dialog = await screen.findByRole('dialog', {
    name: 'Delete the file?',
  });
  await waitFor(() =>
    expect(dialog).toHaveAccessibleDescription('It can not be brought back.'),
  );
  // The safe answer has focus.
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Keep' })).toHaveFocus(),
  );

  expect(answers).toEqual([]);

  await user.click(screen.getByRole('button', { name: 'Delete file' }));
  await waitFor(() => expect(answers).toEqual([true]));
  await waitFor(() => expect(dialog).not.toBeVisible());
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Ask' })).toHaveFocus(),
  );
});

test('inline translations do not restart an effect that asks for confirmation', async () => {
  const user = userEvent.setup();
  function AskOnMount() {
    const confirm = useConfirm();
    useEffect(() => {
      void confirm({ title: 'Continue?' }).then((answer) =>
        answers.push(answer),
      );
    }, [confirm]);
    return (
      <button onClick={() => confirm({ title: 'Fortsette?' })}>Ask</button>
    );
  }

  function App({ norwegian = false }) {
    return (
      <ConfirmProvider>
        <LocaleProvider
          locale={norwegian ? 'nb' : 'en'}
          texts={{ 'dialog.confirm': norwegian ? 'Ja' : 'Yes' }}
        >
          <AskOnMount />
        </LocaleProvider>
      </ConfirmProvider>
    );
  }
  const { rerender } = render(<App />);
  await screen.findByRole('button', { name: 'Yes' });
  rerender(<App />);
  await user.click(screen.getByRole('button', { name: 'Yes' }));
  await waitFor(() => expect(answers).toEqual([true]));

  rerender(<App norwegian />);
  await user.click(screen.getByRole('button', { name: 'Ask' }));
  await screen.findByRole('button', { name: 'Ja' });
  await user.click(screen.getByRole('button', { name: 'Avbryt' }));
});

test('an inline theme keeps the question open and the next request uses the new theme', async () => {
  const user = userEvent.setup();
  function Question({ title }: { title: string }) {
    const confirm = useConfirm();
    useLayoutEffect(() => {
      void confirm({ title }).then((answer) => answers.push(answer));
    }, [confirm, title]);
    return null;
  }

  function App({ dark = false }) {
    return (
      <ConfirmProvider>
        <ThemeScope
          theme={dark ? convertToDarkTheme(createTheme({})) : createTheme({})}
        >
          <Question title={dark ? 'Send?' : 'Save?'} />
        </ThemeScope>
      </ConfirmProvider>
    );
  }

  const { rerender } = render(<App />);
  const first = await screen.findByRole('dialog', { name: 'Save?' });

  expect(first.style.colorScheme).toBe('light');

  rerender(<App />);
  await user.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(answers).toEqual([true]));

  rerender(<App dark />);
  const next = await screen.findByRole('dialog', { name: 'Send?' });

  expect(next.style.colorScheme).toBe('dark');

  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(answers).toEqual([true, false]));
});

test.each(['grouped', 'default'] as const)(
  'a list in the question has the %s look of the scope that asks',
  async (appearance) => {
    const user = userEvent.setup();
    const other = appearance === 'grouped' ? 'default' : 'grouped';
    const list = (name: string) => (
      <ListGroup aria-label={name}>
        <ListGroupItem title="Kyoto" />
      </ListGroup>
    );
    render(
      <ThemeProvider theme={createTheme({ listGroup: { appearance: other } })}>
        <ConfirmProvider>
          {list('Page')}
          <ThemeScope theme={createTheme({ listGroup: { appearance } })}>
            {list('Scope')}
            <Ask title="Delete?" description={list('Question')} />
          </ThemeScope>
        </ConfirmProvider>
      </ThemeProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Ask' }));

    const classOf = (name: string) =>
      screen.getByRole('list', { name, hidden: true }).className;
    await screen.findByRole('list', { name: 'Question' });

    expect(classOf('Question')).toBe(classOf('Scope'));
    expect(classOf('Question')).not.toBe(classOf('Page'));

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
  },
);

test('resolves to false on Cancel and Escape', async () => {
  const user = userEvent.setup();
  render(
    <ConfirmProvider>
      <Ask title="Leave the page?" />
    </ConfirmProvider>,
  );

  await user.click(screen.getByRole('button', { name: 'Ask' }));
  await user.click(await screen.findByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(answers).toEqual([false]));
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );

  await user.click(screen.getByRole('button', { name: 'Ask' }));
  await screen.findByRole('dialog');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(answers).toEqual([false, false]));
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );
});

test('a new question answers the open one with false', async () => {
  const user = userEvent.setup();
  function AskTwice() {
    const confirm = useConfirm();
    return (
      <button
        type="button"
        onClick={() => {
          void confirm({ title: 'First?' }).then((x) => answers.push(x));
          void confirm({ title: 'Second?' }).then((x) => answers.push(x));
        }}
      >
        Ask
      </button>
    );
  }
  render(
    <ConfirmProvider>
      <AskTwice />
    </ConfirmProvider>,
  );

  await user.click(screen.getByRole('button', { name: 'Ask' }));
  await screen.findByRole('dialog', { name: 'Second?' });
  await waitFor(() => expect(answers).toEqual([false]));
  await user.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(answers).toEqual([false, true]));
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Ask' })).toHaveFocus(),
  );
});

test('a question still on screen does not answer the one replacing it', async () => {
  const user = userEvent.setup();
  let load = () => {};
  const data = new Promise<string>((resolve) => {
    load = () => resolve('All your data.');
  });
  function Description() {
    return use(data);
  }
  let ask: ReturnType<typeof useConfirm>;
  function Keep() {
    const confirm = useConfirm();
    useEffect(() => {
      ask = confirm;
    }, [confirm]);
    return null;
  }
  render(
    <Suspense fallback="Loading">
      <ConfirmProvider>
        <Keep />
        <Ask title="Leave the page?" />
      </ConfirmProvider>
    </Suspense>,
  );
  await user.click(screen.getByRole('button', { name: 'Ask' }));
  await screen.findByRole('dialog', { name: 'Leave the page?' });

  // The new question waits for its description. React shows the old one.
  const deleted: boolean[] = [];
  await act(async () => {
    startTransition(() => {
      void ask({
        title: 'Delete the account?',
        description: <Description />,
      }).then((x) => deleted.push(x));
    });
  });
  await waitFor(() => expect(answers).toEqual([false]));

  for (const name of ['Confirm', 'Cancel']) {
    // The click makes React try the new question again, which still waits.
    // That needs an async act, which userEvent does not work in.
    const button = screen.getByRole('button', { name });
    await act(async () => {
      fireEvent.click(button);
    });

    expect(
      screen.getByRole('dialog', { name: 'Leave the page?' }),
    ).toBeVisible();
    expect(deleted).toEqual([]);
  }

  await act(async () => load());
  await screen.findByRole('dialog', { name: 'Delete the account?' });

  expect(deleted).toEqual([]);

  await user.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(deleted).toEqual([true]));
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );
});

test('a description of false gives the question no description', async () => {
  const user = userEvent.setup();
  render(
    <ConfirmProvider>
      <Ask title="Leave the page?" description={false} />
    </ConfirmProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'Ask' }));
  const dialog = await screen.findByRole('dialog', {
    name: 'Leave the page?',
  });

  expect(dialog).not.toHaveAttribute('aria-describedby');
});

test('can ask before a Modal closes, and keep it open', async () => {
  const user = userEvent.setup();
  function Edit() {
    const confirm = useConfirm();
    const [isOpen, setOpen] = useState(true);
    return (
      <Modal
        title="Edit"
        isOpen={isOpen}
        onDismiss={async () => {
          if (await confirm({ title: 'Close without saving?' })) {
            setOpen(false);
          }
        }}
      >
        <input aria-label="Name" />
      </Modal>
    );
  }
  render(
    <ConfirmProvider>
      <Edit />
    </ConfirmProvider>,
  );
  const name = await screen.findByRole('textbox', { name: 'Name' });
  await user.click(name);

  for (let i = 0; i < 2; i++) {
    await user.keyboard('{Escape}');
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(name).toHaveFocus());
  }

  await user.keyboard('{Escape}');
  await user.click(await screen.findByRole('button', { name: 'Confirm' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );
});

test('asks again over a Modal that opened after the last question', async () => {
  const user = userEvent.setup();
  function Edit() {
    const [isOpen, setOpen] = useState(false);
    return (
      <>
        <Ask title="Sure?" />
        <button type="button" onClick={() => setOpen(true)}>
          Edit
        </button>
        {isOpen && (
          <Modal title="Edit">
            <Ask label="Ask over" title="Sure?" />
          </Modal>
        )}
      </>
    );
  }
  render(
    <ConfirmProvider>
      <Edit />
    </ConfirmProvider>,
  );

  await user.click(screen.getByRole('button', { name: 'Ask' }));
  await user.click(await screen.findByRole('button', { name: 'Cancel' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );

  await user.click(screen.getByRole('button', { name: 'Edit' }));
  const modal = await screen.findByRole('dialog', { name: 'Edit' });
  await user.click(screen.getByRole('button', { name: 'Ask over' }));
  const question = await screen.findByRole('dialog', { name: 'Sure?' });

  // It can be used, and is drawn above the modal, which has the same z-index.
  expect(question.closest('[inert]')).toBeNull();
  expect(
    modal.compareDocumentPosition(question) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();

  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus(),
  );
  await user.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(answers).toEqual([false, true]));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Ask over' })).toHaveFocus(),
  );
});

test('resolves to false on a click outside', async () => {
  const user = userEvent.setup();
  render(
    <ConfirmProvider>
      <Ask title="Leave the page?" />
    </ConfirmProvider>,
  );

  await user.click(screen.getByRole('button', { name: 'Ask' }));
  const dialog = await screen.findByRole('dialog');
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus(),
  );

  await user.click(document.querySelector('[data-backdrop]')!);
  await waitFor(() => expect(answers).toEqual([false]));
  await waitFor(() => expect(dialog).not.toBeVisible());
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Ask' })).toHaveFocus(),
  );
});

test('gives focus back after a question that follows another', async () => {
  const user = userEvent.setup();
  function AskInTurn() {
    const confirm = useConfirm();
    return (
      <button
        type="button"
        onClick={async () => {
          answers.push(await confirm({ title: 'First?' }));
          answers.push(await confirm({ title: 'Second?' }));
        }}
      >
        Ask
      </button>
    );
  }
  render(
    <ConfirmProvider>
      <AskInTurn />
    </ConfirmProvider>,
  );

  await user.click(screen.getByRole('button', { name: 'Ask' }));
  await screen.findByRole('dialog', { name: 'First?' });
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus(),
  );
  await user.click(screen.getByRole('button', { name: 'Confirm' }));

  await screen.findByRole('dialog', { name: 'Second?' });
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus(),
  );
  await user.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(answers).toEqual([true, true]));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Ask' })).toHaveFocus(),
  );
});

test('resolves to false when the provider unmounts, and after', async () => {
  const user = userEvent.setup();
  let confirmLater: ReturnType<typeof useConfirm>;
  function Keep() {
    const confirm = useConfirm();
    useEffect(() => {
      confirmLater = confirm;
    }, [confirm]);
    return null;
  }
  const { unmount } = render(
    <ConfirmProvider>
      <Keep />
      <Ask title="Leave the page?" />
    </ConfirmProvider>,
  );

  await user.click(screen.getByRole('button', { name: 'Ask' }));
  await screen.findByRole('dialog');
  unmount();
  await waitFor(() => expect(answers).toEqual([false]));

  const late = ['Still there?', 'Anyone?'].map((title) =>
    confirmLater({ title }),
  );

  expect(await Promise.all(late)).toEqual([false, false]);
});

test('can ask on mount, also in StrictMode', async () => {
  const user = userEvent.setup();
  function AskOnMount() {
    const confirm = useConfirm();
    const hasAsked = useRef(false);
    useEffect(() => {
      if (!hasAsked.current) {
        hasAsked.current = true;
        void confirm({ title: 'Continue?' }).then((x) => answers.push(x));
      }
    }, [confirm]);
    return null;
  }
  const { unmount } = render(
    <ConfirmProvider>
      <AskOnMount />
    </ConfirmProvider>,
  );
  await screen.findByRole('dialog', { name: 'Continue?' });
  await user.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(answers).toEqual([true]));
  unmount();

  answers.length = 0;
  render(
    <StrictMode>
      <ConfirmProvider>
        <AskOnMount />
      </ConfirmProvider>
    </StrictMode>,
  );
  // StrictMode unmounts and mounts at once. The question is still there.
  await screen.findByRole('dialog', { name: 'Continue?' });

  expect(answers).toEqual([]);

  await user.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(answers).toEqual([true]));
});

test('closes the question when an Activity hides the provider', async () => {
  const user = userEvent.setup();
  const app = (mode: 'visible' | 'hidden') => (
    <Activity mode={mode}>
      <ConfirmProvider>
        <Ask title="Leave the page?" />
      </ConfirmProvider>
    </Activity>
  );
  const { rerender } = render(app('visible'));
  await user.click(screen.getByRole('button', { name: 'Ask' }));
  await screen.findByRole('dialog');

  rerender(app('hidden'));
  await waitFor(() => expect(answers).toEqual([false]));
  rerender(app('visible'));
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );

  // It can ask again.
  await user.click(screen.getByRole('button', { name: 'Ask' }));
  await screen.findByRole('dialog', { name: 'Leave the page?' });
  await user.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(answers).toEqual([false, true]));
});

// Asks each time its effect runs, and only cares about the last answer.
function AskInEffect({ useAnyEffect }: { useAnyEffect: typeof useEffect }) {
  const confirm = useConfirm();
  useAnyEffect(() => {
    let ignore = false;
    void confirm({ title: 'Continue?' }).then((x) => {
      if (!ignore) {
        answers.push(x);
      }
    });
    return () => {
      ignore = true;
    };
  }, [confirm]);
  return null;
}

const effects = [
  ['useEffect', useEffect],
  ['useLayoutEffect', useLayoutEffect],
] as const;

test.each(effects)('can ask twice in %s in StrictMode', async (_, effect) => {
  const user = userEvent.setup();
  render(
    <StrictMode>
      <ConfirmProvider>
        <AskInEffect useAnyEffect={effect} />
      </ConfirmProvider>
    </StrictMode>,
  );

  await screen.findByRole('dialog', { name: 'Continue?' });

  expect(answers).toEqual([]);

  await user.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(answers).toEqual([true]));
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );
});

test.each(effects)(
  'can ask in %s when an Activity shows again',
  async (_, effect) => {
    const user = userEvent.setup();
    const app = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <ConfirmProvider>
          <AskInEffect useAnyEffect={effect} />
        </ConfirmProvider>
      </Activity>
    );
    const { rerender } = render(app('visible'));
    await screen.findByRole('dialog', { name: 'Continue?' });
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(answers).toEqual([true]));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );

    rerender(app('hidden'));
    rerender(app('visible'));
    await screen.findByRole('dialog', { name: 'Continue?' });

    expect(answers).toEqual([true]);

    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(answers).toEqual([true, true]));
  },
);

test('keeps the question when Suspense shows its fallback', async () => {
  const user = userEvent.setup();
  let load = () => {};
  const data = new Promise<string>((resolve) => {
    load = () => resolve('Loaded');
  });
  function Data() {
    return use(data);
  }

  const app = (isLoading: boolean) => (
    <Suspense fallback="Loading">
      <ConfirmProvider>
        <Ask title="Sure?" />
        {isLoading && <Data />}
      </ConfirmProvider>
    </Suspense>
  );
  const { rerender } = render(app(false));
  await user.click(screen.getByRole('button', { name: 'Ask' }));
  await screen.findByRole('dialog', { name: 'Sure?' });

  await act(async () => rerender(app(true)));
  await screen.findByText('Loading');
  await act(async () => load());
  await screen.findByText(/Loaded/);

  expect(answers).toEqual([]);

  await user.click(await screen.findByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(answers).toEqual([true]));
});

test('asked from a menu in a native <dialog>, it shows in the dialog', async () => {
  const user = userEvent.setup();
  function Menu() {
    const confirm = useConfirm();
    return (
      <DropdownMenu
        label="Actions"
        items={[
          {
            label: 'Delete',
            action: async () => {
              answers.push(await confirm({ title: 'Delete?' }));
            },
          },
        ]}
      />
    );
  }
  render(
    <ConfirmProvider>
      <div lang="nb">
        <dialog open data-testid="native">
          <Menu />
        </dialog>
      </div>
    </ConfirmProvider>,
  );

  await user.click(screen.getByRole('button', { name: 'Actions' }));
  await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
  // The menu item is gone when the question shows.
  const question = await screen.findByRole('dialog', { name: 'Delete?' });
  await waitFor(() =>
    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument(),
  );

  expect(screen.getByTestId('native')).toContainElement(question);
  expect(question).toHaveAttribute('lang', 'nb');

  await user.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(answers).toEqual([true]));
});

function DeleteMenu() {
  const confirm = useConfirm();
  return (
    <DropdownMenu
      label="Actions"
      items={[
        {
          label: 'Delete',
          action: () => void confirm({ title: 'Delete the file?' }),
        },
      ]}
    />
  );
}

test.each(['Escape', 'Confirm'])(
  'asked from a menu, %s gives focus back to the button of the menu',
  async (end) => {
    // A removed item can not take focus.
    vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (
      this: Element,
    ) {
      const shown = this.isConnected && !this.closest('[hidden]');
      return (shown ? [{}] : []) as unknown as DOMRectList;
    });
    const user = userEvent.setup();
    render(
      <ConfirmProvider>
        <DeleteMenu />
      </ConfirmProvider>,
    );

    // Open the menu with the keyboard.
    screen.getByRole('button', { name: 'Actions' }).focus();
    await user.keyboard('{Enter}');
    await screen.findByRole('menuitem', { name: 'Delete' });

    // Pick the item that asks.
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(
        within(dialog).getByRole('button', { name: 'Cancel' }),
      ).toHaveFocus(),
    );

    if (end === 'Escape') {
      await user.keyboard('{Escape}');
    } else {
      await user.click(within(dialog).getByRole('button', { name: end }));
    }

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Actions' })).toHaveFocus(),
    );
  },
);

test('asked from a click that gives no focus, like in Safari, it shows where it was clicked', async () => {
  function AskOnClick() {
    const confirm = useConfirm();
    return (
      <button
        type="button"
        onClick={async () => {
          answers.push(await confirm({ title: 'Delete?' }));
        }}
      >
        Delete
      </button>
    );
  }
  render(
    <ConfirmProvider>
      <input aria-label="Name" />
      <dialog open id="native" lang="nb">
        <AskOnClick />
      </dialog>
    </ConfirmProvider>,
  );
  // Focus is somewhere else, and Safari does not move it on a click.
  screen.getByRole('textbox', { name: 'Name' }).focus();
  const button = screen.getByRole('button', { name: 'Delete' });
  fireEvent.pointerDown(button);
  fireEvent.click(button);

  const question = await screen.findByRole('dialog', { name: 'Delete?' });

  expect(document.getElementById('native')).toContainElement(question);
  expect(question).toHaveAttribute('lang', 'nb');
});

test('asked from a button that closes its dialog first, it shows where the provider is', async () => {
  const user = userEvent.setup();
  function CloseThenAsk() {
    const confirm = useConfirm();
    return (
      <button
        type="button"
        onClick={async (event) => {
          // Like dialog.close(), which jsdom does not have.
          event.currentTarget.closest('dialog')!.removeAttribute('open');
          answers.push(await confirm({ title: 'Delete?' }));
        }}
      >
        Delete
      </button>
    );
  }
  render(
    <ConfirmProvider>
      <dialog open data-testid="native">
        <CloseThenAsk />
      </dialog>
    </ConfirmProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'Delete' }));

  const question = await screen.findByRole('dialog', { name: 'Delete?' });

  expect(screen.getByTestId('native')).not.toContainElement(question);

  await user.click(within(question).getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(answers).toEqual([true]));
});

test.each([true, false])(
  'the question opens in the popover only if it is open (open=%s)',
  async (open) => {
    const user = userEvent.setup();
    render(
      <ConfirmProvider>
        <div popover="manual" data-testid="host" style={{ display: 'block' }}>
          <Ask label="Delete" title="Delete?" />
        </div>
      </ConfirmProvider>,
    );
    // jsdom has no popover API.
    const host = screen.getByTestId('host');
    host.showPopover = () => {};
    const matches = host.matches.bind(host);
    vi.spyOn(host, 'matches').mockImplementation((selector) =>
      selector === ':popover-open' ? open : matches(selector),
    );

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const question = await screen.findByRole('dialog', { name: 'Delete?' });

    expect(host.contains(question)).toBe(open);
  },
);

test('still finds the pressed button when another provider unmounts', async () => {
  function AskOnClick() {
    const confirm = useConfirm();
    return (
      <button
        type="button"
        onClick={async () => {
          answers.push(await confirm({ title: 'Delete?' }));
        }}
      >
        Delete
      </button>
    );
  }
  const other = render(
    <ConfirmProvider>
      <p>Other part of the page</p>
    </ConfirmProvider>,
  );
  render(
    <ConfirmProvider>
      <input aria-label="Name" />
      <dialog open data-testid="native">
        <AskOnClick />
      </dialog>
    </ConfirmProvider>,
  );
  other.unmount();

  // Focus is somewhere else, and Safari does not move it on a click.
  screen.getByRole('textbox', { name: 'Name' }).focus();
  const button = screen.getByRole('button', { name: 'Delete' });
  fireEvent.pointerDown(button);
  fireEvent.click(button);

  const question = await screen.findByRole('dialog', { name: 'Delete?' });

  expect(screen.getByTestId('native')).toContainElement(question);
});

describe('with onConfirm', () => {
  // A request the test ends itself.
  function createWork() {
    const calls: { resolve: () => void; reject: (error: unknown) => void }[] =
      [];
    const onConfirm = () =>
      new Promise<void>((resolve, reject) => {
        calls.push({ resolve, reject });
      });
    return { calls, onConfirm };
  }

  async function askAndConfirm(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: 'Ask' }));
    const button = await screen.findByRole('button', { name: 'Confirm' });
    await user.click(button);
    return button;
  }

  test('stays open and pending until the work is done, then gives true', async () => {
    const user = userEvent.setup();
    const { calls, onConfirm } = createWork();
    render(
      <ConfirmProvider>
        <Ask title="Delete?" onConfirm={onConfirm} />
      </ConfirmProvider>,
    );
    const button = await askAndConfirm(user);

    expect(button).toHaveAttribute('data-state', 'pending');

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.keyboard('{Escape}');

    expect(screen.getByRole('dialog')).toBeVisible();
    expect(answers).toEqual([]);

    await act(async () => calls[0].resolve());

    expect(answers).toEqual([true]);

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Ask' })).toHaveFocus(),
    );
  });

  test('gives true at once when the work is not a promise', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(
      <ConfirmProvider>
        <Ask title="Delete?" onConfirm={onConfirm} />
      </ConfirmProvider>,
    );

    await askAndConfirm(user);

    await waitFor(() => expect(answers).toEqual([true]));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  test('shows the error, and gives true when the next try works', async () => {
    const user = userEvent.setup();
    const rejections = watchRejections();
    const { calls, onConfirm } = createWork();
    render(
      <ConfirmProvider>
        <Ask
          title="Delete?"
          onConfirm={onConfirm}
          formatError={(error) => `Not deleted: ${String(error)}`}
        />
      </ConfirmProvider>,
    );
    const button = await askAndConfirm(user);

    await act(async () => calls[0].reject('no network'));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Not deleted: no network',
    );
    expect(answers).toEqual([]);

    await user.click(button);
    await act(async () => calls[1].resolve());

    expect(answers).toEqual([true]);
    expect(await rejections()).toEqual(['no network']);
  });

  test('gives false when the user cancels after it failed', async () => {
    const user = userEvent.setup();
    const rejections = watchRejections();
    const { calls, onConfirm } = createWork();
    render(
      <ConfirmProvider>
        <Ask title="Delete?" onConfirm={onConfirm} />
      </ConfirmProvider>,
    );
    await askAndConfirm(user);
    await act(async () => calls[0].reject(new Error('No network')));

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(answers).toEqual([false]));

    expect(await rejections()).toEqual([new Error('No network')]);
  });

  test('stays open when the work throws at once', async () => {
    const user = userEvent.setup();
    const onError = (event: ErrorEvent) => event.preventDefault();
    window.addEventListener('error', onError);
    render(
      <ConfirmProvider>
        <Ask
          title="Delete?"
          onConfirm={() => {
            throw new Error('No id');
          }}
        />
      </ConfirmProvider>,
    );

    await askAndConfirm(user);
    window.removeEventListener('error', onError);

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(answers).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(answers).toEqual([false]));
  });

  test('a new question can be asked after the work threw at once', async () => {
    const user = userEvent.setup();
    const onError = (event: ErrorEvent) => event.preventDefault();
    window.addEventListener('error', onError);
    render(
      <ConfirmProvider>
        <Ask
          title="Delete?"
          onConfirm={() => {
            throw new Error('No id');
          }}
        />
        <Ask label="Ask more" title="Archive?" />
      </ConfirmProvider>,
    );
    const askMore = screen.getByRole('button', { name: 'Ask more' });
    await askAndConfirm(user);
    window.removeEventListener('error', onError);

    fireEvent.click(askMore);

    expect(
      await screen.findByRole('dialog', { name: 'Archive?' }),
    ).toBeVisible();
    expect(answers).toEqual([false]);
  });

  test('does the work once when it is confirmed again while it closes', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(
      <ConfirmProvider>
        <Ask title="Delete?" onConfirm={onConfirm} />
      </ConfirmProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Ask' }));
    const button = await screen.findByRole('button', { name: 'Confirm' });

    // Both before React renders the closed dialog.
    act(() => {
      button.click();
      button.click();
    });

    await waitFor(() => expect(answers).toEqual([true]));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  test('a new question gives false while the work runs', async () => {
    const user = userEvent.setup();
    const { calls, onConfirm } = createWork();
    let confirm: ReturnType<typeof useConfirm>;
    function Expose() {
      const ask = useConfirm();
      useEffect(() => {
        confirm = ask;
      });
      return null;
    }
    render(
      <ConfirmProvider>
        <Ask title="Delete?" onConfirm={onConfirm} />
        <Expose />
      </ConfirmProvider>,
    );
    await askAndConfirm(user);

    await act(async () => {
      answers.push(await confirm({ title: 'Stay signed in?' }));
    });

    expect(answers).toEqual([false]);
    expect(screen.getByRole('dialog', { name: 'Delete?' })).toBeVisible();

    await act(async () => calls[0].resolve());

    expect(answers).toEqual([false, true]);
  });

  test('a question asked by the work itself gives false, and does not stop it', async () => {
    const user = userEvent.setup();
    const inner: boolean[] = [];
    function AskTwice() {
      const confirm = useConfirm();
      return (
        <Ask
          title="Delete?"
          onConfirm={async () => {
            inner.push(await confirm({ title: 'Really?' }));
          }}
        />
      );
    }
    render(
      <ConfirmProvider>
        <AskTwice />
      </ConfirmProvider>,
    );

    await askAndConfirm(user);

    await waitFor(() => expect(answers).toEqual([true]));

    expect(inner).toEqual([false]);
  });

  test('a new question takes the place of one that failed, without its error', async () => {
    const user = userEvent.setup();
    const rejections = watchRejections();
    const { calls, onConfirm } = createWork();
    render(
      <ConfirmProvider>
        <Ask title="Delete?" onConfirm={onConfirm} />
        <Ask label="Ask more" title="Archive?" />
      </ConfirmProvider>,
    );
    const askMore = screen.getByRole('button', { name: 'Ask more' });
    await askAndConfirm(user);
    await act(async () => calls[0].reject(new Error('No network')));

    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.click(askMore);

    expect(
      await screen.findByRole('dialog', { name: 'Archive?' }),
    ).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(answers).toEqual([false]);
    expect(await rejections()).toEqual([new Error('No network')]);
  });

  test.each([
    ['done', true],
    ['failed', false],
  ])(
    'waits for the work when the provider unmounts, and tells it was %s',
    async (_, isDone) => {
      const user = userEvent.setup();
      const rejections = watchRejections();
      const { calls, onConfirm } = createWork();
      const { unmount } = render(
        <ConfirmProvider>
          <Ask title="Delete?" onConfirm={onConfirm} />
        </ConfirmProvider>,
      );
      await askAndConfirm(user);

      unmount();
      await act(async () => {});

      expect(answers).toEqual([]);

      if (isDone) {
        calls[0].resolve();
      } else {
        calls[0].reject(new Error('No network'));
      }

      await waitFor(() => expect(answers).toEqual([isDone]));

      expect(await rejections()).toEqual(
        isDone ? [] : [new Error('No network')],
      );
    },
  );
});

test('useConfirm throws outside <ConfirmProvider />', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});

  expect(() => render(<Ask title="Sure?" />)).toThrow('<ConfirmProvider>');
});
