import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';

import { ActionSheetProvider, useActionSheet } from './ActionSheet';
import { Alert } from './Alert';
import { Card } from './Card';
import { CommandPalette } from './CommandPalette';
import { DropdownMenu } from './DropdownMenu';
import { EmptyState } from './EmptyState';
import { ImageLightbox } from './ImageLightbox';
import { ListGroup, ListGroupItem } from './ListGroup';
import { LoadError } from './LoadError';
import { Picker } from './Picker';
import { SegmentedControl } from './SegmentedControl';
import { Stat } from './Stat';

function Sheet({ slot }: { slot: ReactNode }) {
  const choose = useActionSheet();
  return (
    <button
      type="button"
      onClick={() =>
        void choose({
          title: 'Sheet',
          actions: [{ id: 'a', label: 'Copy', icon: slot, description: slot }],
        })
      }
    >
      Open
    </button>
  );
}

interface Case {
  render: (slot: ReactNode) => ReactNode;
  open?: () => Promise<void>;
}

const click = (role: string) => async () => {
  await userEvent.setup().click(screen.getByRole(role));
};

const cases: Record<string, Case> = {
  Card: {
    render: (slot) => (
      <Card
        media={slot}
        eyebrow={slot}
        title={slot}
        description={slot}
        actions={slot}
      >
        Text
      </Card>
    ),
  },
  EmptyState: {
    render: (slot) => (
      <EmptyState title="Empty" icon={slot} description={slot} actions={slot} />
    ),
  },
  LoadError: {
    render: (slot) => (
      <LoadError title="Failed" description={slot} actions={slot} />
    ),
  },
  ListGroupItem: {
    render: (slot) => (
      <ListGroup>
        <ListGroupItem title="Row" start={slot} description={slot} end={slot} />
        <ListGroupItem title={slot} start={slot} description={slot} end={slot}>
          Plain
        </ListGroupItem>
      </ListGroup>
    ),
  },
  Stat: {
    render: (slot) => (
      <Stat
        label="Sales"
        value="1"
        change={slot}
        description={slot}
        chart={slot}
      />
    ),
  },
  Alert: { render: (slot) => <Alert title={slot}>Text</Alert> },
  SegmentedControl: {
    render: (slot) => (
      <SegmentedControl
        aria-label="View"
        options={[{ value: 'a', label: 'All', count: slot }]}
      />
    ),
  },
  DropdownMenu: {
    render: (slot) => (
      <DropdownMenu
        label="Menu"
        items={[{ label: 'Copy', icon: slot, action: () => {} }]}
      />
    ),
    open: click('button'),
  },
  Picker: {
    render: (slot) => (
      <Picker
        label="City"
        options={[{ value: 'a', label: 'Oslo', icon: slot, description: slot }]}
      />
    ),
    open: click('combobox'),
  },
  CommandPalette: {
    render: (slot) => (
      <CommandPalette
        isOpen
        onDismiss={() => {}}
        items={[{ id: 'a', label: 'Copy', icon: slot, description: slot }]}
      />
    ),
  },
  'CommandPalette shortcut': {
    render: (slot) => (
      <CommandPalette
        isOpen
        onDismiss={() => {}}
        items={[{ id: 'a', label: 'Copy', shortcut: slot }]}
      />
    ),
  },
  ActionSheet: {
    render: (slot) => (
      <ActionSheetProvider>
        <Sheet slot={slot} />
      </ActionSheetProvider>
    ),
    open: click('button'),
  },
  ImageLightbox: {
    render: (slot) => (
      <ImageLightbox
        open
        onClose={() => {}}
        images={[{ src: '/a.png', alt: 'A', caption: slot }]}
        currentImage={0}
        onImageChange={() => {}}
      />
    ),
  },
};

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

// The elements in the page with their own text, without the ids, which differ
// each time.
async function markup({ render: ui, open }: Case, slot: ReactNode) {
  // Ariakit updates some state after the first render.
  await act(async () => {
    render(<>{ui(slot)}</>);
  });
  await open?.();
  const elements = Array.from(
    document.body.querySelectorAll('*'),
    (element) => ({
      element: [element.localName, element.getAttribute('class')].join(' '),
      text: Array.from(element.childNodes, (node) =>
        node.nodeType === Node.TEXT_NODE ? node.textContent : '',
      ).join(''),
      isDescribed: element.hasAttribute('aria-describedby'),
    }),
  );
  // Removes the container too, which unmount() leaves in the page.
  cleanup();
  return elements;
}

// `icon={isNew && <NewIcon />}` gives `false`.
describe.each(Object.entries(cases))('%s', (_name, slotCase) => {
  test.each([[false], ['']])(
    'leaves no empty element for a slot that is %j',
    async (slot) => {
      expect(await markup(slotCase, slot)).toEqual(
        await markup(slotCase, undefined),
      );
    },
  );

  test('shows 0 in every slot', async () => {
    const zeros = async (slot: ReactNode) =>
      (await markup(slotCase, slot)).filter(({ text }) => text === '0').length;
    const slots = await zeros(<b>0</b>);

    expect(slots).toBeGreaterThan(0);
    expect(await zeros(0)).toBe(slots);
  });
});
