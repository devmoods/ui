import styles from './Modal.module.scss';

import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type CSSProperties, useRef } from 'react';
import { createPortal } from 'react-dom';
import { onTestFinished } from 'vitest';

import { Dialog } from './Dialog';
import { LocaleProvider } from './LocaleProvider';
import { MobileNavigationStack } from './MobileNavigationStack';
import {
  Modal,
  useModal,
  useModalFor,
  useModalState,
  type ModalProps,
} from './Modal';
import { Drawer, ReviewOrder, WhatsNew } from './Modal.stories';
import { mockBack } from './testCloseWatcher';
import { watchDialogEscape } from './testDialogEscape';
import { nbTexts } from './texts';
import { ThemeProvider, createTheme } from './theme';
import { ThemeScope } from './ThemeScope';

const defaultProps: ModalProps = {};

describe('Android Back', () => {
  test('a field that stops Escape keeps its modal open for Back', async () => {
    const user = userEvent.setup();
    const back = mockBack();
    const dismiss = vi.fn();
    render(
      <Modal title="Edit" onDismiss={dismiss}>
        <input
          aria-label="Nickname"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              // jsdom has no default close request at the end of the key press.
              queueMicrotask(() => back.press());
            }
          }}
        />
      </Modal>,
    );

    await user.type(screen.getByRole('textbox'), 'K{Escape}');

    expect(dismiss).not.toHaveBeenCalled();
    expect(back.active.size).toBe(1);

    back.press();

    expect(dismiss).toHaveBeenCalledTimes(1);
  });

  test('a nested dialog gets Back when both open in one update', async () => {
    const back = mockBack();
    const dismiss = vi.fn();
    const cancel = vi.fn();
    // Ignore focus moving between the two dialogs as they open.
    const editor = (open: boolean, confirming = open) => (
      <Modal title="Edit" isOpen={open} onDismiss={dismiss}>
        <Modal
          title="Discard?"
          isOpen={confirming}
          onDismiss={cancel}
          hideOnInteractOutside={false}
        />
      </Modal>
    );
    const { rerender } = render(editor(false));

    expect(back.active.size).toBe(0);

    rerender(editor(true));

    expect(
      await screen.findByRole('dialog', { name: 'Discard?' }),
    ).toBeVisible();
    expect(back.active.size).toBe(1);

    back.press();

    expect(cancel).toHaveBeenCalledTimes(1);
    expect(dismiss).not.toHaveBeenCalled();

    rerender(editor(true, false));
    back.press();

    expect(dismiss).toHaveBeenCalledTimes(1);
  });

  test('a nested dialog gets Back when its view becomes active again', async () => {
    const back = mockBack();
    const dismiss = vi.fn();
    const cancel = vi.fn();
    const editor = {
      key: 'editor',
      content: (
        <Modal title="Edit" onDismiss={dismiss}>
          <Modal
            title="Discard?"
            onDismiss={cancel}
            hideOnInteractOutside={false}
          />
        </Modal>
      ),
    };
    const next = {
      key: 'next',
      content: <button type="button">Continue</button>,
    };
    const stack = (covered: boolean) => (
      <MobileNavigationStack
        animate={false}
        views={covered ? [editor, next] : [editor]}
        onBack={vi.fn()}
      />
    );
    const { rerender } = render(stack(false));

    expect(
      await screen.findByRole('dialog', { name: 'Discard?' }),
    ).toBeVisible();

    rerender(stack(true));

    expect(back.active.size).toBe(0);

    rerender(stack(false));

    expect(
      await screen.findByRole('dialog', { name: 'Discard?' }),
    ).toBeVisible();
    expect(back.active.size).toBe(1);

    back.press();

    expect(cancel).toHaveBeenCalledTimes(1);
    expect(dismiss).not.toHaveBeenCalled();
  });

  test('Back reaches the editor after Escape closes its confirmation', async () => {
    const user = userEvent.setup();
    const back = mockBack();
    const dismiss = vi.fn();

    function Editor() {
      const confirm = useModal();
      return (
        <Modal title="Edit" onDismiss={dismiss}>
          <button type="button" onClick={confirm.open}>
            Discard
          </button>
          <Dialog
            title="Discard?"
            isOpen={confirm.isOpen}
            onCancel={confirm.dismiss}
          />
        </Modal>
      );
    }
    render(<Editor />);

    await user.click(screen.getByRole('button', { name: 'Discard' }));
    const question = await screen.findByRole('dialog', { name: 'Discard?' });

    await user.keyboard('{Escape}');
    await waitFor(() => expect(question).not.toBeVisible());

    expect(dismiss).not.toHaveBeenCalled();

    back.press();

    expect(dismiss).toHaveBeenCalledTimes(1);
  });

  test('only the top modal gets Back, even if both opened together', () => {
    const back = mockBack();
    const lower = vi.fn();
    const upper = vi.fn();
    const { rerender } = render(
      <>
        <Modal title="Edit" onDismiss={lower} />
        <Modal title="Discard?" onDismiss={upper} />
      </>,
    );

    back.press();

    expect(upper).toHaveBeenCalledTimes(1);
    expect(lower).not.toHaveBeenCalled();
    // A controlled modal can stay open. Do not trap the user on the page.
    expect(back.active.size).toBe(0);

    rerender(
      <>
        <Modal title="Edit" onDismiss={lower} />
        <Modal title="Discard?" isOpen={false} onDismiss={upper} />
      </>,
    );
    back.press();

    expect(lower).toHaveBeenCalledTimes(1);
  });

  test.each(['with dismissDisabled', 'without onDismiss'])(
    'a modal %s protects the one below until it can close again',
    (mode) => {
      const back = mockBack();
      const lower = vi.fn();
      const upper = vi.fn();
      const modals = (locked: boolean) => (
        <>
          <Modal title="Edit" onDismiss={lower} />
          <Modal
            title="Save"
            onDismiss={
              locked && mode === 'without onDismiss' ? undefined : upper
            }
            dismissDisabled={locked && mode === 'with dismissDisabled'}
          />
        </>
      );
      const { rerender } = render(modals(false));

      rerender(modals(true));

      expect(back.active.size).toBe(1);

      back.press();

      expect(lower).not.toHaveBeenCalled();
      expect(upper).not.toHaveBeenCalled();
      expect(back.active.size).toBe(0);

      rerender(modals(false));
      back.press();

      expect(upper).toHaveBeenCalledTimes(1);
    },
  );

  test('changing a covered modal does not put it on top', () => {
    const back = mockBack();
    const lower = vi.fn();
    const upper = vi.fn();
    const { rerender } = render(
      <>
        <Modal title="Edit" />
        <Modal title="Discard?" onDismiss={upper} />
      </>,
    );

    rerender(
      <>
        <Modal title="Edit" onDismiss={lower} />
        <Modal title="Discard?" onDismiss={upper} />
      </>,
    );
    back.press();

    expect(upper).toHaveBeenCalledTimes(1);
    expect(lower).not.toHaveBeenCalled();
  });

  test('calls the latest dismiss handler', () => {
    const back = mockBack();
    const before = vi.fn();
    const after = vi.fn();
    const { rerender } = render(<Modal title="Edit" onDismiss={before} />);

    rerender(<Modal title="Edit" onDismiss={after} />);
    back.press();

    expect(before).not.toHaveBeenCalled();
    expect(after).toHaveBeenCalledTimes(1);
  });

  test('releases Back on unmount', () => {
    const back = mockBack();
    const { unmount } = render(<Modal title="Edit" onDismiss={vi.fn()} />);

    expect(back.active.size).toBe(1);

    unmount();

    expect(back.active.size).toBe(0);
  });

  test('Escape still works when the window cannot create a watcher', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    vi.stubGlobal(
      'CloseWatcher',
      class {
        constructor() {
          throw new DOMException('Document is inactive', 'InvalidStateError');
        }
      },
    );
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    render(<Modal title="Edit" onDismiss={onDismiss} />);

    await user.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe('<Modal />', () => {
  test('a zero title names the dialog', async () => {
    render(<Modal title={0}>Results</Modal>);

    expect(await screen.findByRole('dialog')).toHaveAccessibleName('0');
  });

  test('default', () => {
    render(<Modal {...defaultProps} />);
  });

  test('with content', () => {
    render(
      <Modal {...defaultProps}>
        <button>Test</button>
      </Modal>,
    );

    expect(screen.queryByRole('button')).toBeInTheDocument();
  });

  test('with title', () => {
    render(
      <Modal {...defaultProps} title="Modal Title">
        <button>Cancel</button>
      </Modal>,
    );

    expect(screen.queryByText('Modal Title')).toBeInTheDocument();
  });

  test('the description is read with the title, and false shows nothing', async () => {
    const { rerender } = render(
      <Modal
        title="Share the file"
        description="People you add can edit it."
        placement="right"
        onDismiss={() => {}}
      >
        <input aria-label="Email" />
      </Modal>,
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Share the file',
    });
    await waitFor(() =>
      expect(dialog).toHaveAccessibleDescription('People you add can edit it.'),
    );
    // Above the content, so it scrolls with it and leaves the header short.
    const text = screen.getByText('People you add can edit it.');

    expect(
      text.compareDocumentPosition(screen.getByRole('textbox')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    for (const description of [false, '', null]) {
      rerender(
        <Modal title="Share the file" description={description}>
          <input aria-label="Email" />
        </Modal>,
      );
      await waitFor(() =>
        expect(dialog).not.toHaveAttribute('aria-describedby'),
      );

      expect(dialog.querySelector(`.${styles.description}`)).toBeNull();
    }
  });

  test("the description and the caller's aria-describedby are both read", async () => {
    const { rerender } = render(
      <Modal
        title="Delete the file"
        description="It can not be brought back."
        aria-describedby="note"
      >
        <p id="note">Shared with 4 people.</p>
      </Modal>,
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Delete the file',
    });
    await waitFor(() =>
      expect(dialog).toHaveAccessibleDescription(
        'It can not be brought back. Shared with 4 people.',
      ),
    );

    // An empty list of ids keeps the description.
    const ids: string[] = [];
    rerender(
      <Modal
        title="Delete the file"
        description="It can not be brought back."
        aria-describedby={ids.join(' ')}
      >
        <p id="note">Shared with 4 people.</p>
      </Modal>,
    );
    await waitFor(() =>
      expect(dialog).toHaveAccessibleDescription('It can not be brought back.'),
    );

    rerender(
      <Modal title="Delete the file" aria-describedby="note">
        <p id="note">Shared with 4 people.</p>
      </Modal>,
    );
    await waitFor(() =>
      expect(dialog).toHaveAccessibleDescription('Shared with 4 people.'),
    );
  });

  test('takes a name without a title, and other props', async () => {
    const ref = { current: null as HTMLDivElement | null };
    const { rerender } = render(
      <Modal aria-label="Share" ref={ref} data-testid="modal">
        <p>Content</p>
      </Modal>,
    );
    const dialog = await screen.findByRole('dialog', { name: 'Share' });

    expect(dialog).toHaveAttribute('data-testid', 'modal');
    expect(ref.current).toBe(dialog);

    rerender(
      <Modal aria-labelledby="modal-heading">
        <h2 id="modal-heading">Share the file</h2>
      </Modal>,
    );

    expect(
      await screen.findByRole('dialog', { name: 'Share the file' }),
    ).toBeInTheDocument();
  });

  test('with useModalState, focus goes in and back to the button', async () => {
    // jsdom has no layout, and Ariakit only moves focus to what is visible.
    const rects = vi
      .spyOn(Element.prototype, 'getClientRects')
      .mockReturnValue([{}] as unknown as DOMRectList);
    Element.prototype.scrollIntoView = vi.fn();
    onTestFinished(() => {
      rects.mockRestore();
    });
    const user = userEvent.setup();
    const App = () => {
      const [toggle, modalProps] = useModalState();
      const ref = useRef<HTMLButtonElement>(null);
      return (
        <>
          <button onClick={toggle}>Open Modal</button>
          <Modal {...modalProps} title="Modal" initialFocusRef={ref}>
            <button ref={ref} onClick={toggle}>
              Cancel
            </button>
          </Modal>
        </>
      );
    };

    render(<App />);

    const openButton = screen.getByRole('button', { name: 'Open Modal' });

    await user.click(openButton);

    const cancelButton = await screen.findByRole('button', { name: 'Cancel' });
    await waitFor(() => expect(cancelButton).toHaveFocus());

    await user.click(cancelButton);

    await waitFor(() => expect(openButton).toHaveFocus());

    await user.click(openButton);
    await user.click(await screen.findByRole('button', { name: 'Close' }));

    await waitFor(() => expect(openButton).toHaveFocus());
  });

  test('hideCloseButton hides the X, but Escape still closes', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <Modal onDismiss={onDismiss} hideCloseButton>
        Content
      </Modal>,
    );

    await screen.findByRole('dialog');

    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();

    await user.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('close on [esc]', async () => {
    const onDismiss = vi.fn();

    render(
      <Modal onDismiss={onDismiss}>
        <input />
      </Modal>,
    );

    await userEvent.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('shows a footer', () => {
    render(
      <Modal title="Title">
        <Modal.Footer>Footer text</Modal.Footer>
      </Modal>,
    );

    expect(screen.getByText('Footer text').tagName).toBe('FOOTER');
  });

  test('keeps the className and style', () => {
    render(<Modal title="Title" className="custom" style={{ color: 'red' }} />);

    const dialog = screen.getByRole('dialog');

    expect(dialog).toHaveClass('custom');
    expect(dialog.style.color).toBe('red');
  });

  test('is hidden when isOpen is false', () => {
    render(<Modal isOpen={false} title="Title" />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('does not close on [esc] without onDismiss', async () => {
    render(
      <Modal title="Title">
        <input />
      </Modal>,
    );

    await userEvent.keyboard('{Escape}');

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test('opens and closes with useModalState', async () => {
    const App = () => {
      const [toggle, modalProps] = useModalState();
      return (
        <>
          <button onClick={toggle}>Open Modal</button>
          <Modal {...modalProps} title="Title">
            <button onClick={toggle}>Cancel</button>
          </Modal>
        </>
      );
    };
    render(<App />);
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );

    await userEvent.click(screen.getByText('Open Modal'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Cancel'));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );

    await userEvent.click(screen.getByText('Open Modal'));
    await userEvent.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
  });

  test('opens and closes with useModal', async () => {
    const App = () => {
      const modal = useModal();
      return (
        <>
          <button onClick={modal.open}>Open Modal</button>
          <Modal isOpen={modal.isOpen} onDismiss={modal.dismiss} title="Title">
            Content
          </Modal>
        </>
      );
    };
    render(<App />);
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );

    await userEvent.click(screen.getByText('Open Modal'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
  });

  test('stays open, with focus, when onDismiss does not close it', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <Modal title="Edit" onDismiss={onDismiss}>
        <input aria-label="Name" />
      </Modal>,
    );
    const dialog = await screen.findByRole('dialog');
    const name = screen.getByRole('textbox');
    await user.click(name);
    const onBlur = vi.fn();
    name.addEventListener('blur', onBlur);

    await user.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(1);

    // Closing and opening again would move the focus.
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));

    expect(dialog).toBeVisible();
    expect(name).toHaveFocus();
    expect(onBlur).not.toHaveBeenCalled();
  });

  test('a compact sheet scrolls the focused field clear of the header and footer', async () => {
    const viewport = Object.assign(new EventTarget(), {
      height: 240,
      offsetTop: 60,
      scale: 1,
    });
    const original = globalThis.ResizeObserver;
    vi.stubGlobal('visualViewport', viewport);
    const observers = new Map<Element, () => void>();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private callback: () => void) {}

        observe(el: Element) {
          observers.set(el, this.callback);
        }

        disconnect() {
          for (const [el, callback] of observers) {
            if (callback === this.callback) {
              observers.delete(el);
            }
          }
        }
      },
    );
    onTestFinished(() => {
      vi.unstubAllGlobals();
      vi.stubGlobal('ResizeObserver', original);
    });
    const user = userEvent.setup();
    const { unmount } = render(
      <Modal title="Edit" sheet>
        <input aria-label="Notes" />
        <Modal.Footer>
          <button>Save</button>
        </Modal.Footer>
      </Modal>,
    );
    const sheet = await screen.findByRole('dialog');

    expect(sheet).toHaveClass(styles.compact);

    const field = screen.getByRole('textbox');
    const body = field.closest('section')!;
    const save = screen.getByRole('button', { name: 'Save' });
    const footer = save.closest('footer')!;
    body.getBoundingClientRect = () => new DOMRect(0, 100, 390, 200);
    footer.getBoundingClientRect = () => new DOMRect(0, 240, 390, 60);
    field.getBoundingClientRect = () => new DOMRect(0, 210, 390, 44);
    const resize = observers.get(body)!;
    resize();
    await user.click(field);

    // 14px under the footer, plus room for the focus ring.
    expect(body.scrollTop).toBe(18);

    field.getBoundingClientRect = () => new DOMRect(0, 90, 390, 44);
    resize();

    expect(body.scrollTop).toBe(8);

    field.getBoundingClientRect = () => new DOMRect(0, 120, 390, 44);
    resize();
    await user.click(save);
    resize();

    expect(body.scrollTop).toBe(8);

    viewport.height = 320;
    act(() => {
      viewport.dispatchEvent(new Event('resize'));
    });

    expect(sheet).not.toHaveClass(styles.compact);

    unmount();

    expect(observers.has(body)).toBe(false);
  });

  test('a centered modal scrolls the focused field clear of its footer, but not under a mouse button', async () => {
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: Object.assign(new EventTarget(), {
        height: 768,
        offsetTop: 0,
        scale: 1,
      }),
    });
    onTestFinished(() => {
      delete (window as { visualViewport?: unknown }).visualViewport;
    });
    const user = userEvent.setup();
    const { rerender } = render(
      <Modal title="Edit">
        <input aria-label="Name" />
        <input aria-label="Notes" />
        <Modal.Footer>
          <button>Save</button>
        </Modal.Footer>
      </Modal>,
    );
    await screen.findByRole('dialog');
    const name = screen.getByRole('textbox', { name: 'Name' });
    const notes = screen.getByRole('textbox', { name: 'Notes' });
    const body = notes.closest('section')!;
    const footer = screen
      .getByRole('button', { name: 'Save' })
      .closest('footer')!;
    body.getBoundingClientRect = () => new DOMRect(0, 100, 390, 200);
    name.getBoundingClientRect = () => new DOMRect(0, 110, 390, 44);
    footer.getBoundingClientRect = () => new DOMRect(0, 240, 390, 60);
    notes.getBoundingClientRect = () => new DOMRect(0, 210, 390, 44);

    await user.click(name);
    await user.click(notes);

    // It would move the field away from the mouse.
    expect(body.scrollTop).toBe(0);

    await user.click(name);
    await user.tab();

    expect(notes).toHaveFocus();
    expect(body.scrollTop).toBe(18);

    // Without a footer, the browser shows the field itself.
    body.scrollTop = 0;
    rerender(
      <Modal title="Edit">
        <input aria-label="Name" />
        <input aria-label="Notes" />
      </Modal>,
    );
    await user.click(name);
    await user.tab();

    expect(notes).toHaveFocus();
    expect(body.scrollTop).toBe(0);
  });

  test('an initially open sheet follows the window its portal mounts in', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    onTestFinished(() => frame.remove());
    const win = frame.contentWindow!;
    const viewport = Object.assign(new EventTarget(), {
      height: win.innerHeight,
      offsetTop: 0,
      scale: 1,
    });
    Object.defineProperty(win, 'visualViewport', { value: viewport });
    render(
      createPortal(
        <dialog open>
          <Modal title="Edit" sheet>
            <input aria-label="Notes" />
          </Modal>
        </dialog>,
        win.document.body,
      ),
    );
    const sheet = win.document.querySelector('[role="dialog"]')!;

    expect(sheet).not.toHaveClass(styles.compact);

    viewport.height = 240;
    act(() => {
      viewport.dispatchEvent(new Event('resize'));
    });

    expect(sheet).toHaveClass(styles.compact);

    // Without a footer the whole body is available to the field.
    const field = sheet.querySelector('input')!;
    const body = field.closest('section')!;
    body.getBoundingClientRect = () => new DOMRect(0, 60, 390, 180);
    field.getBoundingClientRect = () => new DOMRect(0, 210, 390, 44);
    act(() => field.focus());

    expect(body.scrollTop).toBe(18);
  });

  test('swiping down on the header slides the sheet past the keyboard', async () => {
    vi.stubGlobal(
      'visualViewport',
      Object.assign(new EventTarget(), {
        height: window.innerHeight - 360,
        offsetTop: 60,
        scale: 1,
      }),
    );
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const onDismiss = vi.fn();
    render(
      <Modal title="Filters" sheet onDismiss={onDismiss}>
        Content
      </Modal>,
    );

    const dialog = await screen.findByRole('dialog');
    const header = screen.getByText('Filters').closest('header')!;

    expect(header.querySelector('[aria-hidden="true"]')).toBeInTheDocument();

    // The swipe finds the sheet in its portal on the next frame, before a
    // user can touch it.
    await act(() => new Promise(requestAnimationFrame));

    fireEvent.pointerDown(header, {
      pointerId: 1,
      isPrimary: true,
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerMove(header, { pointerId: 1, clientX: 100, clientY: 250 });

    expect(dialog.style.transform).toBe('translateY(150px)');
    // The browser does not scroll the page while the sheet follows.
    expect(fireEvent.touchMove(header, { cancelable: true })).toBe(false);

    fireEvent.pointerUp(header, { pointerId: 1 });

    expect(onDismiss).toHaveBeenCalledTimes(1);
    // It slides on out from where it was let go, to where the closed sheet
    // is, so the CSS can take over without a jump.
    expect(dialog.style.transform).toBe('translateY(calc(100% + 300px))');
    expect(document.querySelector('[data-backdrop]')).toHaveClass(styles.sheet);
  });

  test('as a sheet opened later, the browser does not scroll while it is swiped', async () => {
    const { rerender } = render(
      <Modal title="Filters" sheet isOpen={false} onDismiss={vi.fn()}>
        <p>Content</p>
      </Modal>,
    );
    rerender(
      <Modal title="Filters" sheet isOpen onDismiss={vi.fn()}>
        <p>Content</p>
      </Modal>,
    );
    await screen.findByRole('dialog');
    const content = screen.getByText('Content');

    const touch = { pointerId: 1, isPrimary: true, pointerType: 'touch' };
    fireEvent.pointerDown(content, { ...touch, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(content, { ...touch, clientX: 100, clientY: 250 });

    expect(fireEvent.touchMove(content, { cancelable: true })).toBe(false);
    // Not outside the sheet, also during the gesture.
    expect(fireEvent.touchMove(document.body, { cancelable: true })).toBe(true);

    fireEvent.pointerUp(content, touch);
  });

  test('as a sheet, the content is swiped by touch but not by mouse', async () => {
    const onDismiss = vi.fn();
    render(
      <Modal title="Filters" sheet onDismiss={onDismiss}>
        Content
      </Modal>,
    );

    const dialog = await screen.findByRole('dialog');
    const content = screen.getByText('Content');

    const drag = (pointerType: string) => {
      fireEvent.pointerDown(content, {
        pointerId: 1,
        pointerType,
        isPrimary: true,
        clientX: 100,
        clientY: 100,
      });
      fireEvent.pointerMove(content, {
        pointerId: 1,
        clientX: 100,
        clientY: 250,
      });
      fireEvent.pointerUp(content, { pointerId: 1 });
    };

    // A mouse selects text.
    drag('mouse');

    expect(dialog.style.transform).toBe('');

    drag('touch');

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('as a sheet, the header moves a little up with resistance', async () => {
    render(
      <Modal title="Filters" sheet onDismiss={vi.fn()}>
        Content
      </Modal>,
    );

    const dialog = await screen.findByRole('dialog');
    const header = screen.getByText('Filters').closest('header')!;
    fireEvent.pointerDown(header, {
      pointerId: 1,
      isPrimary: true,
      clientX: 100,
      clientY: 200,
    });
    fireEvent.pointerMove(header, { pointerId: 1, clientX: 100, clientY: 100 });

    expect(dialog.style.transform).toMatch(/^translateY\(-28\./);
  });

  test('as a sheet without onDismiss, has no handle and no swipe', async () => {
    render(
      <Modal title="Filters" sheet>
        Content
      </Modal>,
    );

    const dialog = await screen.findByRole('dialog');
    const header = screen.getByText('Filters').closest('header')!;

    expect(header.querySelector('[aria-hidden="true"]')).toBeNull();

    fireEvent.pointerDown(header, {
      pointerId: 1,
      isPrimary: true,
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerMove(header, { pointerId: 1, clientX: 100, clientY: 250 });

    expect(dialog.style.transform).toBe('');
  });

  test('is not a sheet when sheet is false for the screen size', async () => {
    render(
      <Modal title="Filters" sheet={[true, false, false]} onDismiss={vi.fn()}>
        Content
      </Modal>,
    );

    await screen.findByRole('dialog');
    const header = screen.getByText('Filters').closest('header')!;

    expect(header.querySelector('[aria-hidden="true"]')).toBeNull();
  });

  test('the close button takes its name from LocaleProvider texts', async () => {
    render(
      <LocaleProvider locale="nb-NO" texts={nbTexts}>
        <Modal title="Hei" onDismiss={() => {}}>
          Innhold
        </Modal>
      </LocaleProvider>,
    );

    expect(
      await screen.findByRole('button', { name: 'Lukk' }),
    ).toBeInTheDocument();
  });
});

describe('useModalFor', () => {
  test.each([0, false, '', null, undefined, () => 'a function'])(
    'opens for %s and keeps it on dismissal',
    (value) => {
      const { result } = renderHook(() => useModalFor<typeof value>());
      const { open, dismiss } = result.current;

      expect(result.current.isOpen).toBe(false);
      expect(result.current.value).toBeUndefined();

      act(() => open(value));

      expect(result.current.isOpen).toBe(true);
      expect(result.current.value).toBe(value);

      const key = result.current.contentKey;

      act(() => {
        dismiss();
        dismiss();
      });

      expect(result.current.isOpen).toBe(false);
      expect(result.current.value).toBe(value);
      expect(result.current.contentKey).toBe(key);
    },
  );

  test('opens for a new row even when React batches the calls', () => {
    const { result } = renderHook(() => useModalFor<string>());
    const { open, dismiss } = result.current;

    act(() => open('Ingrid'));

    const key = result.current.contentKey;

    act(() => {
      dismiss();
      open('Ola');
    });

    expect(result.current.isOpen).toBe(true);
    expect(result.current.value).toBe('Ola');
    expect(result.current.contentKey).not.toBe(key);
  });

  test('reopening the same drawer discards unsaved edits', async () => {
    const user = userEvent.setup();
    render(<Drawer />);
    const row = screen.getByRole('button', { name: 'Ola Nordmann' });

    await user.click(row);

    const email = await screen.findByRole('textbox', { name: 'Email' });

    await user.clear(email);

    expect(email).toHaveValue('');

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await user.click(row);

    expect(await screen.findByRole('textbox', { name: 'Email' })).toHaveValue(
      'ola@example.com',
    );
  });
});

describe('placement', () => {
  const swipe = (
    element: Element,
    from: [number, number],
    to: [number, number],
    pointerType = 'touch',
  ) => {
    const pointer = { pointerId: 1, isPrimary: true, pointerType };
    fireEvent.pointerDown(element, {
      ...pointer,
      clientX: from[0],
      clientY: from[1],
    });
    fireEvent.pointerMove(element, {
      ...pointer,
      clientX: to[0],
      clientY: to[1],
    });
  };

  // A screen 400px wide.
  const onPhone = () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: 400 >= Number(/min-width: (\d+)/.exec(query)?.[1] ?? Infinity),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    onTestFinished(() => {
      window.matchMedia = original;
    });
  };

  test('right is a drawer that is swiped right to close, also past a keyboard', async () => {
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: Object.assign(new EventTarget(), {
        height: window.innerHeight - 300,
        offsetTop: 0,
        scale: 1,
      }),
    });
    const original = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      observe() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    onTestFinished(() => {
      delete (window as { visualViewport?: unknown }).visualViewport;
      globalThis.ResizeObserver = original;
    });
    const onDismiss = vi.fn();
    render(
      <Modal title="Ingrid" placement="right" onDismiss={onDismiss}>
        Content
      </Modal>,
    );

    const dialog = await screen.findByRole('dialog');

    expect(dialog).toHaveClass(styles.drawer, styles.right);
    expect(dialog).not.toHaveClass(styles.sheet);
    expect(document.querySelector('[data-backdrop]')).toHaveClass(
      styles.drawer,
    );
    // It stays above the keyboard.
    expect(dialog.style.getPropertyValue('--sheet-inset')).toBe('300px');

    const header = screen.getByText('Ingrid').closest('header')!;

    // The handle is for sheets.
    expect(header.querySelector('[aria-hidden="true"]')).toBeNull();

    await act(() => new Promise(requestAnimationFrame));

    // Down is not a swipe.
    swipe(header, [100, 100], [100, 250]);
    fireEvent.pointerUp(header, { pointerId: 1 });

    expect(dialog.style.transform).toBe('');

    swipe(header, [100, 100], [250, 100]);

    expect(dialog.style.transform).toBe('translateX(150px)');
    expect(fireEvent.touchMove(header, { cancelable: true })).toBe(false);

    fireEvent.pointerUp(header, { pointerId: 1 });

    expect(onDismiss).toHaveBeenCalledTimes(1);
    // Sideways, the keyboard is not in the way.
    expect(dialog.style.transform).toBe('translateX(100%)');
  });

  test('left is a drawer that is swiped left, and moves only a little right', async () => {
    const onDismiss = vi.fn();
    render(
      <Modal title="Filters" placement="left" onDismiss={onDismiss}>
        Content
      </Modal>,
    );

    const dialog = await screen.findByRole('dialog');

    expect(dialog).toHaveClass(styles.drawer, styles.left);

    const content = screen.getByText('Content');

    // A mouse selects text in the content.
    swipe(content, [300, 100], [100, 100], 'mouse');
    fireEvent.pointerUp(content, { pointerId: 1 });

    expect(dialog.style.transform).toBe('');

    swipe(content, [200, 100], [300, 100]);

    expect(dialog.style.transform).toMatch(/^translateX\(28\./);

    fireEvent.pointerUp(content, { pointerId: 1 });

    expect(onDismiss).not.toHaveBeenCalled();

    // It springs back, and the CSS takes over.
    await waitFor(() => expect(dialog.style.transform).toBe(''));

    swipe(content, [300, 100], [100, 100]);

    expect(dialog.style.transform).toBe('translateX(-200px)');

    fireEvent.pointerUp(content, { pointerId: 1 });

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(dialog.style.transform).toBe('translateX(-100%)');
  });

  test('a drawer leaves a sideways swipe to a list that can scroll that way', async () => {
    const onDismiss = vi.fn();
    render(
      <Modal title="Photos" placement="right" onDismiss={onDismiss}>
        <div data-testid="strip" style={{ overflowX: 'auto' }}>
          Photos
        </div>
      </Modal>,
    );

    const dialog = await screen.findByRole('dialog');
    const strip = screen.getByTestId('strip');
    Object.defineProperty(strip, 'scrollWidth', { value: 800 });
    Object.defineProperty(strip, 'clientWidth', { value: 300 });
    strip.scrollLeft = 100;

    swipe(strip, [100, 100], [250, 100]);
    fireEvent.pointerUp(strip, { pointerId: 1 });

    expect(dialog.style.transform).toBe('');
    expect(onDismiss).not.toHaveBeenCalled();

    strip.scrollLeft = 0;
    swipe(strip, [100, 100], [250, 100]);
    fireEvent.pointerUp(strip, { pointerId: 1 });

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('a swipe in a drawer opened from a drawer closes only that one', async () => {
    const closeOuter = vi.fn();
    const closeInner = vi.fn();
    render(
      <Modal title="Ingrid" placement="right" onDismiss={closeOuter}>
        Outer
        <Modal title="Team" placement="right" onDismiss={closeInner}>
          Inner
        </Modal>
      </Modal>,
    );

    const inner = await screen.findByRole('dialog', { name: 'Team' });
    // Under the open one, and so hidden from screen readers.
    const outer = screen
      .getByText('Outer')
      .closest<HTMLElement>('[role="dialog"]')!;

    for (const target of [
      screen.getByText('Inner'),
      screen.getByText('Team').closest('header')!,
    ]) {
      swipe(target, [100, 100], [250, 100]);
      fireEvent.pointerUp(target, { pointerId: 1 });
    }

    expect(closeInner).toHaveBeenCalledTimes(2);
    expect(closeOuter).not.toHaveBeenCalled();
    expect(outer.style.transform).toBe('');
    expect(inner.style.transform).toBe('translateX(100%)');
  });

  test('a long drawer title takes focus with Tab only while it scrolls', async () => {
    const original = globalThis.ResizeObserver;
    const observed: Element[] = [];
    globalThis.ResizeObserver = class {
      observe(el: Element) {
        observed.push(el);
      }

      disconnect() {}
    } as unknown as typeof ResizeObserver;
    onTestFinished(() => {
      globalThis.ResizeObserver = original;
    });
    const drawer = (title: string, isOpen = true) => (
      <Modal title={title} placement="right" isOpen={isOpen}>
        Content
      </Modal>
    );
    const { rerender } = render(drawer('Kari'));
    const heading = await screen.findByRole('heading', { name: 'Kari' });

    expect(observed).toContain(heading);
    expect(heading).not.toHaveAttribute('tabindex');

    // Longer than its box.
    Object.defineProperty(heading, 'scrollHeight', {
      configurable: true,
      get: () => (heading.textContent!.length > 10 ? 300 : 30),
    });
    Object.defineProperty(heading, 'clientHeight', { value: 117 });
    rerender(drawer('A very long row name'));
    await waitFor(() => expect(heading).toHaveAttribute('tabindex', '0'));
    rerender(drawer('Kari'));
    await waitFor(() => expect(heading).not.toHaveAttribute('tabindex'));

    rerender(drawer('A very long row name'));
    await waitFor(() => expect(heading).toHaveAttribute('tabindex', '0'));
    rerender(drawer('A very long row name', false));

    expect(heading).not.toHaveAttribute('tabindex');
  });

  test('a drawer without onDismiss can not be swiped', async () => {
    render(
      <Modal title="Filters" placement="right">
        Content
      </Modal>,
    );

    const dialog = await screen.findByRole('dialog');
    const header = screen.getByText('Filters').closest('header')!;
    swipe(header, [100, 100], [250, 100]);
    fireEvent.pointerUp(header, { pointerId: 1 });

    expect(dialog.style.transform).toBe('');
  });

  test('is responsive: a sheet on phones and a drawer from tablets up', async () => {
    const { unmount } = render(
      <Modal
        title="Ingrid"
        placement={['bottom', 'right', 'right']}
        onDismiss={vi.fn()}
      >
        Content
      </Modal>,
    );

    expect(await screen.findByRole('dialog')).toHaveClass(styles.drawer);

    unmount();

    onPhone();
    render(
      <Modal
        title="Ingrid"
        placement={['bottom', 'right', 'right']}
        onDismiss={vi.fn()}
      >
        Content
      </Modal>,
    );
    const dialog = await screen.findByRole('dialog');

    expect(dialog).toHaveClass(styles.sheet);
    expect(dialog).not.toHaveClass(styles.drawer);
  });

  test('wins over sheet, and bottom is a sheet', async () => {
    const { rerender } = render(
      <Modal title="Edit" sheet placement="center">
        Content
      </Modal>,
    );
    const dialog = await screen.findByRole('dialog');

    expect(dialog).not.toHaveClass(styles.sheet);
    expect(dialog).not.toHaveClass(styles.drawer);

    rerender(
      <Modal title="Edit" placement="bottom">
        Content
      </Modal>,
    );

    expect(dialog).toHaveClass(styles.sheet);
  });

  test('old code that passes only sheet still compiles and works', async () => {
    const sheet: boolean = true;
    const props: ModalProps = { title: 'Edit', sheet };
    render(<Modal {...props}>Content</Modal>);

    expect(await screen.findByRole('dialog')).toHaveClass(styles.sheet);
  });
});

describe('where it is in the page', () => {
  test('leaves no element there, open or closed', async () => {
    const { rerender } = render(
      <div data-testid="card">
        <p>Last text</p>
        <Modal title="Inner" isOpen={false} />
      </div>,
    );
    // CSS like `> :last-child` in the page must still find the text.
    const card = screen.getByTestId('card');

    expect(card.lastElementChild).toHaveTextContent('Last text');

    rerender(
      <div data-testid="card">
        <p>Last text</p>
        <Modal title="Inner" />
      </div>,
    );
    await screen.findByRole('dialog', { name: 'Inner' });

    expect(card.children).toHaveLength(1);
  });
});

describe('in a ThemeScope', () => {
  test('keeps the colors of the scope, and its own className and style win', async () => {
    render(
      <ThemeScope
        theme={createTheme({ colors: { surface: '#06131c' } })}
        data-testid="scope"
      >
        <Modal
          title="Edit"
          className="custom"
          style={{ '--colors-border': '#ff0000' } as CSSProperties}
        >
          Content
        </Modal>
      </ThemeScope>,
    );

    const dialog = await screen.findByRole('dialog', { name: 'Edit' });

    expect(screen.getByTestId('scope')).not.toContainElement(dialog);
    expect(dialog.style.getPropertyValue('--colors-surface')).toBe('#06131c');
    expect(dialog.style.getPropertyValue('--colors-border')).toBe('#ff0000');
    expect(dialog).toHaveClass('custom');
  });

  test('a Dialog keeps the colors of the scope', async () => {
    render(
      <ThemeScope theme={createTheme({ colors: { surface: '#06131c' } })}>
        <Dialog title="Delete" isOpen onCancel={() => {}}>
          Sure?
        </Dialog>
      </ThemeScope>,
    );

    const dialog = await screen.findByRole('dialog', { name: 'Delete' });

    expect(dialog.style.getPropertyValue('--colors-surface')).toBe('#06131c');
  });
});

describe('inside a native <dialog>', () => {
  test('goes into the dialog, keeps its language, and Escape closes only the modal', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <dialog open data-testid="native" lang="nb">
        <Modal title="Inner" onDismiss={onDismiss}>
          <button>Inside</button>
        </Modal>
      </dialog>,
    );
    const native = watchDialogEscape(screen.getByTestId('native'));
    const modal = await screen.findByRole('dialog', { name: 'Inner' });

    // A modal <dialog> is in the top layer. A modal on the body would be
    // behind it, and inert.
    expect(screen.getByTestId('native')).toContainElement(modal);
    expect(modal).toHaveAttribute('lang', 'nb');

    await user.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(1);

    await act(() => new Promise((resolve) => setTimeout(resolve)));

    expect(native.closed).toEqual([false]);
  });

  test('the portal is made in the dialog, without an id on it', async () => {
    const native = document.createElement('dialog');
    native.setAttribute('open', '');
    document.body.append(native);
    onTestFinished(() => native.remove());
    const added: Node[] = [];
    const observer = new MutationObserver((records) =>
      records.forEach((record) => added.push(...record.addedNodes)),
    );
    observer.observe(document.body, { childList: true });
    onTestFinished(() => observer.disconnect());

    render(<Modal title="Inner" />, { container: native });
    const modal = await screen.findByRole('dialog', { name: 'Inner' });

    expect(native).toContainElement(modal);
    // Not on the body first, and moved after.
    expect(added).toEqual([]);
    // The <dialog> belongs to the app. Ariakit gives an id to an element
    // it portals straight into, so the modal gets its own portal in it.
    expect(native).not.toHaveAttribute('id');
  });

  test('follows a new lang of the page while it is open', async () => {
    const { rerender } = render(
      <div lang="en">
        <Modal title="Inner" />
      </div>,
    );
    const modal = await screen.findByRole('dialog', { name: 'Inner' });

    expect(modal).toHaveAttribute('lang', 'en');

    rerender(
      <div lang="nb">
        <Modal title="Inner" />
      </div>,
    );

    expect(modal).toHaveAttribute('lang', 'nb');
  });

  test('goes into a <dialog> in the shadow root of the web component it is in', async () => {
    const host = document.createElement('div');
    host.attachShadow({ mode: 'open' }).innerHTML =
      '<dialog open lang="nb"><slot></slot></dialog>';
    document.body.append(host);
    onTestFinished(() => host.remove());

    render(<Modal title="Inner" />, { container: host });
    // Queries do not look into a shadow root.
    const native = host.shadowRoot!.querySelector('dialog')!;
    const modal = await waitFor(() => {
      const found = native.querySelector('[role=dialog]');

      expect(found).toHaveTextContent('Inner');

      return found;
    });

    expect(modal).toHaveAttribute('lang', 'nb');
  });

  test('its own lang wins', async () => {
    render(
      <dialog open lang="nb">
        <Modal title="Inner" lang="en" />
      </dialog>,
    );

    expect(
      await screen.findByRole('dialog', { name: 'Inner' }),
    ).toHaveAttribute('lang', 'en');
  });

  test('outside a <dialog>, it is on the body, and Escape is left alone', async () => {
    const user = userEvent.setup();
    const onKeyDown = vi.fn((e: KeyboardEvent) => e.defaultPrevented);
    document.addEventListener('keydown', onKeyDown);
    onTestFinished(() => document.removeEventListener('keydown', onKeyDown));
    render(
      <div data-testid="page" lang="nb">
        <Modal title="Inner" />
      </div>,
    );
    const modal = await screen.findByRole('dialog', { name: 'Inner' });

    expect(screen.getByTestId('page')).not.toContainElement(modal);
    expect(modal).toHaveAttribute('lang', 'nb');

    // Without onDismiss, Escape does not close it, so it is not prevented.
    await user.keyboard('{Escape}');

    expect(onKeyDown).toHaveReturnedWith(false);
  });
});

describe('Modal stories', () => {
  test('WhatsNew names the dialog with its heading', async () => {
    const user = userEvent.setup();
    render(<WhatsNew />);

    await user.click(screen.getByRole('button', { name: 'See what is new' }));

    expect(
      await screen.findByRole('dialog', {
        name: 'Plan your route before you run',
      }),
    ).toBeInTheDocument();
  });

  test('ReviewOrder keeps the button that opened the modal after paying', async () => {
    // Focus goes back to the button that opened the modal. If paying
    // removed it, focus would be lost. (jsdom does not move focus back, so
    // this checks that the button is the same element.)
    const user = userEvent.setup();
    render(<ReviewOrder />);
    const checkout = screen.getByRole('button', { name: 'Go to checkout' });

    await user.click(checkout);
    await user.click(await screen.findByRole('button', { name: /^Pay/ }));

    expect(
      await screen.findByText('Thank you for your order'),
    ).toBeInTheDocument();
    expect(checkout).toBeInTheDocument();
    expect(checkout).toHaveTextContent('Start a new order');
  });
});

test.each([
  ['without onDismiss', {}],
  ['with dismissDisabled', { onDismiss: () => {}, dismissDisabled: true }],
])(
  'a modal %s protects its native dialog on every Escape',
  async (_, props) => {
    const user = userEvent.setup();
    render(
      <dialog open data-testid="native">
        <Modal title="Saving" {...props} />
      </dialog>,
    );
    const native = watchDialogEscape(screen.getByTestId('native'));
    await screen.findByRole('dialog', { name: 'Saving' });
    await user.keyboard('{Escape}{Escape}');

    expect(native.closed).toEqual([false, false]);
  },
);

test('a fixed modal leaves the final Escape of IME composition alone', async () => {
  render(
    <dialog open>
      <Modal title="Saving">
        <button type="button">Inside</button>
      </Modal>
    </dialog>,
  );
  const inside = await screen.findByText('Inside');

  expect(fireEvent.keyDown(inside, { key: 'Escape', keyCode: 229 })).toBe(true);
});

// Ariakit updates its state in the next frame.
const nextFrame = () => act(() => new Promise(requestAnimationFrame));

describe('hasChanges', () => {
  const question = () =>
    screen.queryByRole('dialog', { name: 'Close without saving?' });

  const open = async (props: Partial<ModalProps> = {}) => {
    const onDismiss = vi.fn();
    const modal = (more: Partial<ModalProps> = {}) => (
      <Modal
        title="Expense"
        sheet
        onDismiss={onDismiss}
        hasChanges
        {...props}
        {...more}
      >
        <input aria-label="Amount" />
      </Modal>
    );
    const { rerender, unmount } = render(modal());
    const dialog = await screen.findByRole('dialog', { name: 'Expense' });
    return {
      dialog,
      onDismiss,
      unmount,
      update: (more: Partial<ModalProps>) => rerender(modal(more)),
    };
  };

  const swipeDown = async (distance: number) => {
    const header = screen.getByText('Expense').closest('header')!;
    const pointer = { pointerId: 1, isPrimary: true, clientX: 100 };

    fireEvent.pointerDown(header, { ...pointer, clientY: 100 });
    fireEvent.pointerMove(header, {
      ...pointer,
      clientY: 100 + distance / 2,
    });
    fireEvent.pointerMove(header, { ...pointer, clientY: 100 + distance });
    fireEvent.pointerUp(header, pointer);

    await nextFrame();
  };

  test.each([
    ['Escape', () => userEvent.keyboard('{Escape}')],
    [
      'a click outside',
      () => userEvent.click(document.querySelector('[data-backdrop]')!),
    ],
    [
      'the close button',
      () => userEvent.click(screen.getByRole('button', { name: 'Close' })),
    ],
    ['a swipe', () => swipeDown(200)],
  ])('%s asks first', async (_, close) => {
    const { onDismiss } = await open();

    await close();

    expect(question()).toHaveAccessibleDescription(
      'Your changes will be lost.',
    );
    expect(onDismiss).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole('button', { name: 'Close without saving' }),
    );

    expect(onDismiss).toHaveBeenCalledTimes(1);

    await waitFor(() => expect(question()).toBeNull());
  });

  test('Android Back asks first, and closes only the question the next time', async () => {
    const back = mockBack();
    const { onDismiss } = await open();

    back.press();
    await nextFrame();

    expect(question()).toBeVisible();

    back.press();

    await waitFor(() => expect(question()).toBeNull());

    expect(onDismiss).not.toHaveBeenCalled();

    back.press();
    await nextFrame();

    expect(question()).toBeVisible();
  });

  test('Android Back closes the question when its view becomes active again', async () => {
    const back = mockBack();
    const onDismiss = vi.fn();
    const editor = {
      key: 'editor',
      content: <Modal title="Expense" onDismiss={onDismiss} hasChanges />,
    };
    const next = {
      key: 'next',
      content: <button type="button">Continue</button>,
    };
    const stack = (covered: boolean) => (
      <MobileNavigationStack
        animate={false}
        views={covered ? [editor, next] : [editor]}
        onBack={vi.fn()}
      />
    );
    const { rerender } = render(stack(false));
    await screen.findByRole('dialog', { name: 'Expense' });

    back.press();
    await nextFrame();

    expect(question()).toBeVisible();

    rerender(stack(true));
    await nextFrame();

    expect(back.active.size).toBe(0);

    rerender(stack(false));
    await waitFor(() => expect(question()).toBeVisible());

    back.press();

    await waitFor(() => expect(question()).toBeNull());

    expect(screen.getByRole('dialog', { name: 'Expense' })).toBeVisible();
    expect(back.active.size).toBe(1);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  test('Escape in the question closes only the question, and focus goes back', async () => {
    const user = userEvent.setup();
    // jsdom has no layout, so Ariakit finds nothing to focus.
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
      {},
    ] as unknown as DOMRectList);
    onTestFinished(() => {
      vi.restoreAllMocks();
    });
    const { dialog, onDismiss } = await open();
    const amount = screen.getByRole('textbox', { name: 'Amount' });
    await user.type(amount, '12');

    await user.keyboard('{Escape}');

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Keep editing' }),
      ).toHaveFocus(),
    );

    await user.keyboard('{Escape}');

    await waitFor(() => expect(question()).toBeNull());

    expect(dialog).toBeVisible();
    expect(amount).toHaveValue('12');

    await waitFor(() => expect(amount).toHaveFocus());

    expect(onDismiss).not.toHaveBeenCalled();
  });

  test.each([false, undefined])('closes at once with %s', async (value) => {
    const { onDismiss } = await open({ hasChanges: value });

    await userEvent.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(question()).toBeNull();
  });

  test('a swipe springs back before it asks', async () => {
    const { dialog } = await open();

    await swipeDown(200);

    expect(dialog.style.transform).toBe('translateY(0px)');
    expect(question()).toBeVisible();
  });

  test('a short, slow swipe does not ask', async () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (now += 200));
    onTestFinished(() => {
      vi.restoreAllMocks();
    });
    await open();

    await swipeDown(60);

    expect(question()).toBeNull();
  });

  test.each([
    ['left', -200, true],
    ['left', 200, false],
    ['right', 200, true],
    ['right', -200, false],
  ] as const)(
    'a drawer on the %s swiped %i px sideways asks: %s',
    async (placement, distance, asks) => {
      const { onDismiss } = await open({ placement });
      const header = screen.getByText('Expense').closest('header')!;
      const pointer = { pointerId: 1, isPrimary: true, clientY: 100 };

      fireEvent.pointerDown(header, { ...pointer, clientX: 300 });
      fireEvent.pointerMove(header, { ...pointer, clientX: 300 + distance });
      fireEvent.pointerUp(header, pointer);
      await nextFrame();

      expect(!!question()).toBe(asks);
      expect(onDismiss).not.toHaveBeenCalled();
    },
  );

  test('a swipe up does not ask', async () => {
    await open();

    await swipeDown(-200);

    expect(question()).toBeNull();
  });

  test('inside a native <dialog>, Escape never closes that one', async () => {
    const user = userEvent.setup();
    render(
      <dialog open data-testid="native">
        <Modal title="Expense" onDismiss={() => {}} hasChanges />
      </dialog>,
    );
    const native = watchDialogEscape(screen.getByTestId('native'));
    await screen.findByRole('dialog', { name: 'Expense' });

    await user.keyboard('{Escape}');

    expect(screen.getByTestId('native')).toContainElement(question());

    await user.keyboard('{Escape}');

    await waitFor(() => expect(question()).toBeNull());

    expect(native.closed).toEqual([false, false]);
  });

  test('does nothing while dismissDisabled is on', async () => {
    const { onDismiss } = await open({ dismissDisabled: true });

    await userEvent.keyboard('{Escape}');
    await swipeDown(200);

    expect(question()).toBeNull();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  test.each<[string, Partial<ModalProps>]>([
    ['the changes are saved', { hasChanges: false }],
    ['the app closes the modal', { isOpen: false }],
    ['a save starts', { dismissDisabled: true }],
  ])('the question goes away when %s', async (_, props) => {
    const { onDismiss, update } = await open();
    await userEvent.keyboard('{Escape}');

    expect(question()).toBeVisible();

    update(props);

    await waitFor(() => expect(question()).toBeNull());

    // And it does not come back by itself.
    update({});
    await nextFrame();

    expect(question()).toBeNull();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  test('two clicks on the button close once', async () => {
    const { onDismiss } = await open();
    await userEvent.keyboard('{Escape}');
    const discard = screen.getByRole('button', {
      name: 'Close without saving',
    });

    fireEvent.click(discard);
    fireEvent.click(discard);

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('asks in Norwegian', async () => {
    render(
      <LocaleProvider locale="nb-NO" texts={nbTexts}>
        <Modal title="Utlegg" onDismiss={() => {}} hasChanges />
      </LocaleProvider>,
    );
    await screen.findByRole('dialog', { name: 'Utlegg' });

    await userEvent.keyboard('{Escape}');

    expect(
      screen.getByRole('dialog', { name: 'Lukke uten å lagre?' }),
    ).toBeVisible();
  });

  describe('when the page is reloaded', () => {
    /** Whether the browser would ask. */
    const warns = () =>
      !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

    test('the browser warns only while there are changes', async () => {
      const { update } = await open({ hasChanges: false });

      expect(warns()).toBe(false);

      update({ hasChanges: true });

      expect(warns()).toBe(true);

      // They are not saved yet.
      update({ hasChanges: true, dismissDisabled: true });

      expect(warns()).toBe(true);

      update({ hasChanges: false });

      expect(warns()).toBe(false);
    });

    test('there is no warning for a closed modal', async () => {
      const { update } = await open();

      update({ isOpen: false });

      expect(warns()).toBe(false);
    });

    test('there is no warning after the modal is removed', async () => {
      const { unmount } = await open();

      unmount();

      expect(warns()).toBe(false);
    });
  });
});

describe('sizes of a sheet', () => {
  let now = 0;

  beforeEach(() => {
    now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    // jsdom has no layout. The sheet has the height of its size, or the one
    // a drag gives it.
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
      function height(this: HTMLElement) {
        const inline = this.style.height;
        const size = inline || `var(--sheet-${this.dataset.dmkSheetSize})`;
        return size === 'var(--sheet-medium)'
          ? 400
          : size === 'var(--sheet-large)'
            ? 800
            : Number.parseFloat(size) || 0;
      },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const openSheet = async (props: Partial<ModalProps> = {}) => {
    const onDismiss = vi.fn();
    const sheet = (more: Partial<ModalProps> = {}) => (
      <Modal
        title="Stops"
        sheet
        sizes={['medium', 'large']}
        onDismiss={onDismiss}
        {...props}
        {...more}
      >
        <p>Content</p>
      </Modal>
    );
    const { rerender } = render(sheet());
    const dialog = await screen.findByRole('dialog');
    return {
      dialog,
      onDismiss,
      update: (more: Partial<ModalProps>) => rerender(sheet(more)),
    };
  };

  const finger = { pointerId: 1, isPrimary: true, pointerType: 'touch' };

  /** Moves a finger on the content, by default slowly. */
  const drag = (distance: number, { ms = 1000, element = 'Content' } = {}) => {
    const target = screen.getByText(element);
    fireEvent.pointerDown(target, { ...finger, clientX: 100, clientY: 500 });
    for (const part of [0.5, 1]) {
      now += ms / 2;
      fireEvent.pointerMove(target, {
        ...finger,
        clientX: 100,
        clientY: 500 + distance * part,
      });
    }
    return {
      release: () => {
        // A slow drag stops before the finger lifts.
        now += ms >= 500 ? 200 : 0;
        fireEvent.pointerUp(target, finger);
      },
    };
  };

  const settle = () => act(() => new Promise((done) => setTimeout(done, 550)));

  test('opens in the first size, and a drag up in the content makes it larger', async () => {
    const { dialog, onDismiss } = await openSheet();

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'medium');

    const { release } = drag(-250);

    // It gets taller under the finger, and its content has not scrolled.
    expect(dialog.style.height).toBe('650px');
    expect(dialog.style.transform).toBe('translateY(0px)');

    release();

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'large');
    expect(dialog.style.height).toBe('var(--sheet-large)');
    expect(dialog.style.transition).toContain('height');

    await settle();

    // The CSS has the same height, so nothing is left behind.
    expect(dialog.style.height).toBe('');
    expect(dialog.style.transform).toBe('');
    expect(onDismiss).not.toHaveBeenCalled();
  });

  test('a slow drag goes to the nearest size', async () => {
    const { dialog } = await openSheet();
    drag(-150).release();

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'medium');

    await settle();
    drag(-210).release();

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'large');
  });

  test('a flick goes to the next size, and closes only from the smallest', async () => {
    const { dialog, onDismiss } = await openSheet();
    drag(-60, { ms: 60 }).release();

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'large');

    await settle();
    drag(60, { ms: 60 }).release();

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'medium');
    expect(onDismiss).not.toHaveBeenCalled();

    await settle();
    drag(60, { ms: 60 }).release();

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(dialog.style.transform).toBe('translateY(100%)');
  });

  test('closes when dragged well below the smallest size, also from the largest', async () => {
    const { dialog, onDismiss } = await openSheet({
      sizes: ['large', 'medium'],
    });

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'large');

    const { release } = drag(500);

    // As tall as the smallest size, and 100px of that is below the screen.
    expect(dialog.style.height).toBe('400px');
    expect(dialog.style.transform).toBe('translateY(100px)');

    release();

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(dialog.style.height).toBe('400px');

    // The app keeps it open: it comes back in the smallest size.
    await settle();

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'medium');
    expect(dialog.style.transform).toBe('');
  });

  test('a short drag below the smallest size springs back', async () => {
    const { dialog, onDismiss } = await openSheet();
    drag(60).release();

    expect(onDismiss).not.toHaveBeenCalled();
    expect(dialog.style.transform).toBe('translateY(0px)');
  });

  test('gives only a little above the largest size', async () => {
    const { dialog } = await openSheet({ sizes: ['large'] });
    drag(-200);

    expect(dialog.style.height).toBe('800px');
    expect(dialog.style.transform).toMatch(/^translateY\(-3\d\.\d+px\)$/);
  });

  test('at the largest size, the content scrolls first', async () => {
    render(
      <Modal
        title="Stops"
        sheet
        sizes={['medium', 'large']}
        onDismiss={vi.fn()}
      >
        <div data-testid="list" style={{ overflowY: 'auto' }}>
          <p>Content</p>
        </div>
      </Modal>,
    );
    const dialog = await screen.findByRole('dialog');
    const list = screen.getByTestId('list');
    Object.defineProperties(list, {
      scrollHeight: { value: 2000 },
      clientHeight: { value: 300 },
    });

    // At medium the list can scroll up too, but the sheet grows.
    drag(-250).release();

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'large');

    await settle();
    drag(-100).release();

    expect(dialog.style.transform).toBe('');

    // Down scrolls back to the top, and then moves the sheet.
    list.scrollTop = 80;
    drag(250).release();

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'large');

    list.scrollTop = 0;
    drag(250).release();

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'medium');
  });

  test('the handle is a button for the keyboard and screen readers', async () => {
    const user = userEvent.setup();
    const { dialog } = await openSheet();
    const handle = screen.getByRole('button', { name: 'Full height' });

    expect(handle).toHaveAttribute('aria-pressed', 'false');

    await user.click(handle);

    expect(handle).toHaveAttribute('aria-pressed', 'true');
    // It slides from the old height.
    expect(dialog.style.transition).toContain('height');
    expect(dialog.style.height).toBe('var(--sheet-large)');

    await user.keyboard('{ArrowDown}');

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'medium');

    await user.keyboard('{ArrowUp}{ArrowUp}');

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'large');

    await user.keyboard('{Enter}');

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'medium');
  });

  test('has no button for one size, and no size when it is not a sheet', async () => {
    const { dialog, update } = await openSheet({ sizes: ['large'] });

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'large');
    expect(screen.queryByRole('button', { name: 'Full height' })).toBeNull();

    update({ sizes: [] });

    expect(dialog).not.toHaveAttribute('data-dmk-sheet-size');

    update({ sizes: ['medium', 'large'], sheet: false });

    expect(dialog).not.toHaveAttribute('data-dmk-sheet-size');
    expect(screen.queryByRole('button', { name: 'Full height' })).toBeNull();

    await nextFrame();
  });

  test('opens in the first size again', async () => {
    const user = userEvent.setup();
    const { dialog, update } = await openSheet();
    await user.click(screen.getByRole('button', { name: 'Full height' }));
    update({ isOpen: false });

    // It keeps its height while it slides out, and slides at once.
    expect(dialog.style.height).toBe('800px');
    expect(dialog.style.transform).toBe('');
    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'large');

    update({ isOpen: true });

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'medium');
    expect(dialog.style.height).toBe('');

    await nextFrame();
  });

  test('without onDismiss it changes size but does not close', async () => {
    const { dialog } = await openSheet({ onDismiss: undefined });

    expect(screen.getByRole('button', { name: 'Full height' })).toBeVisible();

    drag(-250).release();

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'large');

    await settle();
    drag(700).release();

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'medium');
    expect(dialog.style.transform).toBe('translateY(0px)');
  });

  test.each([
    ['dragged up', -100, 1000, false],
    ['dragged well below the smallest size', 100, 1000, true],
    ['flicked down', 40, 40, true],
    ['dragged a little', 60, 1000, false],
  ])(
    'with changes, %s (%i px in %i ms) asks: %s',
    async (_, distance, ms, asks) => {
      const { dialog, onDismiss } = await openSheet({ hasChanges: true });

      drag(distance, { ms }).release();
      await nextFrame();

      expect(
        !!screen.queryByRole('dialog', { name: 'Close without saving?' }),
      ).toBe(asks);
      expect(dialog.style.transform).toBe('translateY(0px)');
      expect(onDismiss).not.toHaveBeenCalled();
    },
  );

  test('with changes, a flick from the largest size makes it smaller', async () => {
    const { dialog } = await openSheet({
      hasChanges: true,
      sizes: ['large', 'medium'],
    });

    drag(100, { ms: 100 }).release();

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'medium');
    expect(
      screen.queryByRole('dialog', { name: 'Close without saving?' }),
    ).toBeNull();
  });

  test('a size that goes away during a drag ends the drag', async () => {
    const { dialog, update } = await openSheet();
    const { release } = drag(-250);
    update({ sizes: ['medium'] });

    // It springs back to a size it still has.
    expect(dialog.style.height).toBe('var(--sheet-medium)');

    release();
    await settle();

    expect(dialog).toHaveAttribute('data-dmk-sheet-size', 'medium');
    expect(dialog.style.height).toBe('');

    // The next drag uses the new sizes.
    drag(-250);

    expect(dialog.style.height).toBe('400px');
  });

  test('keeps no height when it becomes a centered modal', async () => {
    const user = userEvent.setup();
    const { dialog, update } = await openSheet();
    await user.click(screen.getByRole('button', { name: 'Full height' }));

    expect(dialog.style.height).toBe('var(--sheet-large)');

    update({ sheet: false });

    expect(dialog.style.height).toBe('');
    expect(dialog.style.transition).toBe('');

    // Also when it was closed as a sheet, and opens as a centered modal.
    update({ sheet: true });
    await user.click(screen.getByRole('button', { name: 'Full height' }));
    update({ isOpen: false });

    expect(dialog.style.height).not.toBe('');

    update({ isOpen: true, sheet: false });

    expect(dialog.style.height).toBe('');

    await nextFrame();
  });

  test('leaves the data-size of the app alone', async () => {
    const user = userEvent.setup();
    const size = { 'data-size': 'compact' } as Partial<ModalProps>;
    const { dialog, update } = await openSheet(size);
    await user.click(screen.getByRole('button', { name: 'Full height' }));

    expect(dialog).toHaveAttribute('data-size', 'compact');

    update({ sheet: false });

    expect(dialog).toHaveAttribute('data-size', 'compact');

    await nextFrame();
  });

  test('a drag can catch the sheet while it changes size', async () => {
    const user = userEvent.setup();
    const { dialog } = await openSheet();
    await user.click(screen.getByRole('button', { name: 'Full height' }));
    // In the middle of the slide.
    dialog.style.height = '600px';
    drag(-20);

    expect(dialog.style.height).toBe('610px');
  });
});

describe('dismissDisabled', () => {
  test('Escape, a click outside and the close button do nothing', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    const modal = (dismissDisabled: boolean) => (
      <Modal
        title="New note"
        sheet
        onDismiss={onDismiss}
        dismissDisabled={dismissDisabled}
      >
        <input aria-label="Note" />
      </Modal>
    );
    const { rerender } = render(modal(false));
    await screen.findByRole('dialog');
    const close = screen.getByRole('button', { name: 'Close' });
    act(() => close.focus());
    rerender(modal(true));

    expect(close).toHaveAttribute('aria-disabled', 'true');
    // Focus stays in the modal.
    expect(close).toHaveFocus();

    await user.click(close);
    await user.keyboard('{Enter}{Escape}');
    await user.click(document.querySelector('[data-backdrop]')!);

    expect(onDismiss).not.toHaveBeenCalled();

    rerender(modal(false));
    await user.click(close);

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('a swipe gives a little and springs back, also when it is set during a swipe', async () => {
    const onDismiss = vi.fn();
    const modal = (dismissDisabled: boolean) => (
      <Modal
        title="New note"
        sheet
        onDismiss={onDismiss}
        dismissDisabled={dismissDisabled}
      >
        Content
      </Modal>
    );
    const { rerender } = render(modal(true));
    const dialog = await screen.findByRole('dialog');
    const header = screen.getByText('New note').closest('header')!;
    const pointer = { pointerId: 1, isPrimary: true };

    fireEvent.pointerDown(header, { ...pointer, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(header, { ...pointer, clientX: 100, clientY: 300 });

    // 200px of the finger is less than 40px.
    expect(dialog.style.transform).toMatch(/^translateY\(3\d\.\d+px\)$/);

    fireEvent.pointerUp(header, pointer);

    expect(dialog.style.transform).toBe('translateY(0px)');
    expect(onDismiss).not.toHaveBeenCalled();

    // Caught where it is, on its way back.
    rerender(modal(false));
    fireEvent.pointerDown(header, { ...pointer, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(header, { ...pointer, clientX: 100, clientY: 120 });
    fireEvent.pointerMove(header, { ...pointer, clientX: 100, clientY: 300 });

    expect(dialog.style.transform).toBe('translateY(180px)');

    rerender(modal(true));

    expect(dialog.style.transform).toBe('translateY(0px)');

    fireEvent.pointerUp(header, pointer);

    expect(onDismiss).not.toHaveBeenCalled();
  });
});

describe('the look of a sheet', () => {
  const nativeTheme = createTheme({ sheet: { appearance: 'native' } });

  test('comes from the theme, and the prop wins', async () => {
    const app = (props: Partial<ModalProps>) => (
      <ThemeProvider theme={nativeTheme} injectCssCustomProperties={false}>
        <Modal title="Filters" sheet {...props} />
      </ThemeProvider>
    );
    const { rerender } = render(app({}));
    const dialog = await screen.findByRole('dialog');

    expect(dialog).toHaveClass(styles.native);

    rerender(app({ appearance: 'default' }));

    expect(dialog).not.toHaveClass(styles.native);

    // Only a sheet has it.
    rerender(app({ sheet: false }));

    expect(dialog).not.toHaveClass(styles.native);

    await nextFrame();
  });

  test('a theme from before the token has the default look', async () => {
    const theme = createTheme({});

    expect(theme.tokens).not.toHaveProperty('sheet');

    const app = (props: Partial<ModalProps>) => (
      <ThemeProvider theme={theme} injectCssCustomProperties={false}>
        <Modal title="Filters" sheet {...props} />
      </ThemeProvider>
    );
    const { rerender } = render(app({}));
    const dialog = await screen.findByRole('dialog');

    expect(dialog).not.toHaveClass(styles.native);

    rerender(app({ appearance: 'native' }));

    expect(dialog).toHaveClass(styles.native);
  });

  test('a Dialog has it too, and can focus a field', async () => {
    const field = { current: null as HTMLInputElement | null };
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
      {},
    ] as unknown as DOMRectList);
    onTestFinished(() => {
      vi.restoreAllMocks();
    });
    render(
      <Dialog
        title="Name"
        isOpen
        sheet
        appearance="native"
        initialFocusRef={field}
      >
        <input aria-label="Name" ref={field} />
      </Dialog>,
    );

    expect(await screen.findByRole('dialog')).toHaveClass(styles.native);

    await waitFor(() => expect(field.current).toHaveFocus());
  });
});
