import { useState } from 'react';
import {
  HiOutlineBell,
  HiOutlineCreditCard,
  HiOutlineUser,
} from 'react-icons/hi2';
import { Link, useSearchParams } from 'react-router';

import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Input } from './Input';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Panel } from './Panel';
import { Stat } from './Stat';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';
import { Tab, Tabs, TabList, TabPanel } from './Tabs';

export const category = 'layout';

const ORDER_TABS = [
  { key: 'new', label: 'New', count: 4 },
  { key: 'packed', label: 'Packed', count: 2 },
  { key: 'sent', label: 'Sent', count: 31 },
  { key: 'returned', label: 'Returned', count: 1 },
];

export function Playground() {
  const [active, setActive] = useState('new');
  const [counts, setCounts] = useState(true);
  const [wrap, setWrap] = useState<'none' | 'panel'>('none');

  const tabs = jsx(
    'TabList',
    ['aria-label="Orders"'],
    ORDER_TABS.map(
      (tab) =>
        `<Tab to="${tab.key}">${tab.label}${counts ? ` <Badge>${tab.count}</Badge>` : ''}</Tab>`,
    ).join('\n'),
  );
  const code = jsx(
    'Tabs',
    ['active={active}', 'setSelectedId={setActive}'],
    `${tabs}\n<TabPanel id="new">…</TabPanel>`,
  );

  const content = (
    <Tabs active={active} setSelectedId={setActive}>
      <TabList aria-label="Orders">
        {ORDER_TABS.map((tab) => (
          <Tab key={tab.key} to={tab.key}>
            <span className="dmk-text-with-icon">
              {tab.label}
              {counts && <Badge>{tab.count}</Badge>}
            </span>
          </Tab>
        ))}
      </TabList>
      {ORDER_TABS.map((tab) => (
        <TabPanel key={tab.key} id={tab.key}>
          <p className="dmk-margin-top-m">
            {tab.count} {tab.count === 1 ? 'order' : 'orders'} are{' '}
            {tab.label.toLowerCase()}.
          </p>
        </TabPanel>
      ))}
    </Tabs>
  );

  return (
    <>
      <Intro>
        Tabs split one page into views the user can switch between, like order
        status or parts of a settings page. Each <code>Tab</code> has a{' '}
        <code>to</code> that matches the <code>id</code> of a{' '}
        <code>TabPanel</code>. The DOM ids are made for you, so two Tabs on one
        page do not clash.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Put it in">
              <Toggles
                name="wrap"
                value={wrap}
                onChange={setWrap}
                options={[
                  ['none', 'The page'],
                  ['panel', 'A Panel'],
                ]}
              />
            </Control>
            <Switch
              checked={counts}
              onChange={(e) => setCounts(e.currentTarget.checked)}
            >
              Counts
            </Switch>
          </>
        }
      >
        {wrap === 'panel' ? <Panel>{content}</Panel> : content}
      </PlaygroundLayout>
    </>
  );
}

/**
 * A settings page. Icons in the tabs make them easy to scan. Use the arrow
 * keys to move between tabs, and Enter or Space to open one.
 */
export function SettingsPage() {
  const [active, setActive] = useState('profile');

  return (
    <Card style={{ maxWidth: 640 }}>
      <Tabs active={active} setSelectedId={setActive}>
        <TabList aria-label="Settings">
          <Tab to="profile">
            <span className="dmk-text-with-icon">
              <HiOutlineUser aria-hidden /> Profile
            </span>
          </Tab>
          <Tab to="notifications">
            <span className="dmk-text-with-icon">
              <HiOutlineBell aria-hidden /> Notifications
            </span>
          </Tab>
          <Tab to="billing">
            <span className="dmk-text-with-icon">
              <HiOutlineCreditCard aria-hidden /> Billing
            </span>
          </Tab>
        </TabList>

        <TabPanel id="profile">
          <Stack spacing="m" marginTop="m">
            <Input label="Name" defaultValue="Ingrid Haugen" />
            <Input label="Email" type="email" defaultValue="ingrid@fjell.no" />
            <Input label="Town" defaultValue="Tromsø" />
            <div>
              <Button>Save profile</Button>
            </div>
          </Stack>
        </TabPanel>
        <TabPanel id="notifications">
          <Stack spacing="m" marginTop="m">
            <Switch defaultChecked>Email me when an order comes in</Switch>
            <Switch defaultChecked>Weekly sales report</Switch>
            <Switch>Tips and news from us</Switch>
          </Stack>
        </TabPanel>
        <TabPanel id="billing">
          <Stack spacing="m" marginTop="m">
            <Stat label="Plan" value="Pro" description="kr 149 per month" />
            <ListGroup>
              <ListGroupItem
                title="Visa ending in 4242"
                description="Expires 08/28"
                end={<Badge intent="success">Default</Badge>}
              />
            </ListGroup>
            <div>
              <Button variant="outlined">Change card</Button>
            </div>
          </Stack>
        </TabPanel>
      </Tabs>
    </Card>
  );
}

const PERIODS = [
  { key: 'week', label: 'Week', km: '32 km', runs: 4 },
  { key: 'month', label: 'Month', km: '128 km', runs: 15 },
  { key: 'year', label: 'Year', km: '1 412 km', runs: 163 },
];

/**
 * Tabs as router links. The chosen tab lives in the URL (`?period=month`),
 * so it survives a reload and can be shared. Render each `Tab` as a `Link`
 * with `as`.
 */
export function WithRouterLinks() {
  const [params] = useSearchParams();
  const period = params.get('period') ?? 'week';

  return (
    <Panel style={{ maxWidth: 480 }}>
      <Tabs active={`?period=${period}`}>
        <TabList aria-label="Period">
          {PERIODS.map((item) => (
            <Tab
              key={item.key}
              as={Link}
              to={`?period=${item.key}`}
              replace
              preventScrollReset
            >
              {item.label}
            </Tab>
          ))}
        </TabList>
        {PERIODS.map((item) => (
          <TabPanel key={item.key} id={`?period=${item.key}`}>
            <Stack horizontal spacing="l" marginTop="m">
              <Stat label="Distance" value={item.km} />
              <Stat label="Runs" value={item.runs} />
            </Stack>
          </TabPanel>
        ))}
      </Tabs>
    </Panel>
  );
}

const CATEGORIES = [
  'All',
  'Fruit and vegetables',
  'Bread',
  'Dairy',
  'Meat and fish',
  'Frozen',
  'Drinks',
  'Snacks',
  'Household',
];

/**
 * Many tabs. On a phone the tab list scrolls sideways, so it never makes the
 * page wider than the screen.
 */
export function ManyTabs() {
  const [active, setActive] = useState('All');

  return (
    <div style={{ maxWidth: 520 }}>
      <Tabs active={active} setSelectedId={setActive}>
        <TabList aria-label="Categories">
          {CATEGORIES.map((name) => (
            <Tab key={name} to={name}>
              {name}
            </Tab>
          ))}
        </TabList>
        {CATEGORIES.map((name) => (
          <TabPanel key={name} id={name}>
            <p className="dmk-margin-top-m dmk-text-muted">
              Showing items in {name.toLowerCase()} on the shopping list.
            </p>
          </TabPanel>
        ))}
      </Tabs>
    </div>
  );
}

/**
 * Tabs that keep their own state. Leave out `active` and give
 * `defaultSelectedId`, when the rest of the page does not need to know the
 * tab.
 */
export function Uncontrolled() {
  return (
    <Tabs defaultSelectedId="details">
      <TabList aria-label="Product">
        <Tab to="details">Details</Tab>
        <Tab to="reviews">Reviews</Tab>
        <Tab to="shipping">Shipping</Tab>
      </TabList>
      <TabPanel id="details">
        <p className="dmk-margin-top-m">Hand-made oak chair, 46 cm seat.</p>
      </TabPanel>
      <TabPanel id="reviews">
        <p className="dmk-margin-top-m">4.8 of 5 from 112 reviews.</p>
      </TabPanel>
      <TabPanel id="shipping">
        <p className="dmk-margin-top-m">Ships in 2 to 4 work days.</p>
      </TabPanel>
    </Tabs>
  );
}
