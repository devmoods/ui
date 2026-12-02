import { render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { WithLayout } from './App';
import { Providers } from './HeaderLayout.testUtils';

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

test.each(['ResponsiveSidebarAppLayout', 'ResponsiveMobileAppLayout'] as const)(
  'a tap on the phone settings in %s opens a named dialog, and Escape gives focus back',
  async (layout) => {
    const user = userEvent.setup();
    render(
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
    expect(theme).toBeVisible();
    // Focus in the theme picker would open it on a phone.
    await waitFor(() => expect(dialog).toHaveFocus());
    expect(theme).not.toHaveFocus();
    expect(
      within(dialog).getByRole('button', { name: 'Share' }),
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull(),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
  },
);

test('the phone row has a sign in icon with a name', () => {
  render(
    <Providers>
      <WithLayout>Content</WithLayout>
    </Providers>,
  );

  // The phone row is the one with the settings button. CSS shows it on
  // phones only.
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
});

test('the layout picker in the popover does not share its radio name with the header', async () => {
  const user = userEvent.setup();
  render(
    <Providers>
      <WithLayout>Content</WithLayout>
    </Providers>,
  );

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
