import styles from './Modal.module.scss';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type CSSProperties, useRef } from 'react';
import { onTestFinished } from 'vitest';

import { LocaleProvider } from './LocaleProvider';
import { Modal, useModal, useModalState } from './Modal';
import { ReviewOrder, WhatsNew } from './Modal.stories';
import { nbTexts } from './texts';
import { createTheme } from './theme';
import { ThemeScope } from './ThemeScope';

describe('<Modal />', () => {
  test('renders title, content, footer, className, style, ref, accessible names, and isOpen={false}', async () => {
    const first = render(<Modal isOpen={false} title="Hidden" />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    first.unmount();

    const ref = { current: null as HTMLDivElement | null };
    const { rerender, unmount } = render(
      <Modal
        title="Modal Title"
        className="custom"
        style={{ color: 'red' }}
        ref={ref}
        data-testid="modal"
      >
        <button>Action</button>
        <Modal.Footer>Footer text</Modal.Footer>
      </Modal>,
    );

    const dialog = await screen.findByRole('dialog', { name: 'Modal Title' });
    expect(dialog).toHaveClass('custom');
    expect(dialog.style.color).toBe('red');
    expect(dialog).toHaveAttribute('data-testid', 'modal');
    expect(ref.current).toBe(dialog);
    expect(screen.getByRole('button', { name: 'Action' })).toBeInTheDocument();
    expect(screen.getByText('Footer text').tagName).toBe('FOOTER');

    rerender(
      <Modal aria-label="Share">
        <p>Content</p>
      </Modal>,
    );
    expect(
      await screen.findByRole('dialog', { name: 'Share' }),
    ).toBeInTheDocument();

    rerender(
      <Modal aria-labelledby="modal-heading">
        <h2 id="modal-heading">Share the file</h2>
      </Modal>,
    );
    expect(
      await screen.findByRole('dialog', { name: 'Share the file' }),
    ).toBeInTheDocument();
    unmount();
  });

  test('opens and closes with useModalState and useModal, managing initial and restored focus', async () => {
    // jsdom has no layout, and Ariakit only moves focus to what is visible.
    const rects = vi
      .spyOn(Element.prototype, 'getClientRects')
      .mockReturnValue([{}] as unknown as DOMRectList);
    Element.prototype.scrollIntoView = vi.fn();
    onTestFinished(() => {
      rects.mockRestore();
    });
    const user = userEvent.setup();

    const StateApp = () => {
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
    const first = render(<StateApp />);
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );

    const openButton = screen.getByRole('button', { name: 'Open Modal' });
    await user.click(openButton);
    const cancelButton = await screen.findByRole('button', { name: 'Cancel' });
    await waitFor(() => expect(cancelButton).toHaveFocus());

    await user.click(cancelButton);
    await waitFor(() => expect(openButton).toHaveFocus());

    await user.click(openButton);
    await user.click(await screen.findByRole('button', { name: 'Close' }));
    await waitFor(() => expect(openButton).toHaveFocus());

    await user.click(openButton);
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    first.unmount();

    const HookApp = () => {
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
    render(<HookApp />);
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    await user.click(screen.getByRole('button', { name: 'Open Modal' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
  });

  test('dismissal: hideCloseButton keeps Escape, missing onDismiss leaves Escape alone, and blocking onDismiss keeps focus', async () => {
    const user = userEvent.setup();

    // 1. hideCloseButton hides the X, but Escape still calls onDismiss.
    const onDismiss = vi.fn();
    const first = render(
      <Modal onDismiss={onDismiss} hideCloseButton>
        Content
      </Modal>,
    );
    await screen.findByRole('dialog');
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    await user.keyboard('{Escape}');
    expect(onDismiss).toHaveBeenCalledTimes(1);
    first.unmount();

    // 2. Without onDismiss, Escape does not close or preventDefault.
    const onKeyDown = vi.fn((e: KeyboardEvent) => e.defaultPrevented);
    document.addEventListener('keydown', onKeyDown);
    onTestFinished(() => document.removeEventListener('keydown', onKeyDown));
    const second = render(
      <div data-testid="page" lang="nb">
        <Modal title="Inner">
          <input />
        </Modal>
      </div>,
    );
    const modal = await screen.findByRole('dialog', { name: 'Inner' });
    expect(screen.getByTestId('page')).not.toContainElement(modal);
    expect(modal).toHaveAttribute('lang', 'nb');
    await user.keyboard('{Escape}');
    expect(modal).toBeInTheDocument();
    expect(onKeyDown).toHaveReturnedWith(false);
    second.unmount();

    // 3. When onDismiss does not close the modal, focus stays inside without blurring.
    const onBlockDismiss = vi.fn();
    render(
      <Modal title="Edit" onDismiss={onBlockDismiss}>
        <input aria-label="Name" />
      </Modal>,
    );
    const editDialog = await screen.findByRole('dialog');
    const name = screen.getByRole('textbox');
    await user.click(name);
    const onBlur = vi.fn();
    name.addEventListener('blur', onBlur);

    await user.keyboard('{Escape}');
    expect(onBlockDismiss).toHaveBeenCalledTimes(1);
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(editDialog).toBeVisible();
    expect(name).toHaveFocus();
    expect(onBlur).not.toHaveBeenCalled();
  });

  test('as a sheet, swipes down on header or touch content to close, resists upward drag, and ignores mouse on content', async () => {
    // Upward drag moves slightly with resistance.
    const upward = render(
      <Modal title="Filters" sheet onDismiss={vi.fn()}>
        Content
      </Modal>,
    );
    const upwardDialog = await screen.findByRole('dialog');
    const upwardHeader = screen.getByText('Filters').closest('header')!;
    fireEvent.pointerDown(upwardHeader, {
      pointerId: 1,
      isPrimary: true,
      clientX: 100,
      clientY: 200,
    });
    fireEvent.pointerMove(upwardHeader, {
      pointerId: 1,
      clientX: 100,
      clientY: 100,
    });
    expect(upwardDialog.style.transform).toMatch(/^translateY\(-28\./);
    upward.unmount();

    // Swiping header down closes and slides out to 100%.
    const onDismiss = vi.fn();
    const { unmount } = render(
      <Modal title="Filters" sheet onDismiss={onDismiss}>
        Content
      </Modal>,
    );
    const dialog = await screen.findByRole('dialog');
    const header = screen.getByText('Filters').closest('header')!;
    expect(header.querySelector('[aria-hidden="true"]')).toBeInTheDocument();

    fireEvent.pointerDown(header, {
      pointerId: 1,
      isPrimary: true,
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerMove(header, { pointerId: 1, clientX: 100, clientY: 250 });
    expect(dialog.style.transform).toBe('translateY(150px)');
    fireEvent.pointerUp(header, { pointerId: 1 });
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(dialog.style.transform).toBe('translateY(100%)');
    expect(document.querySelector('[data-backdrop]')).toHaveClass(styles.sheet);
    unmount();

    // Content drag works by touch, not mouse (mouse selects text).
    const onContentDismiss = vi.fn();
    render(
      <Modal title="Filters" sheet onDismiss={onContentDismiss}>
        Content
      </Modal>,
    );
    const contentDialog = await screen.findByRole('dialog');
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

    drag('mouse');
    expect(contentDialog.style.transform).toBe('');
    drag('touch');
    expect(onContentDismiss).toHaveBeenCalledTimes(1);
  });

  test('as a sheet without onDismiss or when responsive sheet is false, omits handle and swipe', async () => {
    const first = render(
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
    first.unmount();

    render(
      <Modal title="Filters" sheet={[true, false, false]} onDismiss={vi.fn()}>
        Content
      </Modal>,
    );
    await screen.findByRole('dialog');
    expect(
      screen
        .getByText('Filters')
        .closest('header')!
        .querySelector('[aria-hidden="true"]'),
    ).toBeNull();
  });

  test('localizes close button via LocaleProvider and lets its own lang win', async () => {
    const first = render(
      <LocaleProvider locale="nb-NO" texts={nbTexts}>
        <Modal title="Hei" onDismiss={() => {}}>
          Innhold
        </Modal>
      </LocaleProvider>,
    );
    expect(
      await screen.findByRole('button', { name: 'Lukk' }),
    ).toBeInTheDocument();
    first.unmount();

    render(
      <dialog open lang="nb">
        <Modal title="Inner" lang="en" />
      </dialog>,
    );
    expect(
      await screen.findByRole('dialog', { name: 'Inner' }),
    ).toHaveAttribute('lang', 'en');
  });
});

describe('portal and scoping', () => {
  test('leaves no DOM element at its render site, open or closed', async () => {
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

  test('in a ThemeScope, keeps scope colors while own className and style win', async () => {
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

  test('inside a native <dialog>, creates its portal directly in the dialog without adding an id or touching body', async () => {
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
    // The <dialog> belongs to the app, so the modal gets its own portal in it.
    expect(native).not.toHaveAttribute('id');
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
});

test('Modal stories: WhatsNew names dialog with heading and ReviewOrder keeps trigger button', async () => {
  const user = userEvent.setup();
  const first = render(<WhatsNew />);
  await user.click(screen.getByRole('button', { name: 'See what is new' }));
  expect(
    await screen.findByRole('dialog', {
      name: 'Plan your route before you run',
    }),
  ).toBeInTheDocument();
  first.unmount();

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
