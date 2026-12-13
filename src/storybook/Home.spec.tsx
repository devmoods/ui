import { render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';

import { Home } from './Home';

import { ToastProvider } from '../Toast';

vi.mock('./ThemeGallery', () => ({ ThemeGallery: () => null }));

function renderHome() {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <ToastProvider>
        <Home />
      </ToastProvider>
    </MemoryRouter>,
  );
  return user;
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  // Ariakit returns focus to the trigger if it is visible.
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    {},
  ] as unknown as DOMRectList);
});

afterEach(() => {
  vi.restoreAllMocks();
});

test('the shop filters by name, handles no matches and clears with Escape', async () => {
  const user = renderHome();
  const search = screen.getByLabelText('Search products');
  const status = screen.getByRole('status');
  expect(status).toBeEmptyDOMElement();
  await user.type(search, '  CAMERA ');
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  expect(screen.getByText('Film camera')).toBeVisible();
  await user.type(search, 'case');
  expect(screen.getByText('No products match your search.')).toBe(status);
  expect(status).toBeVisible();
  await user.keyboard('{Escape}');
  expect(status).toBeEmptyDOMElement();
  expect(screen.getAllByRole('listitem')).toHaveLength(3);
  expect(search).toHaveFocus();
});

test('a price edit can be dismissed, corrected and saved, including zero', async () => {
  const user = renderHome();
  const camera = screen.getByRole('button', { name: 'Edit Film camera' });
  await user.click(camera);
  const price = await screen.findByLabelText('Price (USD)');
  await user.clear(price);
  await user.type(price, '23');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(camera).toHaveFocus());
  expect(screen.getByText('$149')).toBeVisible();

  await user.click(camera);
  const dialog = await screen.findByRole('dialog', {
    name: 'Edit Film camera',
  });
  const field = within(dialog).getByLabelText('Price (USD)');
  expect(field).toHaveValue(149);
  const save = within(dialog).getByRole('button', { name: 'Save price' });
  for (const invalid of ['', '-1', '0.5', '100000']) {
    await user.clear(field);
    if (invalid) {
      await user.type(field, invalid);
    }
    await user.click(save);
    expect(field).toBeInvalid();
    expect(dialog).toBeVisible();
  }
  await user.clear(field);
  await user.type(field, '0');
  await user.click(save);
  expect(await screen.findByText('Film camera price updated')).toBeVisible();
  await waitFor(() => expect(camera).toHaveFocus());
  expect(screen.getByText('$0')).toBeVisible();
  expect(screen.getByText('$89')).toBeVisible();

  await user.click(camera);
  expect(await screen.findByLabelText('Price (USD)')).toHaveValue(0);
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(camera).toHaveFocus());
});

test('the shop code is a complete app and can still be selected if copying fails', async () => {
  const user = renderHome();
  const write = vi
    .spyOn(navigator.clipboard, 'writeText')
    .mockRejectedValueOnce(new Error('Blocked'));
  await user.click(screen.getByRole('button', { name: 'Get the code' }));
  const dialog = await screen.findByRole('dialog', { name: 'Build this shop' });
  const copy = within(dialog).getByRole('button', { name: 'Copy code' });
  await user.click(copy);
  expect(await within(dialog).findByRole('alert')).toHaveTextContent(
    'copy it manually',
  );
  const source = dialog.querySelector('pre')!.textContent;
  expect(source).toContain("from '@devmoods/ui'");
  expect(source).not.toContain('../');
  expect(source).toContain('function Shop()');
  expect(source).toContain('export default function App()');
  await user.click(copy);
  expect(write).toHaveBeenLastCalledWith(source);
  expect(await within(dialog).findByText('Copied')).toBeVisible();
  expect(within(dialog).queryByRole('alert')).toBeNull();
});
