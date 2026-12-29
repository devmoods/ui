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

// The one under it closes, like after a save, and is opened again from the top.
test.each([true, false])(
  'a modal opened again from the one on top of it can be used (first in the page: %s)',
  async (lowerFirst) => {
    const user = userEvent.setup();
    function Pair() {
      const [lower, setLower] = useState(false);
      const [upper, setUpper] = useState(false);
      const lowerModal = (
        <Modal title="Lower" isOpen={lower} onDismiss={() => setLower(false)}>
          <Button onClick={() => setUpper(true)}>Open upper</Button>
        </Modal>
      );
      return (
        <>
          <Button onClick={() => setLower(true)}>Start</Button>
          {lowerFirst && lowerModal}
          <Modal title="Upper" isOpen={upper} onDismiss={() => setUpper(false)}>
            <Button onClick={() => setLower(false)}>Close lower</Button>
            <Button onClick={() => setLower(true)}>Open lower</Button>
          </Modal>
          {!lowerFirst && lowerModal}
        </>
      );
    }
    render(<Pair />);
    const modal = (title: string) =>
      screen.getByText(title).closest<HTMLElement>('[data-dmk-modal]')!;

    const isUsable = (title: string) => !modal(title).closest('[inert]');

    await user.click(screen.getByRole('button', { name: 'Start' }));
    await user.click(await screen.findByRole('button', { name: 'Open upper' }));
    await screen.findByRole('dialog', { name: 'Upper' });

    expect(isUsable('Upper')).toBe(true);
    expect(isUsable('Lower')).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Close lower' }));
    await waitFor(() => expect(modal('Lower')).not.toBeVisible());

    const openLower = screen.getByRole('button', { name: 'Open lower' });
    await user.click(openLower);
    await screen.findByRole('dialog', { name: 'Lower' });

    expect(isUsable('Lower')).toBe(true);
    expect(isUsable('Upper')).toBe(false);

    await user.keyboard('{Escape}');
    await waitFor(() => expect(modal('Lower')).not.toBeVisible());

    expect(isUsable('Upper')).toBe(true);

    await waitFor(() => expect(openLower).toHaveFocus());

    await user.keyboard('{Escape}');
    await waitFor(() => expect(modal('Upper')).not.toBeVisible());

    expect(document.querySelector('[inert]')).toBeNull();
  },
);

// Like `{item && <Modal isOpen />}` when the question deletes the item.
test.each(['before', 'when'])(
  'focus goes to what opened a modal that is removed %s the one on top closes',
  async (moment) => {
    const user = userEvent.setup();
    function Item() {
      const [isEditing, setEditing] = useState(false);
      const [isAsking, setAsking] = useState(false);
      return (
        <>
          <Button onClick={() => setEditing(true)}>Edit</Button>
          {isEditing && (
            <Modal title="Item" isOpen>
              <Button onClick={() => setAsking(true)}>Delete</Button>
            </Modal>
          )}
          <Modal title="Sure?" isOpen={isAsking}>
            <Button onClick={() => setEditing(false)}>Remove first</Button>
            <Button
              onClick={() => {
                setEditing(false);
                setAsking(false);
              }}
            >
              Yes
            </Button>
          </Modal>
        </>
      );
    }
    render(<Item />);

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    const question = await screen.findByRole('dialog', { name: 'Sure?' });

    if (moment === 'before') {
      await user.click(screen.getByRole('button', { name: 'Remove first' }));
    }
    await user.click(screen.getByRole('button', { name: 'Yes' }));
    await waitFor(() => expect(question).not.toBeVisible());

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Edit' })).toHaveFocus(),
    );
  },
);

// One modal instead of the other, like the steps of a sign-up. The one that
// opens knows what opened the one that closes in the same update.
test.each([
  ['before', 1],
  ['after', 1],
  ['after', 4],
  ['before', 5],
])(
  'focus goes back after a swap to a modal placed %s the first one (swaps: %s)',
  async (place, swaps) => {
    const user = userEvent.setup();
    function Steps() {
      const [step, setStep] = useState(0);
      const two = (
        <Modal title="Two" isOpen={step === 2} onDismiss={() => setStep(0)}>
          <Button onClick={() => setStep(1)}>To one</Button>
        </Modal>
      );
      return (
        <>
          <Button onClick={() => setStep(1)}>Start</Button>
          {place === 'before' && two}
          <Modal title="One" isOpen={step === 1} onDismiss={() => setStep(0)}>
            <Button onClick={() => setStep(2)}>To two</Button>
          </Modal>
          {place === 'after' && two}
        </>
      );
    }
    render(<Steps />);

    await user.click(screen.getByRole('button', { name: 'Start' }));
    for (let swap = 0; swap < swaps; swap++) {
      const name = swap % 2 === 0 ? 'To two' : 'To one';
      await user.click(await screen.findByRole('button', { name }));
    }
    const last = await screen.findByRole('dialog', {
      name: swaps % 2 === 0 ? 'One' : 'Two',
    });
    await waitFor(() => expect(last).toContainElement(focused()));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(last).not.toBeVisible());

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Start' })).toHaveFocus(),
    );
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

    // Only the work to open the first one.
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
