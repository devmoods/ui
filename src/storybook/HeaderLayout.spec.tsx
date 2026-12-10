import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { WithLayout } from './App';
import { Providers } from './HeaderLayout.testUtils';
import { getDarkTheme, themes } from './themes';

import { ThemeProvider } from '../theme';

// The colors as jsdom writes them in a style.
const cssColor = (color: unknown) => {
  const element = document.createElement('span');
  element.style.color = String(color);
  return element.style.color;
};
const lightSurface = cssColor(themes.github.tokens.colors.surface);
const darkSurface = cssColor(getDarkTheme('github')!.tokens.colors.surface);

beforeEach(() => {
  // jsdom has no layout, and Ariakit only moves focus to what is visible.
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
    {},
  ] as unknown as DOMRectList);
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

test('a tap on the phone settings opens a named dialog and Escape gives focus back in both layouts', async () => {
  const user = userEvent.setup();
  for (const layout of [
    'ResponsiveSidebarAppLayout',
    'ResponsiveMobileAppLayout',
  ] as const) {
    const { unmount } = render(
      <Providers>
        <WithLayout layout={layout}>Content</WithLayout>
      </Providers>,
    );

    // A tap, as on a phone.
    const trigger = screen.getByRole('button', { name: 'Settings' });
    await user.pointer([
      { keys: '[TouchA]', target: trigger },
      { keys: '[/TouchA]', target: trigger },
    ]);

    const dialog = await screen.findByRole('dialog', { name: 'Settings' });
    const theme = within(dialog).getByRole('combobox', { name: 'Theme' });
    expect(theme, layout).toBeVisible();
    // Focus in the theme picker would open it on a phone.
    await waitFor(() => expect(dialog, layout).toHaveFocus());
    expect(theme, layout).not.toHaveFocus();
    expect(
      within(dialog).getByRole('button', { name: 'Share' }),
      layout,
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Settings' }),
        layout,
      ).toBeNull(),
    );
    await waitFor(() => expect(trigger, layout).toHaveFocus());
    unmount();
  }
});

test('phone row sign-in icon and popover layout radio names are accessible and isolated from the header', async () => {
  const user = userEvent.setup();
  render(
    <Providers>
      <WithLayout>Content</WithLayout>
    </Providers>,
  );

  // The phone row is the one with the settings button. CSS shows it on phones only.
  const phoneRow = screen.getByRole('button', { name: 'Settings' })
    .parentElement as HTMLElement;
  const icon = within(phoneRow).getByRole('link', { name: 'Sign in' });
  expect(icon).toHaveAttribute('href', '/login');
  expect(icon).toHaveAttribute('aria-label', 'Sign in');
  expect(icon).toHaveTextContent('');
  expect(icon.querySelector('svg')).not.toBeNull();

  // The row for larger screens has the words.
  const links = screen.getAllByRole('link', { name: 'Sign in' });
  expect(links).toHaveLength(2);
  const words = links.find((link) => link !== icon);
  expect(words).toHaveTextContent('Sign in');
  expect(words).toHaveAttribute('href', '/login');

  // Layout picker in popover does not share its radio name with the header.
  await user.click(screen.getByRole('button', { name: 'Settings' }));
  const dialog = await screen.findByRole('dialog', { name: 'Settings' });

  const names = new Set(
    screen
      .getAllByRole('radio', { name: 'Phone layout' })
      .map((radio) => radio.getAttribute('name')),
  );
  expect(names.size).toBe(2);
  expect(
    within(dialog).getByRole('radio', { name: 'Phone layout' }),
  ).not.toBeChecked();
});

test('the theme picker searches, selects, and falls back to Default for invalid stored themes', async () => {
  const user = userEvent.setup();
  const first = render(
    <Providers>
      <WithLayout>Content</WithLayout>
    </Providers>,
  );

  const theme = screen.getByRole('combobox', { name: 'Theme' });
  expect(theme).toHaveTextContent('Default');

  await user.click(theme);
  await user.type(
    await screen.findByRole('combobox', { name: 'Search' }),
    'tron',
  );
  const options = screen.getAllByRole('option');
  expect(options.map((option) => option.textContent)).toEqual(['Tron Legacy']);
  await user.click(options[0]);

  await waitFor(() => expect(theme).toHaveTextContent('Tron Legacy'));
  expect(localStorage.getItem('theme')).toBe('"tron-legacy"');
  first.unmount();

  // Invalid stored themes fall back to the first theme (Default).
  for (const stored of [
    '"gone"',
    '"toString"',
    '["github"]',
    '{"toString":null}',
  ]) {
    localStorage.setItem('theme', stored);
    const { unmount } = render(
      <Providers>
        <WithLayout>Content</WithLayout>
      </Providers>,
    );
    const picker = screen.getByRole('combobox', { name: 'Theme' });
    await waitFor(() => expect(picker, stored).toHaveTextContent('Default'));
    unmount();
  }
});

test('the theme dots follow dark mode', async () => {
  localStorage.setItem('theme', '"github"');
  const user = userEvent.setup();
  render(
    <ThemeProvider allowDarkMode>
      <Providers>
        <WithLayout>Content</WithLayout>
      </Providers>
    </ThemeProvider>,
  );

  const dot = () =>
    screen
      .getByRole('combobox', { name: 'Theme' })
      .querySelector('[aria-hidden] > span')!
      .getAttribute('style');
  await waitFor(() => expect(dot()).toContain(lightSurface));

  // The header row and the phone row both have a dark mode button.
  await user.click(screen.getAllByRole('button', { name: 'Dark mode' })[0]);
  await waitFor(() => expect(dot()).toContain(darkSurface));
});

test('the locale picker resets to Default and is reached by Tab then Enter from the theme picker', async () => {
  localStorage.setItem('locale', '"nb-NO"');
  const user = userEvent.setup();
  render(
    <Providers>
      <WithLayout>Content</WithLayout>
    </Providers>,
  );

  const theme = screen.getByRole('combobox', { name: 'Theme' });
  const locale = screen.getByRole('combobox', { name: 'Locale' });
  await waitFor(() => expect(locale).toHaveTextContent('nb-NO'));

  act(() => theme.focus());
  await user.tab();
  expect(locale).toHaveFocus();

  await user.keyboard('{Enter}');
  const defaultOption = await screen.findByRole('option', { name: 'Default' });
  expect(defaultOption).toBeInTheDocument();
  await user.click(defaultOption);

  await waitFor(() => expect(locale).toHaveTextContent('Default'));
  expect(JSON.parse(localStorage.getItem('locale') ?? '""')).toBe('');
});
