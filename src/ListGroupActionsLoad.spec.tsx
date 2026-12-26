import { act, fireEvent, render, screen } from '@testing-library/react';

// The menu of the row actions is loaded with `import()`. Here each test has
// a new copy of the library, and says how the load goes.
const pin = [{ id: 'pin', label: 'Pin', onSelect: () => {} }];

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

test('a load that failed is tried again', async () => {
  let isOnline = false;
  await renderList(async () => {
    if (!isOnline) {
      throw new Error('Offline');
    }
  });
  await settle();
  isOnline = true;

  rightClick('Kari');

  expect(
    await screen.findByRole('menu', { name: 'Actions Kari' }),
  ).toBeVisible();
});
