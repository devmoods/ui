import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type ReactNode, useState } from 'react';

import { Tab, TabList, TabPanel, Tabs } from './Tabs';

function Example() {
  // A plain state setter is enough, no onClick on each Tab.
  const [active, setActive] = useState('one');
  return (
    <Tabs active={active} setSelectedId={setActive}>
      <TabList aria-label="Pages" className="custom">
        <Tab to="one">One</Tab>
        <Tab to="two">Two</Tab>
      </TabList>
      <TabPanel>Panel {active}</TabPanel>
    </Tabs>
  );
}

test('<Tabs /> shows the panel for the selected tab', async () => {
  render(<Example />);

  expect(await screen.findByRole('tabpanel')).toHaveTextContent('Panel one');
  expect(screen.getByRole('tablist')).toHaveClass('custom');
  expect(screen.getByRole('tab', { name: 'One' })).toHaveAttribute(
    'aria-selected',
    'true',
  );

  await userEvent.click(screen.getByRole('tab', { name: 'Two' }));

  expect(screen.getByRole('tab', { name: 'Two' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel two');
});

test('<TabPanel id /> belongs to the tab with that id', async () => {
  render(
    <Tabs active="one">
      <TabList aria-label="Pages">
        <Tab to="one">One</Tab>
        <Tab to="two">Two</Tab>
      </TabList>
      <TabPanel id="two">Second</TabPanel>
    </Tabs>,
  );

  const panel = await screen.findByRole('tabpanel', { hidden: true });
  const tab = screen.getByRole('tab', { name: 'Two' });

  expect(panel).toHaveTextContent('Second');
  expect(panel).toHaveAttribute('aria-labelledby', tab.id);
  expect(tab).toHaveAttribute('aria-controls', panel.id);
});

test('tabs and panels get their own ids, also with two Tabs on a page', async () => {
  function Pages() {
    return (
      <Tabs active="one">
        <TabList aria-label="Pages">
          <Tab to="one">One</Tab>
          <Tab to="two">Two</Tab>
        </TabList>
        <TabPanel id="one">First</TabPanel>
        <TabPanel id="two">Second</TabPanel>
      </Tabs>
    );
  }
  const { container } = render(
    <>
      <Pages />
      <Pages />
    </>,
  );

  await screen.findAllByRole('tabpanel');
  const ids = [...container.querySelectorAll('[id]')].map((e) => e.id);

  expect(ids).toHaveLength(8);
  expect(new Set(ids).size).toBe(8);
  expect(ids).not.toContain('one');

  const [tab] = screen.getAllByRole('tab', { name: 'One' });
  const [panel] = screen.getAllByRole('tabpanel');

  expect(panel).toHaveTextContent('First');
  expect(tab).toHaveAttribute('aria-controls', panel.id);
  expect(panel).toHaveAttribute('aria-labelledby', tab.id);
});

test('setSelectedId gets the to of the tab', async () => {
  const user = userEvent.setup();
  const setSelectedId = vi.fn();
  render(
    <Tabs active="one" setSelectedId={setSelectedId}>
      <TabList aria-label="Pages">
        <Tab to="one">One</Tab>
        <Tab to="two">Two</Tab>
      </TabList>
    </Tabs>,
  );

  await user.click(screen.getByRole('tab', { name: 'Two' }));

  expect(setSelectedId).toHaveBeenLastCalledWith('two');
});

test('defaultSelectedId takes a to', async () => {
  const user = userEvent.setup();
  render(
    <Tabs defaultSelectedId="two">
      <TabList aria-label="Pages">
        <Tab to="one">One</Tab>
        <Tab to="two">Two</Tab>
      </TabList>
      <TabPanel>Panel</TabPanel>
    </Tabs>,
  );

  expect(await screen.findByRole('tab', { name: 'Two' })).toHaveAttribute(
    'aria-selected',
    'true',
  );

  await user.click(screen.getByRole('tab', { name: 'One' }));

  expect(screen.getByRole('tab', { name: 'One' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

test('<TabPanel /> outside Tabs throws', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});

  expect(() => render(<TabPanel>Panel</TabPanel>)).toThrow(
    'TabPanel must be wrapped in a Tabs component',
  );

  vi.restoreAllMocks();
});

test('<TabPanel /> does not take a tabId, so id always picks the tab', async () => {
  render(
    <Tabs active="one">
      <TabList aria-label="Pages">
        <Tab to="one">One</Tab>
        <Tab to="two">Two</Tab>
      </TabList>
      {/* @ts-expect-error the `id` is the tab's `to`; a tabId would bypass it */}
      <TabPanel id="one" tabId="one">
        First
      </TabPanel>
    </Tabs>,
  );

  const panel = await screen.findByRole('tabpanel');

  expect(panel).toHaveTextContent('First');
  expect(panel).toHaveAttribute(
    'aria-labelledby',
    screen.getByRole('tab', { name: 'One' }).id,
  );
});

test('an inline setSelectedId gets the to as a string', async () => {
  const user = userEvent.setup();
  const seen: string[] = [];
  render(
    <Tabs defaultSelectedId="one" setSelectedId={(to) => seen.push(to)}>
      <TabList aria-label="Pages">
        <Tab to="one">One</Tab>
        <Tab to="two">Two</Tab>
      </TabList>
    </Tabs>,
  );

  await user.click(screen.getByRole('tab', { name: 'Two' }));

  expect(seen).toContain('two');
});

test('arrow keys go past a disabled tab, which can not be selected (#206)', async () => {
  const user = userEvent.setup();
  render(
    <Tabs defaultSelectedId="one">
      <TabList aria-label="Pages">
        <Tab to="one">One</Tab>
        <Tab to="two" disabled>
          Two
        </Tab>
        <Tab to="three">Three</Tab>
      </TabList>
    </Tabs>,
  );
  const one = screen.getByRole('tab', { name: 'One' });

  expect(one).not.toHaveAttribute('to');

  // Like WAI-ARIA allows, the disabled tab can get focus, so screen
  // reader users find it.
  await user.click(one);
  await user.keyboard('{ArrowRight}');
  const two = screen.getByRole('tab', { name: 'Two' });

  expect(two).toHaveFocus();
  expect(two).toHaveAttribute('aria-disabled', 'true');

  await user.keyboard('{Enter}');

  expect(two).toHaveAttribute('aria-selected', 'false');

  await user.keyboard('{ArrowRight}');

  expect(screen.getByRole('tab', { name: 'Three' })).toHaveFocus();
});

test('<Tab as /> gets the to, like a router link', async () => {
  function Link({
    to,
    children,
    ...props
  }: {
    to: string;
    children?: ReactNode;
  }) {
    return (
      <a href={`/${to}`} {...props}>
        {children}
      </a>
    );
  }
  render(
    <Tabs>
      <TabList aria-label="Pages">
        <Tab as={Link} to="one">
          One
        </Tab>
      </TabList>
    </Tabs>,
  );

  expect(await screen.findByRole('tab', { name: 'One' })).toHaveAttribute(
    'href',
    '/one',
  );
});

test('<Tab as="a" disabled /> can not be selected', async () => {
  const user = userEvent.setup();
  render(
    <Tabs defaultSelectedId="one">
      <TabList aria-label="Pages">
        <Tab to="one">One</Tab>
        <Tab as="a" href="#two" to="two" disabled>
          Two
        </Tab>
      </TabList>
    </Tabs>,
  );
  const two = await screen.findByRole('tab', { name: 'Two' });

  expect(two).toHaveAttribute('aria-disabled', 'true');
  // No href, so a middle-click or Cmd+click can not open it either.
  expect(two).not.toHaveAttribute('href');

  await user.click(two);

  expect(two).toHaveAttribute('aria-selected', 'false');
});

test('a to with spaces and other signs gives working ids that do not collide', async () => {
  const user = userEvent.setup();
  const selected: string[] = [];
  const tos = ['My account', 'My_20_account', 'a"b', 'æ ø'];
  render(
    <Tabs
      defaultSelectedId="My account"
      setSelectedId={(to) => selected.push(to)}
    >
      <TabList aria-label="Pages">
        {tos.map((to) => (
          <Tab key={to} to={to}>
            Tab {to}
          </Tab>
        ))}
      </TabList>
      {tos.map((to) => (
        <TabPanel key={to} id={to}>
          Panel {to}
        </TabPanel>
      ))}
    </Tabs>,
  );

  const tabs = screen.getAllByRole('tab');
  const ids = tabs.map((tab) => tab.id);

  expect(new Set(ids).size).toBe(tos.length);

  for (const id of ids) {
    expect(id).not.toMatch(/\s/);
  }

  // The panel is named by its tab, and the tab controls its panel.
  expect(
    await screen.findByRole('tabpanel', { name: 'Tab My account' }),
  ).toHaveTextContent('Panel My account');
  expect(tabs[0]).toHaveAttribute(
    'aria-controls',
    screen.getByRole('tabpanel').id,
  );

  await user.click(screen.getByRole('tab', { name: 'Tab æ ø' }));

  expect(screen.getByRole('tabpanel', { name: 'Tab æ ø' })).toHaveTextContent(
    'Panel æ ø',
  );

  await user.click(screen.getByRole('tab', { name: 'Tab My_20_account' }));

  expect(selected).toEqual(['æ ø', 'My_20_account']);
});
