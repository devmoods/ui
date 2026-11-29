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
  'the phone settings in %s open a named dialog, and Escape gives focus back',
  async (layout) => {
    const user = userEvent.setup();
    render(
      <Providers>
        <WithLayout layout={layout}>Content</WithLayout>
      </Providers>,
    );

    const trigger = screen.getByRole('button', { name: 'Settings' });
    trigger.focus();
    await user.keyboard('{Enter}');

    const dialog = await screen.findByRole('dialog', { name: 'Settings' });
    expect(
      within(dialog).getByRole('combobox', { name: 'Theme' }),
    ).toBeVisible();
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

  // One in the phone row and one in the desktop row. CSS shows one of them.
  const links = screen.getAllByRole('link', { name: 'Sign in' });
  expect(links).toHaveLength(2);
  expect(links.map((link) => link.getAttribute('href'))).toEqual([
    '/login',
    '/login',
  ]);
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
