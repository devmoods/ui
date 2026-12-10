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
import { Modal } from './Modal';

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

test('resolves true on confirm and false on Cancel, Escape, and backdrop click, restoring focus', async () => {
  const user = userEvent.setup();
  const { unmount } = render(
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
  unmount();

  answers.length = 0;
  render(
    <ConfirmProvider>
      <Ask title="Leave the page?" />
    </ConfirmProvider>,
  );

  // Cancel resolves false.
  await user.click(screen.getByRole('button', { name: 'Ask' }));
  await user.click(await screen.findByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(answers).toEqual([false]));
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );

  // Escape resolves false.
  await user.click(screen.getByRole('button', { name: 'Ask' }));
  await screen.findByRole('dialog');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(answers).toEqual([false, false]));
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );

  // Backdrop click resolves false and restores focus.
  await user.click(screen.getByRole('button', { name: 'Ask' }));
  const backdropDialog = await screen.findByRole('dialog');
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus(),
  );
  await user.click(document.querySelector('[data-backdrop]')!);
  await waitFor(() => expect(answers).toEqual([false, false, false]));
  await waitFor(() => expect(backdropDialog).not.toBeVisible());
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Ask' })).toHaveFocus(),
  );
});

test('handles replacing and sequential questions, and throws outside ConfirmProvider', async () => {
  const user = userEvent.setup();

  // Replacing an open question answers the first with false.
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
  const first = render(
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
  first.unmount();

  // Sequential questions restore focus to the original trigger after the last.
  answers.length = 0;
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
  const second = render(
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
  second.unmount();

  // useConfirm throws outside ConfirmProvider.
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => render(<Ask title="Sure?" />)).toThrow('<ConfirmProvider>');
});

test('stacks over a Modal: guards onDismiss and opens above a Modal opened after a prior question', async () => {
  const user = userEvent.setup();
  function GuardedModal() {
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
  const first = render(
    <ConfirmProvider>
      <GuardedModal />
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
  first.unmount();

  // Asking again over a Modal that opened after a previous confirm.
  function OpenModalAfterConfirm() {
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
      <OpenModalAfterConfirm />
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

test('resolves to false on provider unmount, after unmount, and when hidden by Activity', async () => {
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

  // Activity hiding closes the question and allows asking again when visible.
  answers.length = 0;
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

  await user.click(screen.getByRole('button', { name: 'Ask' }));
  await screen.findByRole('dialog', { name: 'Leave the page?' });
  await user.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(answers).toEqual([false, true]));
});

test('can ask on mount and in StrictMode with useEffect and useLayoutEffect', async () => {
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

  for (const strict of [false, true]) {
    answers.length = 0;
    const node = (
      <ConfirmProvider>
        <AskOnMount />
      </ConfirmProvider>
    );
    const { unmount } = render(strict ? <StrictMode>{node}</StrictMode> : node);
    await screen.findByRole('dialog', { name: 'Continue?' });
    expect(answers, `strict=${strict}`).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(answers, `strict=${strict}`).toEqual([true]));
    unmount();
  }

  for (const [name, effect] of effects) {
    answers.length = 0;
    const { unmount } = render(
      <StrictMode>
        <ConfirmProvider>
          <AskInEffect useAnyEffect={effect} />
        </ConfirmProvider>
      </StrictMode>,
    );
    await screen.findByRole('dialog', { name: 'Continue?' });
    expect(answers, `StrictMode ${name}`).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(answers, `StrictMode ${name}`).toEqual([true]));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    unmount();
  }
});

test('can ask in useEffect and useLayoutEffect when an Activity shows again', async () => {
  const user = userEvent.setup();
  for (const [name, effect] of effects) {
    answers.length = 0;
    const app = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <ConfirmProvider>
          <AskInEffect useAnyEffect={effect} />
        </ConfirmProvider>
      </Activity>
    );
    const { rerender, unmount } = render(app('visible'));
    await screen.findByRole('dialog', { name: 'Continue?' });
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(answers, `initial ${name}`).toEqual([true]));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );

    rerender(app('hidden'));
    rerender(app('visible'));
    await screen.findByRole('dialog', { name: 'Continue?' });
    expect(answers, `re-shown ${name}`).toEqual([true]);
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() =>
      expect(answers, `confirmed again ${name}`).toEqual([true, true]),
    );
    unmount();
  }
});

test('handles Suspense fallback and ignores clicks on a stale question during a transition', async () => {
  const user = userEvent.setup();

  // 1. Stale question still on screen does not answer the pending replacement.
  let loadDescription = () => {};
  const descPromise = new Promise<string>((resolve) => {
    loadDescription = () => resolve('All your data.');
  });
  function Description() {
    return use(descPromise);
  }
  let ask: ReturnType<typeof useConfirm>;
  function Keep() {
    const confirm = useConfirm();
    useEffect(() => {
      ask = confirm;
    }, [confirm]);
    return null;
  }
  const first = render(
    <Suspense fallback="Loading">
      <ConfirmProvider>
        <Keep />
        <Ask title="Leave the page?" />
      </ConfirmProvider>
    </Suspense>,
  );
  await user.click(screen.getByRole('button', { name: 'Ask' }));
  await screen.findByRole('dialog', { name: 'Leave the page?' });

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

  await act(async () => loadDescription());
  await screen.findByRole('dialog', { name: 'Delete the account?' });
  expect(deleted).toEqual([]);
  await user.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(deleted).toEqual([true]));
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );
  first.unmount();

  // 2. Keeps the question when Suspense shows its fallback.
  answers.length = 0;
  let loadData = () => {};
  const dataPromise = new Promise<string>((resolve) => {
    loadData = () => resolve('Loaded');
  });
  function Data() {
    return use(dataPromise);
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
  await act(async () => loadData());
  await screen.findByText(/Loaded/);
  expect(answers).toEqual([]);
  await user.click(await screen.findByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(answers).toEqual([true]));
});

test('portals into the triggering dialog from an unmounted menu, a non-focusing click, or after a sibling provider unmounts', async () => {
  const user = userEvent.setup();

  // 1. Triggered from a DropdownMenu item that unmounts as confirm opens.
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
  const menuRender = render(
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
  const menuQuestion = await screen.findByRole('dialog', { name: 'Delete?' });
  await waitFor(() =>
    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument(),
  );
  expect(screen.getByTestId('native')).toContainElement(menuQuestion);
  expect(menuQuestion).toHaveAttribute('lang', 'nb');
  await user.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(answers).toEqual([true]));
  menuRender.unmount();

  // 2. Non-focusing click (like Safari), also after another provider unmounts.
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
      <dialog open data-testid="native" lang="nb">
        <AskOnClick />
      </dialog>
    </ConfirmProvider>,
  );
  other.unmount();

  screen.getByRole('textbox', { name: 'Name' }).focus();
  const button = screen.getByRole('button', { name: 'Delete' });
  fireEvent.pointerDown(button);
  fireEvent.click(button);

  const clickQuestion = await screen.findByRole('dialog', { name: 'Delete?' });
  expect(screen.getByTestId('native')).toContainElement(clickQuestion);
  expect(clickQuestion).toHaveAttribute('lang', 'nb');
});

test('falls back to the provider when triggered from a closed <dialog> or closed [popover]', async () => {
  const user = userEvent.setup();

  // 1. Trigger button closes its <dialog> before calling confirm.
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
  const first = render(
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
  first.unmount();

  // 2. Trigger button inside a closed [popover].
  HTMLElement.prototype.showPopover = () => {};
  const matches = Element.prototype.matches;
  const spy = vi
    .spyOn(Element.prototype, 'matches')
    .mockImplementation(function (this: Element, selector: string) {
      return selector === ':popover-open'
        ? false
        : matches.call(this, selector);
    });
  try {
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
        {/* Shown with CSS, as jsdom can not show a popover. */}
        <div popover="manual" data-testid="host" style={{ display: 'block' }}>
          <AskOnClick />
        </div>
      </ConfirmProvider>,
    );
    const button = screen.getByRole('button', { name: 'Delete' });
    fireEvent.pointerDown(button);
    fireEvent.click(button);

    const popoverQuestion = await screen.findByRole('dialog', {
      name: 'Delete?',
    });
    expect(screen.getByTestId('host')).not.toContainElement(popoverQuestion);
  } finally {
    spy.mockRestore();
    delete (HTMLElement.prototype as Partial<HTMLElement>).showPopover;
  }
});
