// The rules every popup follows, checked the same way for all of them:
// Escape closes only the top one, focus goes back to where it was, it shows
// above a native <dialog> or [popover] it is opened from, and it keeps the
// theme and language of the place it is opened from.
//
// Each popup is opened from an element named "Open": its button or field.
import { act, render, screen, waitFor } from '@testing-library/react';
import { type UserEvent, userEvent } from '@testing-library/user-event';
import {
  type ComponentType,
  type ReactElement,
  type ReactNode,
  useState,
} from 'react';
import { onTestFinished } from 'vitest';

import {
  type ActionSheetOptions,
  ActionSheetProvider,
  useActionSheet,
} from './ActionSheet';
import { Combobox } from './Combobox';
import { CommandPalette } from './CommandPalette';
import { ConfirmProvider, useConfirm } from './Confirm';
import { DatePicker } from './DatePicker';
import { DateRangePicker } from './DateRangePicker';
import { DateTimePicker } from './DateTimePicker';
import { Dialog } from './Dialog';
import { DropdownMenu } from './DropdownMenu';
import { ImageLightbox } from './ImageLightbox';
import { LinkOverlay } from './LinkOverlay';
import { ListGroup, ListGroupItem } from './ListGroup';
import { MobileNavigationStack } from './MobileNavigationStack';
import { Modal } from './Modal';
import { Picker } from './Picker';
import { Popover } from './Popover';
import { PromptProvider, usePrompt } from './Prompt';
import {
  ResponsiveSidebarAppHeader,
  ResponsiveSidebarAppLayout,
} from './ResponsiveSidebarApp';
import { mockBack } from './testCloseWatcher';
import { watchDialogEscape } from './testDialogEscape';
import { createTheme } from './theme';
import { ThemeScope } from './ThemeScope';
import { TimePicker } from './TimePicker';
import { ToastProvider, useToast } from './Toast';
import { Tooltip } from './Tooltip';

interface Overlay {
  name: string;
  /** Covers the page and takes Android Back while open. */
  modal?: boolean;
  render: () => ReactElement;
  /** Opens it like a user, and gives the popup. */
  open: (user: UserEvent) => Promise<HTMLElement>;
  /** Whether it is open. */
  isOpen: () => boolean;
  /** A provider at the root of the app, around everything else. */
  wrapper?: ComponentType<{ children: ReactNode }>;
  /** Escape presses after it closes that the field itself uses. */
  fieldEscapes?: number;
  /** The element that opens it, when it is not named "Open". */
  trigger?: () => HTMLElement;
}

const trigger = () =>
  screen.queryByRole('button', { name: 'Open' }) ??
  screen.getByLabelText('Open');

// The popups with the role, not the <dialog> or [popover] around them.
const popups = (role: string, name?: string) =>
  screen
    .queryAllByRole(role, { name })
    .filter((element) => !element.closest('[hidden]') && !element.dataset.host);

const visible = (role: string, name?: string) => popups(role, name).length > 0;

const findPopup = (role: string, name?: string) =>
  waitFor(() => {
    const [popup] = popups(role, name);

    expect(popup).toBeDefined();

    return popup;
  });

function WithButton({
  children,
}: {
  children: (open: boolean, close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {children(open, () => setOpen(false))}
    </>
  );
}

function AskButton() {
  const confirm = useConfirm();
  return (
    <button type="button" onClick={() => confirm({ title: 'Overlay' })}>
      Open
    </button>
  );
}

function PromptButton() {
  const prompt = usePrompt();
  return (
    <button type="button" onClick={() => prompt({ title: 'Overlay' })}>
      Open
    </button>
  );
}

function ChooseButton({
  appearance,
}: {
  appearance?: ActionSheetOptions['appearance'];
}) {
  const choose = useActionSheet();
  return (
    <button
      type="button"
      onClick={() =>
        choose({
          title: 'Overlay',
          appearance,
          actions: [{ id: 'edit', label: 'Edit' }],
        })
      }
    >
      Open
    </button>
  );
}

function ControlledCombobox() {
  const [value, setValue] = useState('');
  return (
    <Combobox
      label="Open"
      suggestions={['Apple', 'Apricot']}
      value={value}
      onChange={setValue}
    />
  );
}

// A screen 400px wide.
const phoneMatchMedia = (query: string) => {
  const minWidth = Number(/min-width: (\d+)/.exec(query)?.[1] ?? Infinity);
  return {
    matches: 400 >= minWidth,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  } as unknown as MediaQueryList;
};

// A phone for the rest of the test.
function onPhone() {
  const original = window.matchMedia;
  if (original === phoneMatchMedia) {
    return;
  }
  window.matchMedia = phoneMatchMedia;
  onTestFinished(() => {
    window.matchMedia = original;
  });
}

const overlays: Overlay[] = [
  {
    name: 'Modal',
    modal: true,
    render: () => (
      <WithButton>
        {(open, close) => (
          <Modal isOpen={open} onDismiss={close} title="Overlay">
            <p>Content</p>
          </Modal>
        )}
      </WithButton>
    ),
    open: async (user) => {
      await user.click(trigger());
      return findPopup('dialog', 'Overlay');
    },
    isOpen: () => visible('dialog', 'Overlay'),
  },
  ...(['right', 'bottom'] as const).map((placement): Overlay => ({
    name: placement === 'right' ? 'Modal drawer' : 'Modal sheet',
    modal: true,
    render: () => (
      <WithButton>
        {(open, close) => (
          <Modal
            isOpen={open}
            onDismiss={close}
            title="Overlay"
            placement={placement}
          >
            <p>Content</p>
          </Modal>
        )}
      </WithButton>
    ),
    open: async (user) => {
      await user.click(trigger());
      return findPopup('dialog', 'Overlay');
    },
    isOpen: () => visible('dialog', 'Overlay'),
  })),
  {
    name: 'CommandPalette',
    modal: true,
    render: () => (
      <WithButton>
        {(open, close) => (
          <CommandPalette
            aria-label="Overlay"
            isOpen={open}
            onDismiss={close}
            items={[{ id: 'home', label: 'Home' }]}
          />
        )}
      </WithButton>
    ),
    open: async (user) => {
      await user.click(trigger());
      return findPopup('dialog', 'Overlay');
    },
    isOpen: () => visible('dialog', 'Overlay'),
  },
  {
    name: 'Dialog',
    modal: true,
    render: () => (
      <WithButton>
        {(open, close) => (
          <Dialog isOpen={open} onCancel={close} title="Overlay">
            Sure?
          </Dialog>
        )}
      </WithButton>
    ),
    open: async (user) => {
      await user.click(trigger());
      return findPopup('dialog', 'Overlay');
    },
    isOpen: () => visible('dialog', 'Overlay'),
  },
  {
    name: 'ImageLightbox',
    modal: true,
    render: () => (
      <WithButton>
        {(open, close) => (
          <ImageLightbox
            open={open}
            onClose={close}
            images={['/a.jpg', '/b.jpg']}
            currentImage={0}
            onImageChange={() => {}}
          />
        )}
      </WithButton>
    ),
    open: async (user) => {
      await user.click(trigger());
      return findPopup('dialog', 'Image viewer');
    },
    isOpen: () => visible('dialog', 'Image viewer'),
  },
  {
    name: 'Confirm',
    modal: true,
    render: () => <AskButton />,
    wrapper: ConfirmProvider,
    open: async (user) => {
      await user.click(trigger());
      return findPopup('dialog', 'Overlay');
    },
    isOpen: () => visible('dialog', 'Overlay'),
  },
  {
    name: 'Prompt',
    modal: true,
    render: () => <PromptButton />,
    wrapper: PromptProvider,
    open: async (user) => {
      await user.click(trigger());
      return findPopup('dialog', 'Overlay');
    },
    isOpen: () => visible('dialog', 'Overlay'),
  },
  {
    name: 'ActionSheet',
    modal: true,
    render: () => <ChooseButton />,
    wrapper: ActionSheetProvider,
    open: async (user) => {
      await user.click(trigger());
      return findPopup('dialog', 'Overlay');
    },
    isOpen: () => visible('dialog', 'Overlay'),
  },
  {
    // A popover by its button on larger screens, like the tests run.
    name: 'ActionSheet grouped',
    modal: true,
    render: () => <ChooseButton appearance="grouped" />,
    wrapper: ActionSheetProvider,
    open: async (user) => {
      await user.click(trigger());
      return findPopup('dialog', 'Overlay');
    },
    isOpen: () => visible('dialog', 'Overlay'),
  },
  {
    name: 'Popover',
    render: () => (
      <Popover title="Overlay" content="Content">
        <button type="button">Open</button>
      </Popover>
    ),
    open: async (user) => {
      await user.click(trigger());
      return findPopup('dialog', 'Overlay');
    },
    isOpen: () => visible('dialog', 'Overlay'),
  },
  {
    name: 'DropdownMenu',
    render: () => (
      <DropdownMenu
        label="Open"
        items={[{ label: 'Edit', action: () => {} }]}
      />
    ),
    open: async (user) => {
      await user.click(trigger());
      return screen.findByRole('menu');
    },
    isOpen: () => visible('menu'),
  },
  {
    name: 'ListGroupItem actions',
    render: () => (
      <ListGroup>
        <ListGroupItem
          title="Kari"
          actions={[{ id: 'edit', label: 'Edit', onSelect: () => {} }]}
        />
      </ListGroup>
    ),
    trigger: () => screen.getByRole('button', { name: 'Actions Kari' }),
    open: async (user) => {
      await user.click(screen.getByRole('button', { name: 'Actions Kari' }));
      return screen.findByRole('menu');
    },
    isOpen: () => visible('menu'),
  },
  {
    // From a link in the row, which gets focus back.
    name: 'ListGroupItem right click',
    render: () => (
      <ListGroup>
        <ListGroupItem
          title={<LinkOverlay as="button">Open</LinkOverlay>}
          actions={[{ id: 'edit', label: 'Edit', onSelect: () => {} }]}
        />
      </ListGroup>
    ),
    trigger: () => screen.getByRole('button', { name: 'Open' }),
    open: async (user) => {
      act(() => screen.getByRole('button', { name: 'Open' }).focus());
      await user.pointer({
        keys: '[MouseRight]',
        target: screen.getByRole('button', { name: 'Open' }),
      });
      return screen.findByRole('menu');
    },
    isOpen: () => visible('menu'),
  },
  {
    name: 'Tooltip',
    render: () => (
      <Tooltip title="Overlay">
        <button type="button">Open</button>
      </Tooltip>
    ),
    open: async (user) => {
      // Shown when the button gets focus from the keyboard.
      await user.tab();
      return screen.findByRole('tooltip', {}, { timeout: 2000 });
    },
    isOpen: () => visible('tooltip'),
  },
  {
    name: 'DatePicker',
    render: () => (
      <DatePicker
        label="Open"
        value={new Date(2026, 9, 17)}
        onChange={() => {}}
      />
    ),
    open: async (user) => {
      await user.click(trigger());
      return findPopup('dialog');
    },
    isOpen: () => visible('dialog'),
  },
  {
    name: 'DateRangePicker',
    render: () => (
      <DateRangePicker
        label="Open"
        value={{ start: new Date(2026, 9, 17), end: new Date(2026, 9, 20) }}
        onChange={() => {}}
      />
    ),
    open: async (user) => {
      await user.click(trigger());
      return findPopup('dialog');
    },
    isOpen: () => visible('dialog'),
  },
  {
    name: 'TimePicker',
    render: () => <TimePicker label="Open" value="10:00" onChange={() => {}} />,
    open: async (user) => {
      await user.click(trigger());
      return findPopup('dialog');
    },
    isOpen: () => visible('dialog'),
  },
  ...['Date', 'Time'].map((part): Overlay => ({
    name: `DateTimePicker ${part}`,
    render: () => (
      <DateTimePicker
        label="Meeting"
        value={new Date(2026, 9, 17, 10, 0)}
        onChange={() => {}}
      />
    ),
    trigger: () => screen.getByRole('combobox', { name: part }),
    open: async (user) => {
      await user.click(screen.getByRole('combobox', { name: part }));
      return findPopup('dialog');
    },
    isOpen: () => visible('dialog'),
  })),
  ...[false, true].map((sheet): Overlay => ({
    name: sheet ? 'Picker sheet' : 'Picker',
    modal: sheet,
    render: () => (
      <Picker
        label="Open"
        sheet={sheet}
        options={[
          { value: 'apple', label: 'Apple' },
          { value: 'banana', label: 'Banana' },
        ]}
      />
    ),
    open: async (user) => {
      await user.click(trigger());
      return (await screen.findByRole('listbox')).closest<HTMLElement>(
        '[data-dialog]',
      )!;
    },
    isOpen: () => visible('listbox'),
  })),
  {
    name: 'Combobox',
    render: () => <ControlledCombobox />,
    open: async (user) => {
      await user.click(trigger());
      await user.keyboard('Ap');
      return screen.findByRole('listbox');
    },
    isOpen: () => visible('listbox'),
    // The second Escape clears the typed text.
    fieldEscapes: 1,
  },
  {
    // The menu that slides in on phones.
    name: 'ResponsiveSidebarAppLayout',
    modal: true,
    render: () => (
      onPhone(),
      (
        <ResponsiveSidebarAppLayout
          header={
            <ResponsiveSidebarAppHeader logo="Logo">
              {null}
            </ResponsiveSidebarAppHeader>
          }
          sidebar={<a href="#home">Home</a>}
        >
          Content
        </ResponsiveSidebarAppLayout>
      )
    ),
    trigger: () => screen.getAllByRole('button', { name: 'Menu' })[0],
    open: async (user) => {
      await user.click(screen.getAllByRole('button', { name: 'Menu' })[0]);
      return findPopup('dialog', 'Menu');
    },
    isOpen: () => document.querySelector('aside')?.dataset.open === 'true',
  },
];

// jsdom has no layout. Ariakit only moves focus to elements that take up
// room on the screen.
beforeAll(async () => {
  // A list with actions loads its menu when it shows.
  await import('./ListGroupMenu');
  Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(
    () => [new DOMRect(0, 0, 100, 20)] as unknown as DOMRectList,
  );
});

// The value of a CSS variable in the content of the popup: on its first
// element, or the closest parent that sets it.
const variable = (popup: HTMLElement, name: string) => {
  let content = popup;

  while (content.firstElementChild instanceof HTMLElement) {
    content = content.firstElementChild;
  }
  for (
    let node: HTMLElement | null = content;
    node;
    node = node.parentElement
  ) {
    const value = node.style.getPropertyValue(name);
    if (value) {
      return value;
    }
  }
  return '';
};

test('every popup is checked', () => {
  expect(overlays.map((overlay) => overlay.name)).toEqual([
    'Modal',
    'Modal drawer',
    'Modal sheet',
    'CommandPalette',
    'Dialog',
    'ImageLightbox',
    'Confirm',
    'Prompt',
    'ActionSheet',
    'ActionSheet grouped',
    'Popover',
    'DropdownMenu',
    'ListGroupItem actions',
    'ListGroupItem right click',
    'Tooltip',
    'DatePicker',
    'DateRangePicker',
    'TimePicker',
    'DateTimePicker Date',
    'DateTimePicker Time',
    'Picker',
    'Picker sheet',
    'Combobox',
    'ResponsiveSidebarAppLayout',
  ]);
});

describe.each(overlays)('$name', (overlay) => {
  test('stops interacting when its view is covered', async () => {
    const user = userEvent.setup();
    const back = mockBack();
    const Provider = overlay.wrapper;
    const view = {
      key: 'home',
      content: Provider ? (
        <Provider>{overlay.render()}</Provider>
      ) : (
        overlay.render()
      ),
    };
    const next = {
      key: 'next',
      content: <button type="button">Continue</button>,
    };
    function App() {
      const [covered, setCovered] = useState(false);
      return (
        <MobileNavigationStack
          views={covered ? [view, next] : [view]}
          onBack={() => setCovered(false)}
          onKeyDownCapture={(e) => {
            if (e.key === 'F2') {
              setCovered(true);
            }
          }}
        />
      );
    }
    render(<App />);
    if (overlay.name === 'Tooltip') {
      await user.tab(); // The scrollable view precedes the trigger.
    }
    await overlay.open(user);

    expect(overlay.isOpen()).toBe(true);
    expect(back.active.size).toBe(overlay.modal ? 1 : 0);

    await user.keyboard('{F2}');
    await waitFor(() => expect(overlay.isOpen()).toBe(false));
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(screen.getByRole('button', { name: 'Continue' })).toHaveFocus();
    expect(back.active.size).toBe(0);
  });

  if (overlay.modal) {
    test('Android Back closes it and restores focus', async () => {
      const user = userEvent.setup();
      const back = mockBack();
      render(overlay.render(), { wrapper: overlay.wrapper });

      expect(back.active.size).toBe(0);

      await overlay.open(user);

      expect(overlay.isOpen()).toBe(true);

      back.press();

      await waitFor(() => expect(overlay.isOpen()).toBe(false));
      await waitFor(() => expect((overlay.trigger ?? trigger)()).toHaveFocus());

      expect(back.active.size).toBe(0);
    });
  }

  test('Escape closes it, and focus goes back to where it was', async () => {
    const user = userEvent.setup();
    render(overlay.render(), { wrapper: overlay.wrapper });
    await overlay.open(user);

    expect(overlay.isOpen()).toBe(true);

    await user.keyboard('{Escape}');

    await waitFor(() => expect(overlay.isOpen()).toBe(false));
    await waitFor(() => expect((overlay.trigger ?? trigger)()).toHaveFocus());
  });

  test('inside a native <dialog>, it goes into the dialog, and Escape closes only it', async () => {
    const user = userEvent.setup();
    render(
      <dialog open data-testid="native" data-host>
        {overlay.render()}
      </dialog>,
      { wrapper: overlay.wrapper },
    );
    const native = watchDialogEscape(screen.getByTestId('native'));

    // A modal <dialog> is in the top layer, above the body, and makes the
    // rest of the page inert.
    const popup = await overlay.open(user);

    expect(screen.getByTestId('native')).toContainElement(popup);
    expect(popup.closest('[inert]')).toBeNull();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(overlay.isOpen()).toBe(false));
    // Wait for the dialog's cancel, which comes after the key press.
    await act(() => new Promise((resolve) => setTimeout(resolve)));

    expect(native.closed).toEqual([false]);

    const fieldEscapes = Array<boolean>(overlay.fieldEscapes ?? 0).fill(false);

    for (let i = 0; i < fieldEscapes.length; i++) {
      await user.keyboard('{Escape}');
    }
    await act(() => new Promise((resolve) => setTimeout(resolve)));

    expect(native.closed).toEqual([false, ...fieldEscapes]);

    // With it closed, Escape closes the <dialog>.
    await user.keyboard('{Escape}');
    await act(() => new Promise((resolve) => setTimeout(resolve)));

    expect(native.closed).toEqual([false, ...fieldEscapes, true]);
  });

  test('inside a [popover], it goes into the popover', async () => {
    const user = userEvent.setup();
    render(
      // jsdom can not show a popover, so it is shown with CSS.
      <div popover="manual" data-testid="host" style={{ display: 'block' }}>
        {overlay.render()}
      </div>,
      { wrapper: overlay.wrapper },
    );
    const popup = await overlay.open(user);

    expect(screen.getByTestId('host')).toContainElement(popup);
  });

  test('keeps the theme and language of the place it is opened from', async () => {
    const user = userEvent.setup();
    render(
      <div lang="nb">
        <ThemeScope theme={createTheme({ colors: { surface: '#06131c' } })}>
          {overlay.render()}
        </ThemeScope>
      </div>,
      { wrapper: overlay.wrapper },
    );
    const popup = await overlay.open(user);

    expect(popup.closest('[lang]')).toHaveAttribute('lang', 'nb');
    expect(variable(popup, '--colors-surface')).toBe('#06131c');
  });

  test('follows a new language of the page while it is open', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<div lang="en">{overlay.render()}</div>, {
      wrapper: overlay.wrapper,
    });
    const popup = await overlay.open(user);

    expect(popup.closest('[lang]')).toHaveAttribute('lang', 'en');

    // React sets the new lang after the popup rendered, so the popup must
    // look again after that.
    rerender(<div lang="nb">{overlay.render()}</div>);

    expect(overlay.isOpen()).toBe(true);
    expect(popup.closest('[lang]')).toHaveAttribute('lang', 'nb');
  });
});

// A toast shown while a modal popup is open, for example an error or
// "Saved" with Undo, must be usable: not inert, read by screen readers,
// and a click on it does not close the popup.
const modalOverlays = [
  'Modal',
  'Modal drawer',
  'Modal sheet',
  'Picker sheet',
  'ResponsiveSidebarAppLayout',
  'CommandPalette',
  'Dialog',
  'ImageLightbox',
  'Confirm',
  'Prompt',
  'ActionSheet',
  'ActionSheet grouped',
];

describe.each(
  overlays.filter((overlay) => modalOverlays.includes(overlay.name)),
)('$name with a toast', (overlay) => {
  test('a toast shown while it is open can be used', async () => {
    const user = userEvent.setup();
    const undo = vi.fn();
    let showToast = () => {};

    function Toaster() {
      const toast = useToast();
      showToast = () =>
        toast({
          title: 'Saved',
          description: 'The file is saved.',
          duration: Infinity,
          action: { label: 'Undo', onClick: undo },
        });
      return null;
    }
    const Wrapper = overlay.wrapper ?? (({ children }) => children);
    render(
      <ToastProvider>
        <Wrapper>
          <Toaster />
          {overlay.render()}
        </Wrapper>
      </ToastProvider>,
    );
    await overlay.open(user);
    act(() => showToast());

    // Not hidden from screen readers.
    const button = await screen.findByRole('button', { name: 'Undo' });

    expect(button.closest('[inert], [aria-hidden="true"]')).toBeNull();
    expect(button.closest('[aria-live]')).toHaveTextContent('Saved');

    await user.click(button);

    expect(undo).toHaveBeenCalledTimes(1);
    expect(overlay.isOpen()).toBe(true);
  });
});

test('the mobile sidebar blocks outside controls and keeps nested toasts available', async () => {
  onPhone();
  const user = userEvent.setup();
  const undo = vi.fn();
  function Content() {
    const toast = useToast();
    return (
      <button
        type="button"
        onClick={() =>
          toast({
            title: 'Saved',
            duration: Infinity,
            action: { label: 'Undo', onClick: undo },
          })
        }
      >
        Save
      </button>
    );
  }
  render(
    <>
      <ResponsiveSidebarAppLayout
        header={
          <ResponsiveSidebarAppHeader logo="Shop">
            {null}
          </ResponsiveSidebarAppHeader>
        }
        sidebar={<a href="#home">Home</a>}
      >
        <ToastProvider>
          <Content />
        </ToastProvider>
      </ResponsiveSidebarAppLayout>
      <button type="button">Outside</button>
    </>,
  );
  const outside = screen.getByText('Outside');
  await user.click(screen.getByText('Save'));
  const opener = screen.getAllByRole('button', { name: 'Menu' })[0];
  await user.click(opener);
  const blocked = '[inert], [aria-hidden="true"]';

  expect(outside.closest(blocked)).not.toBeNull();
  expect(screen.getByText('Save').closest(blocked)).not.toBeNull();

  const button = screen.getByRole('button', { name: 'Undo' });

  expect(button.closest(blocked)).toBeNull();

  await user.click(button);

  expect(undo).toHaveBeenCalledOnce();

  await user.click(screen.getAllByRole('button', { name: 'Menu' }).at(-1)!);
  await waitFor(() => expect(outside.closest(blocked)).toBeNull());
});
