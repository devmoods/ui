import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';

import { Tab, TabList, TabPanel, Tabs } from './Tabs';

function Example() {
  const [active, setActive] = useState<string | null | undefined>('one');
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

  expect(await screen.findByText('Second')).toHaveAttribute(
    'aria-labelledby',
    'two',
  );
});

test('<TabPanel /> outside Tabs throws', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => render(<TabPanel>Panel</TabPanel>)).toThrow(
    'TabPanel must be wrapped in a Tabs component',
  );
  vi.restoreAllMocks();
});
