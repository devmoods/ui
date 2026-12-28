import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';

import { Home } from './Home';

import { LocaleProvider } from '../LocaleProvider';
import { ToastProvider } from '../Toast';

vi.mock('./ThemeGallery', () => ({ ThemeGallery: () => null }));

function home(locale?: string) {
  return (
    <MemoryRouter>
      <LocaleProvider locale={locale}>
        <ToastProvider>
          <Home />
        </ToastProvider>
      </LocaleProvider>
    </MemoryRouter>
  );
}

function renderHome(locale?: string) {
  const user = userEvent.setup();
  render(home(locale));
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

test('the front page links to the GitHub repo', () => {
  renderHome();

  expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/devmoods/ui',
  );
});

test('the AI agent prompt links to setup and copies the visible shop instructions', async () => {
  const user = renderHome();
  const section = within(
    screen.getByRole('region', { name: 'Build with an AI agent' }),
  );
  const prompt = section.getByText(/node_modules\/@devmoods\/ui\/llms\.txt/);

  expect(prompt).toBeVisible();
  expect(prompt).toHaveTextContent('Install @devmoods/ui and react-icons');
  expect(prompt).toHaveTextContent('searchable product list');
  expect(
    section.getByRole('link', { name: 'Getting started' }),
  ).toHaveAttribute('href', '/guides/getting-started');

  await user.click(section.getByRole('button', { name: 'Copy prompt' }));

  expect(await navigator.clipboard.readText()).toBe(prompt.textContent);
  expect(await section.findByText('Copied')).toBeVisible();
});

test('a blocked copy leaves the prompt available to copy by hand or retry', async () => {
  const user = renderHome();
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(
    new Error('Blocked'),
  );
  const copy = screen.getByRole('button', { name: 'Copy prompt' });

  await user.click(copy);

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'copy it manually',
  );
  expect(screen.getByText(/searchable product list/)).toBeVisible();

  await user.click(copy);

  expect(await screen.findByText('Copied')).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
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
  await waitFor(() => expect(price).toHaveFocus());
  await user.clear(price);
  await user.type(price, '23');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(camera).toHaveFocus());

  expect(screen.getByText('$149')).toBeVisible();

  await user.keyboard('{Enter}');
  const dialog = await screen.findByRole('dialog', {
    name: 'Edit Film camera',
  });
  const field = within(dialog).getByLabelText('Price (USD)');
  await waitFor(() => expect(field).toHaveFocus());

  expect(field).toHaveDisplayValue('149');

  const save = within(dialog).getByRole('button', { name: 'Save price' });

  for (const invalid of ['', '-1', '0.5', '100000', '1,2,3', '1e999']) {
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

  expect(await screen.findByLabelText('Price (USD)')).toHaveDisplayValue('0');

  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(camera).toHaveFocus());
});

test.each([
  ['99,999', undefined, '$99,999'],
  ['99.999', 'de-DE', '99.999 $'],
] as const)(
  'the shop accepts the maximum price written as %s',
  async (amount, locale, display) => {
    const user = renderHome(locale);
    await user.click(screen.getByRole('button', { name: 'Edit Film camera' }));
    const price = await screen.findByLabelText('Price (USD)');

    expect(price).toHaveAccessibleDescription(expect.stringContaining(amount));

    await user.clear(price);
    await user.paste(amount);

    expect(price).toBeValid();

    await user.keyboard('{Enter}');

    expect(await screen.findByText(display)).toBeVisible();
  },
);

test('Save accepts a grouped price while the field still has focus', async () => {
  const user = renderHome();
  await user.click(screen.getByRole('button', { name: 'Edit Film camera' }));
  const price = await screen.findByLabelText('Price (USD)');
  const save = screen.getByRole('button', { name: 'Save price' });
  await user.clear(price);
  await user.paste('99,999');

  expect(price).toHaveFocus();
  expect(price).toBeValid();

  // Activate Save without the blur that a pointer click would cause.
  await act(async () => save.click());

  expect(await screen.findByText('$99,999')).toBeVisible();
});

test('a range error explains the limit and clears when the editor reopens', async () => {
  const user = renderHome();
  const camera = screen.getByRole('button', { name: 'Edit Film camera' });
  await user.click(camera);
  const price = await screen.findByLabelText('Price (USD)');
  await user.clear(price);
  await user.type(price, '100000{Enter}');

  expect(price).toHaveProperty(
    'validationMessage',
    'Enter a whole amount from $0 to $99,999.',
  );

  await user.keyboard('{Escape}');
  await waitFor(() => expect(camera).toHaveFocus());
  await user.click(camera);
  const reopened = await screen.findByLabelText('Price (USD)');

  expect(reopened).toHaveDisplayValue('149');
  expect(reopened).toBeValid();
});

test('changing locale updates the range error without losing the draft', async () => {
  const user = userEvent.setup();
  const { rerender } = render(home('en-US'));
  await user.click(screen.getByRole('button', { name: 'Edit Film camera' }));
  const price = await screen.findByLabelText<HTMLInputElement>('Price (USD)');
  await user.clear(price);
  await user.type(price, '100000');

  expect(price.validationMessage).toContain('$99,999');

  rerender(home('de-DE'));

  expect(price).toHaveFocus();
  expect(price).toHaveValue('100000');
  expect(price.validationMessage).toContain('99.999');
  expect(price).toHaveAccessibleDescription(price.validationMessage);
});

test('the shop code is a complete app and can still be selected if copying fails', async () => {
  const user = renderHome();
  const write = vi
    .spyOn(navigator.clipboard, 'writeText')
    .mockRejectedValueOnce(new Error('Blocked'));
  await user.click(screen.getByRole('button', { name: 'Get the code' }));
  const dialog = await screen.findByRole('dialog', { name: 'Build this shop' });

  expect(
    within(dialog).getByText('pnpm add @devmoods/ui react-icons'),
  ).toBeVisible();

  const copy = within(dialog).getByRole('button', { name: 'Copy code' });
  await user.click(copy);

  expect(await within(dialog).findByRole('alert')).toHaveTextContent(
    'copy it manually',
  );

  const source = dialog.querySelector('pre')!.textContent;

  expect(source).toContain("from '@devmoods/ui'");
  expect(source).not.toContain('../');
  expect(source).toContain('function Shop()');
  expect(source).toContain('<NumberInput');
  expect(source).toContain('export default function App()');

  await user.click(copy);

  expect(write).toHaveBeenLastCalledWith(source);
  expect(await within(dialog).findByText('Copied')).toBeVisible();
  expect(within(dialog).queryByRole('alert')).toBeNull();
});
