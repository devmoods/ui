import { useState } from 'react';

import { Tab, Tabs, TabList, TabPanel } from './Tabs';

export function Basic() {
  const [active, setActive] = useState('first');
  return (
    <Tabs active={active}>
      <TabList>
        <Tab to="first" onClick={() => setActive('first')}>
          First
        </Tab>
        <Tab to="second" onClick={() => setActive('second')}>
          Second amendment
        </Tab>
        <Tab to="third" onClick={() => setActive('third')}>
          Third
        </Tab>
      </TabList>

      <div className="dmk-padding-m">
        <TabPanel id="first">First</TabPanel>
        <TabPanel id="second">Second</TabPanel>
        <TabPanel id="third">Third</TabPanel>
      </div>
    </Tabs>
  );
}
