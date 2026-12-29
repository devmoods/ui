import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';

import { guides } from '.';

import { InviteForm } from './examples/InviteForm';
import { Orders, type Order } from './examples/Orders';
import {
  clearProducts,
  ProductPage,
  type Product,
} from './examples/ProductPage';
import { ProjectActions } from './examples/ProjectActions';
import { GuidePage } from './GuidePage';

import { ConfirmProvider } from '../../Confirm';
import { ToastProvider } from '../../Toast';
import { createStoryLoader, type StoryLoader } from '../storyLoader';

const componentPaths = Object.keys(
  import.meta.glob('/src/**/*.stories.tsx'),
).map(
  (file) => `/components/${file.split('/').pop()!.replace('.stories.tsx', '')}`,
);

function renderGuide(slug: string, loader: StoryLoader = createStoryLoader()) {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[`/guides/${slug}`]}>
        <Routes>
          <Route
            path="/guides/:guide"
            element={<GuidePage loader={loader} suspend={false} />}
          />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

// The first import of a guide is transformed by Vite, which is slow on a
// busy machine.
vi.setConfig({ testTimeout: 20_000 });

function findTitle(name: string) {
  return screen.findByRole('heading', { level: 1, name }, { timeout: 15_000 });
}

beforeEach(() => {
  window.scrollTo = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
  // jsdom has no layout, and Ariakit only moves focus to what is visible.
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    {},
  ] as unknown as DOMRectList);
});

afterEach(() => {
  vi.restoreAllMocks();
});

test('no guide has the name of a component', () => {
  const names = componentPaths.map((path) => path.split('/').pop());

  expect(guides.filter(({ title }) => names.includes(title))).toEqual([]);
});

describe.each(guides)('$title', ({ slug, title }) => {
  test('opens, and all its links go to pages that exist', async () => {
    const { container } = renderGuide(slug);

    expect(await findTitle(title)).toBeVisible();
    expect(document.title).toBe(`${title} · @devmoods/ui`);

    const pages = [
      '/',
      ...componentPaths,
      ...guides.map((guide) => `/guides/${guide.slug}`),
    ];
    const paths = Array.from(
      container.querySelectorAll('a[href^="/"]'),
      (link) => link.getAttribute('href')!,
    );

    expect(paths).not.toHaveLength(0);
    expect(paths.filter((path) => !pages.includes(path))).toEqual([]);
  });

  test('shows code an app can use, and names every control', async () => {
    const { container } = renderGuide(slug);
    await findTitle(title);
    const code = Array.from(
      container.querySelectorAll('pre'),
      (pre) => pre.textContent,
    );

    expect(code).not.toHaveLength(0);
    expect(code.filter((text) => text.includes("'../"))).toEqual([]);

    const controls = [
      ...screen.queryAllByRole('button'),
      ...screen.queryAllByRole('textbox'),
      ...screen.queryAllByRole('combobox'),
      ...screen.queryAllByRole('radio'),
      ...screen.queryAllByRole('switch'),
    ];

    expect(controls).not.toHaveLength(0);

    for (const control of controls) {
      expect(control).toHaveAccessibleName();
    }
  });
});

test('the last guide has no next guide', async () => {
  const last = guides.at(-1)!;
  renderGuide(last.slug);
  await findTitle(last.title);

  const more = within(screen.getByRole('navigation', { name: 'More guides' }));

  expect(more.getAllByRole('link')).toHaveLength(1);
  expect(more.getByRole('link', { name: /^Previous/ })).toBeVisible();
});

test('an unknown guide says so and links to Home', () => {
  renderGuide('does-not-exist');

  expect(screen.getByRole('alert')).toHaveTextContent('Unknown guide');
  expect(screen.getByRole('link', { name: 'Back to Home' })).toHaveAttribute(
    'href',
    '/',
  );
});

test('a guide that can not be downloaded says so and can be reloaded', async () => {
  const loader = createStoryLoader();
  const fail = () => Promise.reject(new Error('Network error'));
  renderGuide('forms', {
    ...loader,
    get: (_load, ...rest) => loader.get(fail, ...rest),
    peek: (_load, attemptKey) => loader.peek(fail, attemptKey),
  });

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not load Building forms',
  );
  expect(screen.getByRole('button', { name: 'Reload page' })).toBeVisible();
});

test('the theme maker writes the chosen values in the code', async () => {
  const user = userEvent.setup();
  const { container } = renderGuide('theming');
  await findTitle('Making a theme');
  const code = container.querySelector('pre')!;

  expect(code).toHaveTextContent("primary: '#7c3aed'");

  await user.click(screen.getByText('Teal'));
  await user.click(screen.getByText('Square'));

  expect(code).toHaveTextContent("primary: '#0f766e'");
  expect(code).toHaveTextContent("formsBorderRadius: '0px'");
});

test('the forms guide tells about our schema forms library', async () => {
  renderGuide('forms');
  await findTitle('Building forms');

  expect(screen.getByRole('link', { name: '@devmoods/forms' })).toHaveAttribute(
    'href',
    'https://www.npmjs.com/package/@devmoods/forms',
  );
  expect(
    screen.getByText('pnpm add @devmoods/forms @devmoods/forms-ui'),
  ).toBeVisible();
});

describe('the invite form', () => {
  async function invite(email: string, sendInvite: () => Promise<void>) {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <InviteForm members={['kari@example.com']} sendInvite={sendInvite} />
      </ToastProvider>,
    );
    const field = screen.getByLabelText('Email');
    await user.type(field, email);
    await user.click(screen.getByRole('button', { name: 'Send invite' }));
    return { user, field };
  }

  test('does not invite a member, and the error goes away on typing', async () => {
    const sendInvite = vi.fn(() => Promise.resolve());
    const { user, field } = await invite('kari@example.com', sendInvite);

    expect(field).toHaveAccessibleDescription(/is already a member/);
    expect(sendInvite).not.toHaveBeenCalled();

    await user.type(field, 'x');

    expect(field).not.toHaveAccessibleDescription(/is already a member/);
  });

  test('keeps the text when the server fails', async () => {
    const { field } = await invite('ola@example.com', () =>
      Promise.reject(new Error('Down')),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not send the invite',
    );
    expect(field).toHaveValue('ola@example.com');
  });

  test('sends the values, clears the form and says it worked', async () => {
    const sendInvite = vi.fn(() => Promise.resolve());
    const { field } = await invite('ola@example.com', sendInvite);

    expect(await screen.findByText('Invited ola@example.com')).toBeVisible();
    expect(sendInvite).toHaveBeenCalledWith({
      email: 'ola@example.com',
      role: 'reader',
    });
    expect(field).toHaveValue('');
  });
});

describe('the orders', () => {
  test('show an error, load again and show the list', async () => {
    const user = userEvent.setup();
    const orders: Order[] = [{ id: 7, customer: 'Kari Nordmann', total: 249 }];
    const getOrders = vi
      .fn<() => Promise<Order[]>>()
      .mockRejectedValueOnce(new Error('Down'))
      .mockResolvedValue(orders);
    render(<Orders shopId="1" getOrders={getOrders} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load the orders',
    );

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Kari Nordmann')).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('say when there are none', async () => {
    render(<Orders shopId="1" getOrders={() => Promise.resolve([])} />);

    expect(await screen.findByText('No orders yet')).toBeVisible();
  });
});

describe('the product', () => {
  const cup: Product = { id: 'cup', name: 'Coffee cup', stock: 12 };

  // Opens the page and closes it again, so its answer is the last one.
  async function visit() {
    const { unmount } = render(
      <ProductPage id="cup" getProduct={() => Promise.resolve(cup)} />,
    );
    await screen.findByText('12 in stock');
    unmount();
  }

  afterEach(() => {
    clearProducts();
  });

  test('shows the last answer when it opens again, and then the new one', async () => {
    await visit();
    let answer!: (product: Product) => void;
    const getProduct = () =>
      new Promise<Product>((resolve) => {
        answer = resolve;
      });

    render(<ProductPage id="cup" getProduct={getProduct} />);

    expect(screen.getByText('12 in stock')).toBeVisible();

    await act(async () => answer({ ...cup, stock: 11 }));

    expect(screen.getByText('11 in stock')).toBeVisible();
    expect(screen.queryByText('12 in stock')).toBeNull();
  });

  test('keeps the last answer when the new request fails', async () => {
    await visit();

    render(
      <ProductPage
        id="cup"
        getProduct={() => Promise.reject(new Error('Down'))}
      />,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load the product',
    );
    expect(screen.getByText('12 in stock')).toBeVisible();
  });

  test('never saves an answer under another id', async () => {
    const pending = () => new Promise<Product>(() => {});

    const getProduct = (id: string) =>
      id === 'cup' ? Promise.resolve(cup) : pending();
    const { rerender, unmount } = render(
      <ProductPage id="cup" getProduct={getProduct} />,
    );
    await screen.findByText('Coffee cup');

    rerender(<ProductPage id="lamp" getProduct={getProduct} />);

    expect(screen.queryByText('Coffee cup')).toBeNull();

    unmount();
    render(<ProductPage id="lamp" getProduct={pending} />);

    expect(screen.queryByText('Coffee cup')).toBeNull();
  });

  test('the button keeps focus while it tries again, and when that fails', async () => {
    const user = userEvent.setup();
    let fail!: (error: Error) => void;
    let answer!: (product: Product) => void;
    const getProduct = vi
      .fn<() => Promise<Product>>()
      .mockRejectedValueOnce(new Error('Down'))
      .mockImplementation(
        () =>
          new Promise((resolve, reject) => {
            answer = resolve;
            fail = reject;
          }),
      );
    render(<ProductPage id="cup" getProduct={getProduct} />);
    const button = await screen.findByRole('button', { name: 'Try again' });

    await user.click(button);

    expect(getProduct).toHaveBeenCalledTimes(2);
    expect(button).toHaveFocus();

    await act(async () => fail(new Error('Still down')));

    expect(button).toHaveFocus();

    await user.click(button);
    await act(async () => answer(cup));

    expect(screen.getByText('12 in stock')).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('the error of one product does not show on another', async () => {
    const getProduct = (id: string) =>
      id === 'cup'
        ? Promise.reject(new Error('Down'))
        : new Promise<Product>(() => {});
    const { rerender } = render(
      <ProductPage id="cup" getProduct={getProduct} />,
    );
    await screen.findByRole('alert');

    rerender(<ProductPage id="lamp" getProduct={getProduct} />);

    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('does not save a deleted answer again when the user goes back to it', async () => {
    const pending = () => new Promise<Product>(() => {});
    const { rerender, unmount } = render(
      <ProductPage id="cup" getProduct={() => Promise.resolve(cup)} />,
    );
    await screen.findByText('Coffee cup');

    rerender(<ProductPage id="lamp" getProduct={pending} />);
    clearProducts();
    rerender(<ProductPage id="cup" getProduct={pending} />);

    expect(screen.queryByText('Coffee cup')).toBeNull();

    unmount();
    render(<ProductPage id="cup" getProduct={pending} />);

    expect(screen.queryByText('Coffee cup')).toBeNull();
  });

  test('shows nothing old after a logout', async () => {
    await visit();
    clearProducts();

    render(<ProductPage id="cup" getProduct={() => new Promise(() => {})} />);

    expect(screen.queryByText('Coffee cup')).toBeNull();
  });

  test('a request that ends after the logout saves nothing', async () => {
    let answer!: (product: Product) => void;
    const { unmount } = render(
      <ProductPage
        id="cup"
        getProduct={() =>
          new Promise((resolve) => {
            answer = resolve;
          })
        }
      />,
    );

    unmount();
    clearProducts();
    await act(async () => answer(cup));

    render(<ProductPage id="cup" getProduct={() => new Promise(() => {})} />);

    expect(screen.queryByText('Coffee cup')).toBeNull();
  });
});

test('the project can be renamed in a modal and left after a question', async () => {
  const user = userEvent.setup();
  render(
    <ToastProvider>
      <ConfirmProvider>
        <ProjectActions />
      </ConfirmProvider>
    </ToastProvider>,
  );
  const actions = screen.getByRole('button', { name: 'Actions' });

  await user.click(actions);
  await user.click(await screen.findByRole('menuitem', { name: 'Rename' }));
  const name = await screen.findByLabelText('Name');
  await user.clear(name);
  await user.type(name, 'Cabin{Enter}');

  expect(await screen.findByRole('heading', { name: 'Cabin' })).toBeVisible();

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await user.click(actions);
  await user.click(await screen.findByRole('menuitem', { name: 'Leave' }));
  await user.click(
    await screen.findByRole('button', { name: 'Leave project' }),
  );

  expect(await screen.findByText('You left Cabin')).toBeVisible();
});
