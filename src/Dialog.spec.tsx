import modalStyles from './Modal.module.scss';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { Dialog } from './Dialog';
import { watchDialogEscape } from './testDialogEscape';
import { watchRejections } from './testRejections';

describe('<Dialog />', () => {
  test('default', async () => {
    render(<Dialog isOpen>Are you sure?</Dialog>);

    const element = screen.getByRole('dialog');

    expect(element).toMatchInlineSnapshot(`
      <div
        class="_dialog_08ce9f _withTitle_08ce9f tx-fade-in"
        data-dialog=""
        data-dialog-portal="portal/_r_1_"
        data-dmk-hover-escape=""
        data-dmk-modal=""
        data-open="true"
        id="_r_1_"
        role="dialog"
        style="--transition-opacity: 1; --dialog-viewport-height: 768px;"
        tabindex="-1"
      >
        <header
          class="_header_08ce9f _withTitle_08ce9f"
        >
          <button
            aria-label="Close"
            class="_closeButton_08ce9f"
            data-dialog-dismiss=""
            style="display: none;"
            type="button"
          >
            <svg
              fill="currentColor"
              height="1em"
              stroke="currentColor"
              stroke-width="0"
              viewBox="0 0 512 512"
              width="1em"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M278.6 256l68.2-68.2c6.2-6.2 6.2-16.4 0-22.6-6.2-6.2-16.4-6.2-22.6 0L256 233.4l-68.2-68.2c-6.2-6.2-16.4-6.2-22.6 0-3.1 3.1-4.7 7.2-4.7 11.3 0 4.1 1.6 8.2 4.7 11.3l68.2 68.2-68.2 68.2c-3.1 3.1-4.7 7.2-4.7 11.3 0 4.1 1.6 8.2 4.7 11.3 6.2 6.2 16.4 6.2 22.6 0l68.2-68.2 68.2 68.2c6.2 6.2 16.4 6.2 22.6 0 6.2-6.2 6.2-16.4 0-22.6L278.6 256z"
              />
            </svg>
          </button>
        </header>
        <section
          class="_content_08ce9f _withTitle_08ce9f"
        >
          Are you sure?
          <div
            class="_hstack_8d39cb _stack--spacing-s_8d39cb"
            style="margin-top: var(--spacing-l); justify-content: flex-end; align-items: stretch; flex-direction: row-reverse;"
          >
            <button
              class="_root_6ac91b _text_6ac91b _intent-none_6ac91b _size-m_6ac91b"
              data-state="initial"
              type="button"
            >
              <span
                class="_content_6ac91b"
              >
                Cancel
              </span>
            </button>
            <button
              class="_root_6ac91b _contained_6ac91b _intent-none_6ac91b _size-m_6ac91b"
              data-state="initial"
              type="button"
            >
              <span
                class="_content_6ac91b"
              >
                Confirm
              </span>
            </button>
          </div>
        </section>
      </div>
    `);
  });

  describe('focus', () => {
    // jsdom has no layout, and Ariakit only moves focus to what is visible.
    beforeEach(() => {
      vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
        {},
      ] as unknown as DOMRectList);
      Element.prototype.scrollIntoView = vi.fn();
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    test('focus cancel by default', async () => {
      const user = userEvent.setup();
      const onCancel = vi.fn();
      render(
        <Dialog isOpen onCancel={onCancel}>
          Are you sure?
        </Dialog>,
      );
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus(),
      );

      await user.keyboard('{Enter}');

      expect(onCancel).toHaveBeenCalledTimes(1);
    });

    // Safari does not move focus to a clicked button, so focus is still on
    // Cancel when Confirm is pressed. A disabled button would lose it.
    test('Cancel keeps focus while onConfirm runs, and does nothing', async () => {
      const user = userEvent.setup();
      const rejections = watchRejections();
      const onCancel = vi.fn();
      let reject: (error: Error) => void = () => {};
      render(
        <Dialog
          isOpen
          onCancel={onCancel}
          onConfirm={() => new Promise<void>((_, r) => (reject = r))}
        >
          Are you sure?
        </Dialog>,
      );
      const cancel = await screen.findByRole('button', { name: 'Cancel' });
      await waitFor(() => expect(cancel).toHaveFocus());

      fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
      await waitFor(() =>
        expect(cancel).toHaveAttribute('aria-disabled', 'true'),
      );

      expect(cancel).toBeEnabled();
      expect(cancel).toHaveFocus();

      await user.keyboard('{Enter}');
      await user.keyboard(' ');

      expect(onCancel).not.toHaveBeenCalled();

      // A failed save keeps the dialog open, with focus where it was.
      reject(new Error('Network error'));
      await waitFor(() => expect(cancel).not.toHaveAttribute('aria-disabled'));

      expect(cancel).toHaveFocus();

      await user.keyboard('{Enter}');

      expect(onCancel).toHaveBeenCalledTimes(1);
      expect(await rejections()).toEqual([new Error('Network error')]);
    });

    test('tab to focus confirm', async () => {
      const user = userEvent.setup();
      const onConfirm = vi.fn();
      render(
        <Dialog isOpen onConfirm={onConfirm}>
          Are you sure?
        </Dialog>,
      );
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus(),
      );

      await user.tab();

      expect(screen.getByRole('button', { name: 'Confirm' })).toHaveFocus();

      await user.keyboard('{Enter}');

      expect(onConfirm).toHaveBeenCalledTimes(1);
    });
  });

  test('the description is read with the title, and children can be left out', async () => {
    render(
      <Dialog
        isOpen
        title="Delete the customer?"
        description="Their invoices are deleted too."
      />,
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Delete the customer?',
    });
    await waitFor(() =>
      expect(dialog).toHaveAccessibleDescription(
        'Their invoices are deleted too.',
      ),
    );

    expect(
      within(dialog).getByRole('button', { name: 'Confirm' }),
    ).toBeVisible();
  });

  test('calls onCancel and onConfirm', async () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn();
    render(
      <Dialog
        isOpen
        title="Delete file"
        intent="danger"
        onCancel={onCancel}
        onConfirm={onConfirm}
      >
        Are you sure?
      </Dialog>,
    );

    expect(
      screen.getByRole('heading', { name: 'Delete file' }),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  test('Escape and a click outside cancel', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const onConfirm = vi.fn();
    render(
      <Dialog isOpen onCancel={onCancel} onConfirm={onConfirm}>
        Are you sure?
      </Dialog>,
    );

    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');

    expect(onCancel).toHaveBeenCalledTimes(1);

    await user.click(document.body);

    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test('can not be cancelled while onConfirm runs', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    let resolve = () => {};
    render(
      <Dialog
        isOpen
        onCancel={onCancel}
        onConfirm={() => new Promise<void>((r) => (resolve = r))}
        confirmLabel="Delete"
      >
        Delete the customer?
      </Dialog>,
    );

    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    const cancel = screen.getByRole('button', { name: 'Cancel' });

    expect(cancel).toHaveAttribute('aria-disabled', 'true');

    await user.click(cancel);
    await user.keyboard('{Escape}');
    await user.click(document.body);

    expect(onCancel).not.toHaveBeenCalled();

    resolve();
    await waitFor(() => expect(cancel).not.toHaveAttribute('aria-disabled'));
    await user.keyboard('{Escape}');

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test('inside a native <dialog>, Escape does not close it while onConfirm runs', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    render(
      <dialog open data-testid="native">
        <Dialog
          isOpen
          onCancel={onCancel}
          onConfirm={() => new Promise<void>(() => {})}
        >
          Are you sure?
        </Dialog>
      </dialog>,
    );
    await user.click(await screen.findByRole('button', { name: 'Confirm' }));

    const native = watchDialogEscape(screen.getByTestId('native'));
    await user.keyboard('{Escape}');
    await user.keyboard('{Escape}');

    expect(native.closed).toEqual([false, false]);
    expect(onCancel).not.toHaveBeenCalled();
  });

  // Like a promise from an iframe, which is not `instanceof Promise`.
  test.each(['resolves', 'rejects'])(
    'is pending while a promise from another window runs, until it %s',
    async (outcome) => {
      const user = userEvent.setup();
      const rejections = watchRejections();
      const onCancel = vi.fn();
      let settle = () => {};
      const thenable = {
        then(onResolve: () => void, onReject: (error: Error) => void) {
          settle = () =>
            outcome === 'resolves' ? onResolve() : onReject(new Error('No'));
        },
      };
      render(
        <Dialog
          isOpen
          onCancel={onCancel}
          onConfirm={() => thenable as unknown as Promise<void>}
        >
          Are you sure?
        </Dialog>,
      );
      await user.click(await screen.findByRole('button', { name: 'Confirm' }));
      const cancel = screen.getByRole('button', { name: 'Cancel' });

      expect(cancel).toHaveAttribute('aria-disabled', 'true');

      act(() => settle());
      await waitFor(() => expect(cancel).not.toHaveAttribute('aria-disabled'));
      await user.click(cancel);

      expect(onCancel).toHaveBeenCalledTimes(1);
      expect(await rejections()).toEqual(
        outcome === 'rejects' ? [new Error('No')] : [],
      );
    },
  );

  test('as a sheet, can not be swiped away while onConfirm runs', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    render(
      <Dialog
        isOpen
        sheet
        onCancel={onCancel}
        onConfirm={() => new Promise<void>(() => {})}
      >
        Are you sure?
      </Dialog>,
    );
    await user.click(await screen.findByRole('button', { name: 'Confirm' }));

    const header = screen.getByRole('dialog').querySelector('header')!;
    const touch = { pointerId: 1, isPrimary: true, pointerType: 'touch' };
    fireEvent.pointerDown(header, { ...touch, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(header, { ...touch, clientX: 100, clientY: 400 });

    // The handle still shows, and the sheet gives a little.
    expect(header.querySelector(`.${modalStyles.handle}`)).toBeInTheDocument();
    expect(screen.getByRole('dialog').style.transform).toMatch(
      /^translateY\(\d\d(\.\d+)?px\)$/,
    );

    fireEvent.pointerUp(header, { ...touch, clientX: 100, clientY: 400 });

    expect(screen.getByRole('dialog').style.transform).toBe('translateY(0px)');
    expect(onCancel).not.toHaveBeenCalled();
  });

  test('has no close button in the corner', async () => {
    render(
      <Dialog isOpen onCancel={() => {}}>
        Are you sure?
      </Dialog>,
    );

    const dialog = await screen.findByRole('dialog');

    expect(
      within(dialog)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Cancel', 'Confirm']);
  });

  test('takes labels for the buttons', async () => {
    render(
      <Dialog isOpen confirmLabel="Delete customer" cancelLabel="Keep">
        Are you sure?
      </Dialog>,
    );

    expect(
      await screen.findByRole('button', { name: 'Delete customer' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keep' })).toBeInTheDocument();

    await screen.findByRole('dialog');
  });

  test('shows the confirm button as pending while onConfirm runs', async () => {
    const user = userEvent.setup();
    const rejections = watchRejections();
    let resolve = () => {};
    let reject: (error: Error) => void = () => {};
    const onConfirm = vi
      .fn()
      .mockImplementationOnce(
        () => new Promise<void>((r) => (resolve = () => r())),
      )
      .mockImplementationOnce(() => new Promise<void>((_, r) => (reject = r)));
    render(
      <Dialog isOpen onConfirm={onConfirm} confirmLabel="Save">
        Save the recipe?
      </Dialog>,
    );

    const confirm = await screen.findByRole('button', { name: 'Save' });

    expect(confirm).toHaveAttribute('data-state', 'initial');

    await user.click(confirm);

    expect(confirm).toHaveAttribute('data-state', 'pending');
    expect(confirm).toHaveAttribute('aria-disabled', 'true');
    // It keeps focus, and pressing it again does nothing.
    expect(confirm).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(onConfirm).toHaveBeenCalledTimes(1);

    resolve();
    await waitFor(() =>
      expect(confirm).toHaveAttribute('data-state', 'initial'),
    );

    expect(confirm).not.toHaveAttribute('aria-disabled');

    await user.click(confirm);

    expect(confirm).toHaveAttribute('data-state', 'pending');

    reject(new Error('Network error'));
    await waitFor(() =>
      expect(confirm).toHaveAttribute('data-state', 'initial'),
    );

    expect(onConfirm).toHaveBeenCalledTimes(2);
    expect(await rejections()).toEqual([new Error('Network error')]);
  });

  test('opened again while an older onConfirm runs, it can be used', async () => {
    const user = userEvent.setup();
    const saves: (() => void)[] = [];
    const onConfirm = () =>
      new Promise<void>((resolve) => {
        saves.push(resolve);
      });
    const onCancel = vi.fn();
    const dialog = (isOpen: boolean) => (
      <Dialog
        title="Delete?"
        isOpen={isOpen}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
    );
    const { rerender } = render(dialog(true));
    const confirm = await screen.findByRole('button', { name: 'Confirm' });
    await user.click(confirm);

    expect(confirm).toHaveAttribute('data-state', 'pending');

    // The app closes it before the save is done, and asks about the next.
    rerender(dialog(false));
    rerender(dialog(true));

    expect(confirm).toHaveAttribute('data-state', 'initial');

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledTimes(1);

    // The old save does not end the wait for the new one.
    await user.click(confirm);
    await act(async () => saves[0]());

    expect(confirm).toHaveAttribute('data-state', 'pending');

    await act(async () => saves[1]());

    expect(confirm).toHaveAttribute('data-state', 'initial');
  });

  describe('when onConfirm fails', () => {
    // A promise can reject with anything, also with nothing.
    test.each([new Error('E_CONN'), 'E_CONN', 0, null, undefined])(
      'shows an error in general words for %s',
      async (reason) => {
        const user = userEvent.setup();
        const rejections = watchRejections();
        const onCancel = vi.fn();
        render(
          <Dialog
            isOpen
            title="Delete?"
            onCancel={onCancel}
            onConfirm={() => Promise.reject(reason)}
          />,
        );

        await user.click(
          await screen.findByRole('button', { name: 'Confirm' }),
        );

        expect(await screen.findByRole('alert')).toHaveTextContent(
          /^Something went wrong. Try again.$/,
        );
        expect(screen.getByRole('button', { name: 'Confirm' })).toHaveFocus();

        await user.click(screen.getByRole('button', { name: 'Cancel' }));

        expect(onCancel).toHaveBeenCalledTimes(1);
        expect(await rejections()).toEqual([reason]);
      },
    );

    test('shows the text from formatError', async () => {
      const user = userEvent.setup();
      const rejections = watchRejections();
      const error = new Error('409');
      const formatError = vi.fn(() => 'The customer has open orders.');
      render(
        <Dialog
          isOpen
          title="Delete?"
          onConfirm={() => Promise.reject(error)}
          formatError={formatError}
        />,
      );

      await user.click(await screen.findByRole('button', { name: 'Confirm' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /^The customer has open orders.$/,
      );
      expect(formatError).toHaveBeenCalledExactlyOnceWith(error);
      expect(await rejections()).toEqual([error]);
    });

    test.each([undefined, null, false, ''])(
      'shows the general words when formatError gives %s',
      async (message) => {
        const user = userEvent.setup();
        const rejections = watchRejections();
        render(
          <Dialog
            isOpen
            title="Delete?"
            onConfirm={() => Promise.reject(new Error('500'))}
            formatError={() => message}
          />,
        );

        await user.click(
          await screen.findByRole('button', { name: 'Confirm' }),
        );

        expect(await screen.findByRole('alert')).toHaveTextContent(
          'Something went wrong',
        );
        expect(await rejections()).toEqual([new Error('500')]);
      },
    );

    test('hides the error during a new try, and keeps focus', async () => {
      const user = userEvent.setup();
      const rejections = watchRejections();
      const tries: ((error: Error) => void)[] = [];
      render(
        <Dialog
          isOpen
          title="Delete?"
          onConfirm={() =>
            new Promise<void>((_, reject) => {
              tries.push(reject);
            })
          }
        />,
      );
      const confirm = await screen.findByRole('button', { name: 'Confirm' });
      await user.click(confirm);
      await act(async () => tries[0](new Error('No network')));

      expect(screen.getByRole('alert')).toBeInTheDocument();

      await user.keyboard('{Enter}');

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(confirm).toHaveAttribute('data-state', 'pending');
      expect(confirm).toHaveFocus();

      await act(async () => tries[1](new Error('No network')));

      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(confirm).toHaveFocus();
      expect(await rejections()).toEqual([
        new Error('No network'),
        new Error('No network'),
      ]);
    });

    test('has no error when it opens again', async () => {
      const user = userEvent.setup();
      const rejections = watchRejections();
      const dialog = (isOpen: boolean) => (
        <Dialog
          title="Delete?"
          isOpen={isOpen}
          onConfirm={() => Promise.reject(new Error('No network'))}
        />
      );
      const { rerender } = render(dialog(true));
      await user.click(await screen.findByRole('button', { name: 'Confirm' }));
      await screen.findByRole('alert');

      rerender(dialog(false));
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      );
      rerender(dialog(true));
      await screen.findByRole('button', { name: 'Confirm' });

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(await rejections()).toEqual([new Error('No network')]);
    });

    test('an old try does not show its error in a dialog that opened again', async () => {
      const user = userEvent.setup();
      const rejections = watchRejections();
      let reject: (error: Error) => void = () => {};

      const dialog = (isOpen: boolean) => (
        <Dialog
          title="Delete?"
          isOpen={isOpen}
          onConfirm={() => new Promise<void>((_, r) => (reject = r))}
        />
      );
      const { rerender } = render(dialog(true));
      await user.click(await screen.findByRole('button', { name: 'Confirm' }));

      rerender(dialog(false));
      rerender(dialog(true));
      await act(async () => reject(new Error('No network')));

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(await rejections()).toEqual([new Error('No network')]);
    });

    test('an error that comes after the app closed it does not show while it fades out', async () => {
      const user = userEvent.setup();
      const rejections = watchRejections();
      let reject: (error: Error) => void = () => {};
      const formatError = vi.fn(() => 'Not deleted');
      const dialog = (isOpen: boolean) => (
        <Dialog
          title="Delete?"
          isOpen={isOpen}
          onConfirm={() => new Promise<void>((_, r) => (reject = r))}
          formatError={formatError}
        />
      );
      const { rerender } = render(dialog(true));
      const confirm = await screen.findByRole('button', { name: 'Confirm' });
      await user.click(confirm);
      const content = confirm.closest('section')!;

      rerender(dialog(false));
      await act(async () => reject(new Error('No network')));

      expect(formatError).toHaveBeenCalledTimes(1);
      expect(content).not.toHaveTextContent('Not deleted');
      expect(await rejections()).toEqual([new Error('No network')]);
    });

    // React gives what an event handler throws to `window`.
    test('shows an error that is thrown at once, and still reports it', async () => {
      const user = userEvent.setup();
      const reported: unknown[] = [];
      const onError = (event: ErrorEvent) => {
        event.preventDefault();
        reported.push(event.error);
      };
      window.addEventListener('error', onError);
      const error = new Error('No id');
      render(
        <Dialog
          isOpen
          title="Delete?"
          onConfirm={() => {
            throw error;
          }}
        />,
      );

      await user.click(await screen.findByRole('button', { name: 'Confirm' }));
      window.removeEventListener('error', onError);

      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(reported).toEqual([error]);
    });

    test('reports both errors when formatError throws, and does not stay pending', async () => {
      const user = userEvent.setup();
      const rejections = watchRejections();
      const error = new Error('No network');
      const bug = new Error('A bug in formatError');
      render(
        <Dialog
          isOpen
          title="Delete?"
          onConfirm={() => Promise.reject(error)}
          formatError={() => {
            throw bug;
          }}
        />,
      );
      const confirm = await screen.findByRole('button', { name: 'Confirm' });

      await user.click(confirm);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Something went wrong',
      );
      expect(confirm).toHaveAttribute('data-state', 'initial');

      const reported = await rejections();

      expect(reported).toHaveLength(2);
      expect(reported).toEqual(expect.arrayContaining([error, bug]));
    });
  });

  test('as a sheet, can be swiped away and has wide buttons', async () => {
    const onCancel = vi.fn();
    render(
      <Dialog isOpen sheet title="Delete file" onCancel={onCancel}>
        Are you sure?
      </Dialog>,
    );

    const dialog = await screen.findByRole('dialog');

    expect(dialog).toHaveClass(modalStyles.sheet);
    expect(dialog).not.toHaveClass('tx-fade-in');

    const cancel = within(dialog).getByRole('button', { name: 'Cancel' });

    expect(cancel.parentElement).toHaveStyle({
      flexDirection: 'column-reverse',
    });

    const header = dialog.querySelector('header')!;

    for (const [type, clientY] of [
      ['pointerDown', 0],
      ['pointerMove', 200],
      ['pointerUp', 200],
    ] as const) {
      fireEvent[type](header, {
        pointerId: 1,
        isPrimary: true,
        clientX: 0,
        clientY,
      });
    }

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test('without a title, is named by aria-label or aria-labelledby', async () => {
    const { rerender } = render(
      <Dialog isOpen aria-label="Delete the customer">
        Are you sure?
      </Dialog>,
    );

    expect(
      await screen.findByRole('dialog', { name: 'Delete the customer' }),
    ).toBeInTheDocument();

    rerender(
      <Dialog isOpen aria-labelledby="question">
        <p id="question">Delete the file?</p>
      </Dialog>,
    );

    expect(
      screen.getByRole('dialog', { name: 'Delete the file?' }),
    ).toBeInTheDocument();
  });

  test('is hidden when isOpen is false', () => {
    render(<Dialog isOpen={false}>Are you sure?</Dialog>);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
