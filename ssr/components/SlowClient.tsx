'use client';

import {
  Button,
  DatePicker,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Tooltip,
} from '@devmoods/ui';
import { useState } from 'react';

export function SlowClient() {
  const [date, setDate] = useState<Date | null>(null);
  const [tab, setTab] = useState<string | null | undefined>('a');
  return (
    <div id="streamed">
      <DatePicker label="Streamed date" value={date} onChange={setDate} />
      <Tooltip title="Streamed tip">
        <Button>Streamed</Button>
      </Tooltip>
      <Tabs active={tab} setSelectedId={setTab}>
        <TabList>
          <Tab to="a">A</Tab>
          <Tab to="b">B</Tab>
        </TabList>
        <TabPanel id="a">A</TabPanel>
        <TabPanel id="b">B</TabPanel>
      </Tabs>
    </div>
  );
}
