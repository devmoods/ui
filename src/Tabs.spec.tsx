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

test('<Tabs /> supports controlled active/setSelectedId and uncontrolled defaultSelectedId', async () => {
  const user = userEvent.setup();
  const controlled = render(<Example />);

  expect(await screen.findByRole('tabpanel')).toHaveTextContent('Panel one');
  expect(screen.getByRole('tablist')).toHaveClass('custom');
  expect(screen.getByRole('tab', { name: 'One' })).toHaveAttribute(
    'aria-selected',
    'true',
  );

  await user.click(screen.getByRole('tab', { name: 'Two' }));
  expect(screen.getByRole('tab', { name: 'Two' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Panel two');
  controlled.unmount();

  // setSelectedId receives the tab's `to` string for both controlled and inline callbacks.
  const setSelectedId = vi.fn();
  const controlledCb = render(
    <Tabs active="one" setSelectedId={setSelectedId}>
      <TabList aria-label="Pages">
        <Tab to="one">One</Tab>
        <Tab to="two">Two</Tab>
      </TabList>
    </Tabs>,
  );
  await user.click(screen.getByRole('tab', { name: 'Two' }));
  expect(setSelectedId).toHaveBeenLastCalledWith('two');
  controlledCb.unmount();

  const seen: string[] = [];
  const uncontrolled = render(
    <Tabs defaultSelectedId="two" setSelectedId={(to) => seen.push(to)}>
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
  expect(seen).toContain('one');
  uncontrolled.unmount();
});

test('<TabPanel /> associates with its tab, keeps unique IDs across instances, ignores tabId, and throws outside Tabs', async () => {
  const byId = render(
    <Tabs active="one">
      <TabList aria-label="Pages">
        <Tab to="one">One</Tab>
        <Tab to="two">Two</Tab>
      </TabList>
      <TabPanel id="two">Second</TabPanel>
    </Tabs>,
  );
  const hiddenPanel = await screen.findByRole('tabpanel', { hidden: true });
  const twoTab = screen.getByRole('tab', { name: 'Two' });
  expect(hiddenPanel).toHaveTextContent('Second');
  expect(hiddenPanel).toHaveAttribute('aria-labelledby', twoTab.id);
  expect(twoTab).toHaveAttribute('aria-controls', hiddenPanel.id);
  byId.unmount();

  // Two Tabs on one page get unique IDs, none equal to raw `to`.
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
  const multi = render(
    <>
      <Pages />
      <Pages />
    </>,
  );
  await screen.findAllByRole('tabpanel');
  const ids = [...multi.container.querySelectorAll('[id]')].map((e) => e.id);
  expect(ids).toHaveLength(8);
  expect(new Set(ids).size).toBe(8);
  expect(ids).not.toContain('one');

  const [tab] = screen.getAllByRole('tab', { name: 'One' });
  const [panel] = screen.getAllByRole('tabpanel');
  expect(panel).toHaveTextContent('First');
  expect(tab).toHaveAttribute('aria-controls', panel.id);
  expect(panel).toHaveAttribute('aria-labelledby', tab.id);
  multi.unmount();

  // tabId does not bypass id.
  const noTabId = render(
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
  const firstPanel = await screen.findByRole('tabpanel');
  expect(firstPanel).toHaveTextContent('First');
  expect(firstPanel).toHaveAttribute(
    'aria-labelledby',
    screen.getByRole('tab', { name: 'One' }).id,
  );
  noTabId.unmount();

  // Throws outside Tabs.
  const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    expect(() => render(<TabPanel>Panel</TabPanel>)).toThrow(
      'TabPanel must be wrapped in a Tabs component',
    );
  } finally {
    errorSpy.mockRestore();
  }
});

test('<Tab /> handles disabled keyboard navigation (#206), custom router links, and disabled anchors', async () => {
  const user = userEvent.setup();
  const disabledNav = render(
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

  // Like WAI-ARIA allows, the disabled tab can get focus, so screen reader users find it.
  await user.click(one);
  await user.keyboard('{ArrowRight}');
  const two = screen.getByRole('tab', { name: 'Two' });
  expect(two).toHaveFocus();
  expect(two).toHaveAttribute('aria-disabled', 'true');
  await user.keyboard('{Enter}');
  expect(two).toHaveAttribute('aria-selected', 'false');

  await user.keyboard('{ArrowRight}');
  expect(screen.getByRole('tab', { name: 'Three' })).toHaveFocus();
  disabledNav.unmount();

  // Custom router link component receives `to`.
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
  const routerLink = render(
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
  routerLink.unmount();

  // Disabled <Tab as="a" /> omits href and can not be selected.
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
  const disabledLink = await screen.findByRole('tab', { name: 'Two' });
  expect(disabledLink).toHaveAttribute('aria-disabled', 'true');
  // No href, so a middle-click or Cmd+click can not open it either.
  expect(disabledLink).not.toHaveAttribute('href');
  await user.click(disabledLink);
  expect(disabledLink).toHaveAttribute('aria-selected', 'false');
});
