import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { renderToString } from 'react-dom/server';

import { type ListGroupItemAction } from './ListGroup';

// The menu of the row actions is loaded with `import()`. Here each test has
// a new copy of the library, and says how the load goes.
// Loading that takes a while on a busy machine.
vi.setConfig({ testTimeout: 20_000 });

const pin: ListGroupItemAction[] = [
  { id: 'pin', label: 'Pin', onSelect: () => {} },
];

/** `load` stands for the network. */
async function renderList(load: () => Promise<void>, actions = pin) {
  const onLoad = vi.fn(load);
  vi.resetModules();
  vi.doMock('./ListGroupMenu', async (importOriginal) => {
    await onLoad();
    return importOriginal();
  });
  const { ListGroup, ListGroupItem } = await import('./ListGroup');

  render(
    <ListGroup>
      <ListGroupItem title="Kari" actions={actions} />
      <ListGroupItem title="Ola" actions={actions} />
    </ListGroup>,
  );
  return onLoad;
}

const rightClick = (name: string) =>
  fireEvent.contextMenu(screen.getByText(name), { clientX: 9, clientY: 9 });

function slowNetwork() {
  let arrive = () => {};
  const arrived = new Promise<void>((resolve) => {
    arrive = resolve;
  });
  return { load: () => arrived, arrive };
}

const settle = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 300)));

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  vi.doUnmock('./ListGroupMenu');
});

test('one load for all rows, and none for a list without actions', async () => {
  const none = await renderList(async () => {}, []);
  await settle();

  expect(none).not.toHaveBeenCalled();

  const load = await renderList(async () => {});
  await waitFor(() => expect(load).toHaveBeenCalled(), { timeout: 10_000 });
  await settle();

  expect(load).toHaveBeenCalledTimes(1);
});

test('a menu that is slow to load opens when it is here', async () => {
  const { load, arrive } = slowNetwork();
  await renderList(load);

  expect(rightClick('Kari')).toBe(false);
  await settle();

  expect(screen.queryByRole('menu')).toBeNull();

  arrive();

  expect(
    await screen.findByRole('menu', { name: 'Actions Kari' }),
  ).toBeVisible();
});

test('it does not open late when the user does something else', async () => {
  const { load, arrive } = slowNetwork();
  await renderList(load);
  rightClick('Kari');

  fireEvent.pointerDown(document.body);
  arrive();
  await settle();

  expect(screen.queryByRole('menu')).toBeNull();

  rightClick('Ola');

  expect(
    await screen.findByRole('menu', { name: 'Actions Ola' }),
  ).toBeVisible();
});

test('without the menu, the buttons of a swipe show, and the next try loads it', async () => {
  let isOnline = false;
  const onSelect = vi.fn();
  await renderList(async () => {
    if (!isOnline) {
      throw new Error('Offline');
    }
  }, [
    { id: 'read', label: 'Read', onSelect: () => {}, disabled: true },
    { id: 'pin', label: 'Pin', onSelect },
  ]);
  await settle();
  const button = screen.getByRole('button', { name: 'Actions Kari' });

  // From the keyboard, focus goes to the first one that can be chosen.
  act(() => button.focus());
  fireEvent.click(button);

  const pinButton = await screen.findByRole('button', { name: 'Pin' });
  await waitFor(() => expect(pinButton).toHaveFocus());

  fireEvent.click(pinButton);

  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('button', { name: 'Pin' })).toBeNull();
  expect(button).toHaveFocus();

  // A right click leaves focus where it is.
  rightClick('Ola');

  expect(await screen.findByRole('button', { name: 'Pin' })).toBeVisible();
  expect(button).toHaveFocus();

  isOnline = true;
  rightClick('Kari');

  expect(
    await screen.findByRole('menu', { name: 'Actions Kari' }),
  ).toBeVisible();
});

test('a failed load does not show buttons for a row that is gone', async () => {
  let fail = () => {};
  const failed = new Promise<void>((_, reject) => {
    fail = () => reject(new Error('Offline'));
  });
  await renderList(() => failed);
  rightClick('Kari');

  cleanup();
  fail();
  await settle();

  expect(document.querySelector('[data-swipe-row="open"]')).toBeNull();
});

test('the server renders the button of the menu', async () => {
  await renderList(async () => {});
  cleanup();
  const { ListGroup, ListGroupItem } = await import('./ListGroup');

  const html = renderToString(
    <ListGroup>
      <ListGroupItem title="Kari" actions={pin} />
    </ListGroup>,
  );

  expect(html).toContain('aria-haspopup="menu"');
  expect(html).not.toContain('Pin');
});
