import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode, useState } from 'react';

import { Button } from './Button';
import { CommandPalette } from './CommandPalette';
import { Dialog } from './Dialog';
import { ImageLightbox } from './ImageLightbox';
import { Modal } from './Modal';

// jsdom has no `inert`. With the property, Ariakit uses it like in a browser.
beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'inert', {
    configurable: true,
    get(this: HTMLElement) {
      return this.hasAttribute('inert');
    },
    set(this: HTMLElement, value: boolean) {
      this.toggleAttribute('inert', value);
    },
  });
  // Without it, Ariakit finds nothing that can take focus.
  Element.prototype.checkVisibility = function (this: Element) {
    return !this.closest('[hidden]');
  };
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  delete (HTMLElement.prototype as { inert?: boolean }).inert;
  delete (Element.prototype as { checkVisibility?: unknown }).checkVisibility;
  delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
});

interface PageProps {
  second: (isOpen: boolean, close: () => void) => ReactNode;
  before?: boolean;
  closeBoth?: boolean;
}

function Page({ second, before = false, closeBoth = false }: PageProps) {
  const [first, setFirst] = useState(false);
  const [isOpen, setOpen] = useState(false);
  const popup = second(isOpen, () => {
    setOpen(false);
    if (closeBoth) {
      setFirst(false);
    }
  });
  return (
    <>
      {before && popup}
      <Button onClick={() => setFirst(true)}>Edit</Button>
      <Modal title="First" isOpen={first} onDismiss={() => setFirst(false)}>
        <Button onClick={() => setOpen(true)}>Open second</Button>
      </Modal>
      {!before && popup}
    </>
  );
}

const dialog: PageProps['second'] = (isOpen, close) => (
  <Dialog title="Second" isOpen={isOpen} onCancel={close} onConfirm={close} />
);

async function openBoth(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Edit' }));
  await user.click(await screen.findByRole('button', { name: 'Open second' }));
}

const first = () => screen.getByRole('dialog', { name: 'First' });

test.each<[string, PageProps['second'], RegExp]>([
  ['Dialog', dialog, /Second/],
  [
    'Modal',
    (isOpen, close) => (
      <Modal title="Second" isOpen={isOpen} onDismiss={close}>
        Text
      </Modal>
    ),
    /Second/,
  ],
  [
    'CommandPalette',
    (isOpen, close) => (
      <CommandPalette
        isOpen={isOpen}
        onDismiss={close}
        items={[{ id: 'one', label: 'One' }]}
      />
    ),
    /Commands/,
  ],
  [
    'ImageLightbox',
    (isOpen, close) => (
      <ImageLightbox
        open={isOpen}
        onClose={close}
        images={['/a.png']}
        currentImage={0}
        onImageChange={() => {}}
      />
    ),
    /Image viewer/,
  ],
])(
  'a %s beside an open Modal can be used, and gives the Modal back',
  async (_name, second, name) => {
    const user = userEvent.setup();
    render(<Page second={second} />);
    await openBoth(user);

    const popup = await screen.findByRole('dialog', { name });
    expect(popup.closest('[inert]')).toBeNull();
    await waitFor(() => expect(popup).toContainElement(focused()));
    // The Modal under it can not be used now.
    expect(
      screen.getByText('First').closest('[data-dmk-modal]')!.closest('[inert]'),
    ).not.toBeNull();

    // Escape closes only the one on top.
    await user.keyboard('{Escape}');
    await waitFor(() => expect(popup).not.toBeVisible());

    expect(first().closest('[inert]')).toBeNull();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Open second' })).toHaveFocus(),
    );
  },
);

const focused = () => document.activeElement as HTMLElement;

// Same z-index, so the last one in the page is on top.
const isSecondOnTop = () =>
  Boolean(
    screen
      .getByText('First')
      .compareDocumentPosition(screen.getByText('Second')) &
    Node.DOCUMENT_POSITION_FOLLOWING,
  );

test('a Dialog placed before the Modal opens on top of it, each time', async () => {
  const user = userEvent.setup();
  render(<Page before second={dialog} />);
  await openBoth(user);
  const second = await screen.findByRole('dialog', { name: 'Second' });

  expect(isSecondOnTop()).toBe(true);

  await user.click(within(second).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(second).not.toBeVisible());

  await user.click(screen.getByRole('button', { name: 'Open second' }));

  expect(await screen.findByRole('dialog', { name: 'Second' })).toBe(second);
  expect(second.closest('[inert]')).toBeNull();
  expect(isSecondOnTop()).toBe(true);
});

test.each([true, false])(
  'gives focus back when both close at once (Dialog before the Modal: %s)',
  async (before) => {
    const user = userEvent.setup();
    render(<Page before={before} closeBoth second={dialog} />);
    await openBoth(user);
    await user.click(await screen.findByRole('button', { name: 'Confirm' }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Edit' })).toHaveFocus(),
    );
    await waitFor(() => expect(document.querySelector('[inert]')).toBeNull());
  },
);

test('the work to open one of many modals grows evenly with their number', async () => {
  const contains = vi.spyOn(Node.prototype, 'contains');
  const countFor = async (count: number) => {
    const page = (openIndex: number) =>
      Array.from({ length: count }, (_, index) => (
        <Modal key={index} title={`Row ${index}`} isOpen={index === openIndex}>
          Text
        </Modal>
      ));
    const { rerender, unmount } = render(page(-1));
    contains.mockClear();

    rerender(page(0));
    await screen.findByRole('dialog', { name: 'Row 0' });
    const calls = contains.mock.calls.length;
    unmount();
    return calls;
  };

  try {
    const few = await countFor(10);
    const many = await countFor(40);

    expect(many).toBeLessThan(few * 6);
  } finally {
    contains.mockRestore();
  }
});
