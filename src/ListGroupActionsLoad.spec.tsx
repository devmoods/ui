import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

/** A network that answers when the test says so. */
function slowNetwork() {
  let resolve = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise<void>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return {
    load: () => promise,
    arrive: () => resolve(),
    fail: () => reject(new Error('Offline')),
  };
}

const offline = async () => {
  throw new Error('Offline');
};

/** Until the list knows how the load went, and React has rendered that. */
const loadEnds = () =>
  act(async () => {
    await import('./ListGroupMenu').catch(() => {});
    await new Promise((resolve) => setTimeout(resolve));
  });

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  vi.doUnmock('./ListGroupMenu');
});

test('one load for all rows', async () => {
  const load = await renderList(async () => {});

  await loadEnds();

  expect(load).toHaveBeenCalledTimes(1);
});

test('no load for a list without actions', async () => {
  const load = await renderList(async () => {}, []);

  // Another file, asked for later, is here.
  vi.doMock('./listGroupAppearance', (importOriginal) => importOriginal());
  await import('./listGroupAppearance');

  expect(load).not.toHaveBeenCalled();
});

test('a menu that is slow to load opens when it is here', async () => {
  const { load, arrive } = slowNetwork();
  await renderList(load);

  expect(rightClick('Kari')).toBe(false);
  expect(screen.queryByRole('menu')).toBeNull();

  arrive();
  await loadEnds();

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
  await loadEnds();

  expect(screen.queryByRole('menu')).toBeNull();
});

describe('without the menu', () => {
  const read: ListGroupItemAction = {
    id: 'read',
    label: 'Read',
    disabled: true,
    onSelect: () => {},
  };

  test('the keyboard gets the buttons of a swipe', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    await renderList(offline, [read, { id: 'pin', label: 'Pin', onSelect }]);
    await loadEnds();
    const button = screen.getByRole('button', { name: 'Actions Kari' });
    act(() => button.focus());

    await user.keyboard('{Enter}');

    // The first one that can be chosen.
    const pinButton = await screen.findByRole('button', { name: 'Pin' });
    await waitFor(() => expect(pinButton).toHaveFocus());

    await user.keyboard('{Enter}');

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Pin' })).toBeNull();
    expect(button).toHaveFocus();
  });

  test('a right click shows them, and leaves focus where it is', async () => {
    await renderList(offline);
    await loadEnds();
    const button = screen.getByRole('button', { name: 'Actions Kari' });
    act(() => button.focus());

    rightClick('Ola');

    expect(await screen.findByRole('button', { name: 'Pin' })).toBeVisible();
    expect(button).toHaveFocus();
  });

  test('the next try loads it', async () => {
    let isOnline = false;
    await renderList(() => (isOnline ? Promise.resolve() : offline()));
    await loadEnds();

    isOnline = true;
    rightClick('Kari');

    expect(
      await screen.findByRole('menu', { name: 'Actions Kari' }),
    ).toBeVisible();
  });

  test('no buttons show for a row that is gone', async () => {
    const { load, fail } = slowNetwork();
    await renderList(load);
    rightClick('Kari');

    cleanup();
    fail();
    await loadEnds();

    expect(document.querySelector('[data-swipe-row="open"]')).toBeNull();
  });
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
