import styles from './Panel.stories.module.scss';

import { useId, useState } from 'react';
import { HiOutlineChevronRight } from 'react-icons/hi2';

import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Grid } from './Grid';
import { Input } from './Input';
import { Stack } from './Layout';
import { LinkOverlay } from './LinkOverlay';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Money } from './Money';
import { Panel } from './Panel';
import { Select } from './Select';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'layout';

export function Playground() {
  const [elevation, setElevation] = useState<'0' | '1' | '2'>('0');
  const [padding, setPadding] = useState<'s' | 'm' | 'l'>('m');
  const [transparent, setTransparent] = useState(false);

  const code = jsx(
    'Panel',
    [
      elevation !== '0' && `elevation="${elevation}"`,
      padding !== 'm' && `padding="${padding}"`,
      transparent && 'transparent',
    ],
    '<p>Orders before 14:00 are sent the same day.</p>',
  );

  return (
    <>
      <Intro>
        A Panel is a plain box with padding, a border or a shadow, and the
        surface color. Use it for a section of a page: a form, a group of
        settings, a filter. To show one item in a list or a grid, like a product
        or a post, use a <code>Card</code> instead.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Elevation">
              <Toggles
                name="elevation"
                value={elevation}
                onChange={setElevation}
                options={[
                  ['0', 'Border'],
                  ['1', '1'],
                  ['2', '2'],
                ]}
              />
            </Control>
            <Control label="Padding">
              <Toggles
                name="padding"
                value={padding}
                onChange={setPadding}
                options={[
                  ['s', 'S'],
                  ['m', 'M'],
                  ['l', 'L'],
                ]}
              />
            </Control>
            <Switch
              checked={transparent}
              onChange={(e) => setTransparent(e.currentTarget.checked)}
            >
              Transparent
            </Switch>
          </>
        }
      >
        <div className={styles.tinted}>
          <Panel
            elevation={elevation}
            padding={padding}
            transparent={transparent}
            style={{ maxWidth: 360 }}
          >
            <p>Orders before 14:00 are sent the same day.</p>
          </Panel>
        </div>
      </PlaygroundLayout>
    </>
  );
}

/**
 * A settings page split into sections. Each section is a Panel with a
 * heading and the fields that belong together.
 */
export function SettingsSections() {
  const shopId = useId();
  const emailId = useId();
  return (
    <Stack spacing="l" style={{ maxWidth: 560 }}>
      <Panel as="section" aria-labelledby={shopId}>
        <Stack spacing="m">
          <h2 id={shopId} className="dmk-text-headline">
            Shop
          </h2>
          <Input label="Shop name" defaultValue="Fjellstua Bakeri" />
          <Select label="Currency" defaultValue="NOK">
            <option value="NOK">Norwegian krone (kr)</option>
            <option value="SEK">Swedish krona (kr)</option>
            <option value="EUR">Euro (€)</option>
          </Select>
          <Stack horizontal justifyContent="flex-end">
            <Button>Save</Button>
          </Stack>
        </Stack>
      </Panel>

      <Panel as="section" aria-labelledby={emailId}>
        <Stack spacing="m">
          <h2 id={emailId} className="dmk-text-headline">
            Email
          </h2>
          <Switch defaultChecked>Email me when someone places an order</Switch>
          <Switch>Weekly sales report on Mondays</Switch>
          <Switch defaultChecked>Tell me when a product is sold out</Switch>
        </Stack>
      </Panel>
    </Stack>
  );
}

const ORDERS = [
  { id: 1043, customer: 'Magnus Lie', total: 649, status: 'New' },
  { id: 1042, customer: 'Sofie Berg', total: 1290, status: 'Packed' },
  { id: 1041, customer: 'Jonas Dahl', total: 349, status: 'Sent' },
];

/**
 * A `flush` ListGroup directly in a Panel: the dividers reach the edges and
 * the text lines up with the heading.
 */
export function WithList() {
  return (
    <Panel style={{ maxWidth: 560 }}>
      <Stack
        horizontal
        justifyContent="space-between"
        alignItems="center"
        marginBottom="s"
      >
        <h2 className="dmk-text-headline">Latest orders</h2>
        <Button as="a" href="#orders" variant="text">
          See all
        </Button>
      </Stack>
      <ListGroup flush>
        {ORDERS.map((order) => (
          <ListGroupItem
            key={order.id}
            title={
              <LinkOverlay href={`#order-${order.id}`}>
                #{order.id} {order.customer}
              </LinkOverlay>
            }
            description={<Money value={order.total} />}
            end={
              <Stack horizontal spacing="s" alignItems="center">
                <Badge
                  pill
                  intent={order.status === 'New' ? 'warning' : 'none'}
                >
                  {order.status}
                </Badge>
                <HiOutlineChevronRight aria-hidden />
              </Stack>
            }
          />
        ))}
      </ListGroup>
    </Panel>
  );
}

/**
 * On a tinted background, a shadow lifts the panel off the page. Elevation
 * 0 has a border and no shadow. Some themes use other shadows, or none.
 */
export function Elevations() {
  return (
    <div className={styles.tinted}>
      <Grid minItemWidth={180}>
        {(['0', '1', '2'] as const).map((elevation) => (
          <Panel key={elevation} elevation={elevation}>
            <Stack spacing="xs">
              <span className={styles.label}>Elevation {elevation}</span>
              <span>
                {elevation === '0'
                  ? 'Flat, with a border. The default.'
                  : elevation === '1'
                    ? 'A soft shadow.'
                    : 'A clear shadow, for things on top.'}
              </span>
            </Stack>
          </Panel>
        ))}
      </Grid>
    </div>
  );
}

/**
 * Panel or Card? The Panel holds a part of the page, here a filter. The
 * Cards are the items in the list.
 */
export function PanelOrCard() {
  const headingId = useId();
  return (
    <Grid minItemWidth={240}>
      <Panel as="section" aria-labelledby={headingId}>
        <Stack spacing="m">
          <h2 id={headingId} className="dmk-text-headline">
            Filter
          </h2>
          <Select label="Place" defaultValue="oslo">
            <option value="oslo">Oslo</option>
            <option value="bergen">Bergen</option>
            <option value="trondheim">Trondheim</option>
          </Select>
          <Switch defaultChecked>Only with free delivery</Switch>
        </Stack>
      </Panel>
      <Card
        eyebrow="Oslo"
        title={<LinkOverlay href="#bike">City bike, 7 gears</LinkOverlay>}
        description="Used two summers. New tyres."
        actions={<Money value={2500} fractionDigits={0} />}
      />
      <Card
        eyebrow="Oslo"
        title={
          <LinkOverlay href="#skis">Cross-country skis, 190 cm</LinkOverlay>
        }
        description="With bindings and poles."
        actions={<Money value={900} fractionDigits={0} />}
      />
    </Grid>
  );
}

/**
 * A `title` sits on the top edge, like the legend of a fieldset. Use it for
 * a short label on a group of fields. For a real heading, put an `h2` inside
 * the panel instead, as in the settings example.
 */
export function WithTitle() {
  return (
    <Stack spacing="xl" style={{ maxWidth: 560, paddingTop: 16 }}>
      <Panel title="Delivery address">
        <Stack spacing="m">
          <Input label="Street" defaultValue="Storgata 1" />
          <Stack horizontal spacing="s">
            <Input
              label="Postcode"
              defaultValue="0155"
              inputMode="numeric"
              style={{ flex: '0 0 7em' }}
            />
            <Input label="City" defaultValue="Oslo" />
          </Stack>
        </Stack>
      </Panel>
      <Panel title="Notifications" elevation="1">
        <Stack spacing="s">
          <Switch defaultChecked>Email me when an order is sent</Switch>
          <Switch>Text message on delivery</Switch>
        </Stack>
      </Panel>
    </Stack>
  );
}
