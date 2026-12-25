import styles from './promo.module.scss';

import { useState, type ComponentType, type ReactNode } from 'react';
import {
  LuCloudSun,
  LuFlag,
  LuFolder,
  LuHardDrive,
  LuLamp,
  LuMusic,
  LuPlus,
  LuSave,
  LuShoppingBag,
  LuSpeaker,
  LuThermometer,
  LuTriangleAlert,
  LuX,
} from 'react-icons/lu';

import {
  Accordion,
  AccordionRow,
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  CheckboxGroup,
  CircularProgress,
  Counter,
  DateRangeCalendar,
  DescriptionItem,
  DescriptionList,
  Divider,
  Input,
  ListGroup,
  ListGroupItem,
  Money,
  OtpInput,
  Panel,
  ProgressBar,
  Radio,
  RadioGroup,
  Rating,
  SegmentedControl,
  Select,
  Slider,
  SmartTable,
  Sparkline,
  Stack,
  Stat,
  Switch,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  UploadList,
} from '../../index';
import { type ThemeKey } from '../themes';

export interface PromoScene {
  theme: ThemeKey;
  /** The widths of `Main` and `Aside`, as grid columns. */
  columns: string;
  /** How much bigger than normal, so the scene fills the image. */
  zoom: number;
  /** The same for the tile in the collage, when `Main` is too tall for it. */
  tileZoom?: number;
  /** The part that also shows in the collage. */
  Main: ComponentType;
  Aside: ComponentType;
}

function Dollars({ value }: { value: number }) {
  return <Money value={value} currency="USD" fractionDigits={0} />;
}

/** One choice on one line, as joined buttons. */
function Choice({
  label,
  options,
  initial,
}: {
  label: string;
  options: readonly string[];
  initial: string;
}) {
  const [value, setValue] = useState(initial);

  return (
    <RadioGroup
      as={Stack}
      horizontal
      variant="toggleGroup"
      aria-label={label}
      value={value}
      onChange={(event) => setValue(event.target.value)}
    >
      {options.map((option) => (
        <Radio key={option} value={option}>
          {option}
        </Radio>
      ))}
    </RadioGroup>
  );
}

/* Default: invoices */

const invoices = [
  { id: 1, customer: 'Ada Berg', total: 4200, status: 'Paid' },
  { id: 2, customer: 'Jonas Lie', total: 1850, status: 'Sent' },
  { id: 3, customer: 'Mia Solheim', total: 960, status: 'Late' },
  { id: 4, customer: 'Omar Haddad', total: 7300, status: 'Paid' },
];

const invoiceIntents = {
  Paid: 'success',
  Sent: 'none',
  Late: 'danger',
} as const;

function Invoices() {
  return (
    <Panel elevation="1" padding="l">
      <Stack spacing="m">
        <Stack horizontal alignItems="center" justifyContent="space-between">
          <Text as="h2" variant="title2" weight="bold">
            Invoices
          </Text>
          <Button size="s" startIcon={<LuPlus />}>
            New
          </Button>
        </Stack>
        <SegmentedControl
          aria-label="Show invoices"
          defaultValue="all"
          fullWidth
          options={[
            { value: 'all', label: 'All', count: 24 },
            { value: 'sent', label: 'Sent', count: 6 },
            { value: 'late', label: 'Late', count: 1, intent: 'danger' },
          ]}
        />
        <ListGroup flush aria-label="Invoices">
          {invoices.map((invoice) => (
            <ListGroupItem
              key={invoice.id}
              start={<Avatar name={invoice.customer} size={36} aria-hidden />}
              title={invoice.customer}
              end={
                <Stack horizontal inline alignItems="center" spacing="s">
                  <Badge
                    pill
                    intent={
                      invoiceIntents[
                        invoice.status as keyof typeof invoiceIntents
                      ]
                    }
                  >
                    {invoice.status}
                  </Badge>
                  <Dollars value={invoice.total} />
                </Stack>
              }
            />
          ))}
        </ListGroup>
      </Stack>
    </Panel>
  );
}

function InvoiceNumbers() {
  return (
    <Stack spacing="m" justifyContent="space-between">
      <Card elevation="1" padding="l">
        <Stat
          size="l"
          label="Paid this month"
          value={<Dollars value={48250} />}
          change="+12%"
          trend="up"
          chart={
            <Sparkline
              aria-label="Paid per week"
              data={[12, 15, 14, 19, 18, 24, 23, 31]}
              height={64}
            />
          }
        />
      </Card>
      <Card elevation="1" padding="l">
        <Stack horizontal alignItems="center" spacing="m">
          <CircularProgress
            aria-label="Goal for the year"
            size={72}
            thickness={8}
            value={82}
          >
            <strong>82%</strong>
          </CircularProgress>
          <Stat label="Left to the goal" value={<Dollars value={9410} />} />
        </Stack>
      </Card>
    </Stack>
  );
}

/* Wall Street: a watchlist */

const stocks = [
  { id: 'FJRD', price: 412.6, change: 2.41, data: [3, 4, 4, 6, 5, 7, 8, 9] },
  { id: 'KRLL', price: 88.12, change: -1.08, data: [9, 8, 8, 6, 7, 5, 5, 4] },
  { id: 'NRDK', price: 1204, change: 0.62, data: [4, 5, 4, 5, 6, 5, 6, 7] },
  { id: 'SALM', price: 57.35, change: 5.9, data: [2, 2, 3, 3, 5, 6, 8, 9] },
  { id: 'SKOG', price: 231.8, change: -0.44, data: [6, 7, 6, 6, 5, 6, 5, 5] },
  { id: 'VIND', price: 19.02, change: 3.17, data: [3, 3, 4, 5, 4, 6, 7, 7] },
];

function Watchlist() {
  return (
    <Panel padding="none">
      <SmartTable
        caption="Watchlist"
        items={stocks}
        defaultSortColumns={['id']}
        columns={[
          {
            id: 'id',
            header: 'Ticker',
            renderCell: (stock) => <strong>{stock.id}</strong>,
          },
          {
            id: 'data',
            header: 'Today',
            sort: false,
            width: 34,
            renderCell: (stock) => (
              <Sparkline
                aria-label={`${stock.id} today`}
                data={stock.data}
                height={22}
              />
            ),
          },
          {
            id: 'price',
            header: 'Last',
            align: 'right',
            renderCell: (stock) => stock.price.toFixed(2),
          },
          {
            id: 'change',
            header: '%',
            align: 'right',
            renderCell: (stock) => (
              <span
                style={{
                  color: `var(--colors-${stock.change > 0 ? 'success' : 'danger'}-text)`,
                }}
              >
                {stock.change > 0 && '+'}
                {stock.change.toFixed(2)}
              </span>
            ),
          },
        ]}
      />
    </Panel>
  );
}

function Order() {
  return (
    <Stack spacing="m" justifyContent="space-between">
      <Panel>
        <Stat
          size="l"
          label="FJRD"
          value="412.60"
          change="+2.41%"
          trend="up"
          chart={
            <Sparkline
              aria-label="Traded per hour"
              variant="bar"
              height={56}
              data={[5, 8, 6, 9, 12, 7, 10, 14, 11, 16, 13, 18]}
            />
          }
        />
      </Panel>
      <Panel>
        <Stack spacing="s">
          <Stack horizontal spacing="s">
            <Input label="Shares" defaultValue="250" />
            <Input label="Limit" defaultValue="410.00" />
          </Stack>
          <Stack horizontal spacing="s">
            <Button style={{ flex: 1 }}>Buy</Button>
            <Button style={{ flex: 1 }} variant="outlined" intent="danger">
              Sell
            </Button>
          </Stack>
        </Stack>
      </Panel>
    </Stack>
  );
}

/* Porcelain: a tea shop */

function Teapot() {
  return (
    <Panel elevation="1" padding="l">
      <Stack spacing="m" justifyContent="space-between">
        <Stack spacing="xs">
          <Stack horizontal alignItems="center" justifyContent="space-between">
            <Rating aria-label="Rating" value={5} />
            <Badge intent="success">In stock</Badge>
          </Stack>
          <Text as="h2" variant="title1" weight="bold">
            Cobalt teapot
          </Text>
          <Text muted>Painted by hand, with a thin gold rim.</Text>
        </Stack>
        <Choice
          label="Size"
          options={['0.5 l', '0.8 l', '1.2 l']}
          initial="0.8 l"
        />
        <Stack horizontal alignItems="center" spacing="m">
          <Counter label="Amount" defaultValue={1} min={1} max={9} />
          <Button style={{ flex: 1 }} startIcon={<LuShoppingBag />}>
            Add to bag
          </Button>
        </Stack>
      </Stack>
    </Panel>
  );
}

function TeaOrder() {
  return (
    <Panel elevation="1" padding="l">
      <Stack spacing="m">
        <Text as="h2" variant="title3" weight="bold">
          Your bag
        </Text>
        <DescriptionList alignValues="end" divided>
          <DescriptionItem label="Two cups">
            <Dollars value={36} />
          </DescriptionItem>
          <DescriptionItem label="Sugar bowl">
            <Dollars value={24} />
          </DescriptionItem>
          <DescriptionItem label="Shipping">Free</DescriptionItem>
          <DescriptionItem label="Total">
            <strong>
              <Dollars value={60} />
            </strong>
          </DescriptionItem>
        </DescriptionList>
        <Button variant="outlined">Check out</Button>
      </Stack>
    </Panel>
  );
}

/* Pit Lane: the race */

const drivers = [
  { name: 'Ines Moreau', gap: 'Leader', status: null },
  { name: 'Theo Falk', gap: '+1.204', status: null },
  { name: 'Yuki Arai', gap: '+3.871', status: 'Pit' },
  { name: 'Sam Okoro', gap: '+9.446', status: null },
];

function RaceOrder() {
  return (
    <Panel elevation="1" padding="l">
      <Stack spacing="m">
        <Stack horizontal alignItems="center" justifyContent="space-between">
          <Text as="h2" variant="title2">
            Lap 42 of 58
          </Text>
          <LuFlag aria-hidden size={24} />
        </Stack>
        <ProgressBar value={42 / 58} aria-label="Laps" />
        <ListGroup flush as="ol" aria-label="Race order">
          {drivers.map((driver, index) => (
            <ListGroupItem
              key={driver.name}
              start={
                <Text as="span" variant="title3" className={styles.position}>
                  {index + 1}
                </Text>
              }
              title={driver.name}
              end={
                <Stack horizontal inline alignItems="center" spacing="s">
                  {driver.status && (
                    <Badge intent="warning">{driver.status}</Badge>
                  )}
                  <span className={styles.numbers}>{driver.gap}</span>
                </Stack>
              }
            />
          ))}
        </ListGroup>
      </Stack>
    </Panel>
  );
}

function PitStop() {
  return (
    <Panel elevation="1" padding="l">
      <Stack spacing="m">
        <Text as="h2" variant="title3">
          Next stop
        </Text>
        <SegmentedControl
          aria-label="Tires"
          defaultValue="medium"
          fullWidth
          options={[
            { value: 'soft', label: 'Soft' },
            { value: 'medium', label: 'Medium' },
            { value: 'hard', label: 'Hard' },
          ]}
        />
        <Switch defaultChecked labelPosition="start">
          New front wing
        </Switch>
        <Switch labelPosition="start">Add fuel</Switch>
        <Button size="l">Box this lap</Button>
      </Stack>
    </Panel>
  );
}

/* Melon Soda: order a float */

function Float() {
  const [toppings, setToppings] = useState(['cherry', 'cream']);

  return (
    <Panel elevation="1" padding="l">
      <Stack spacing="m">
        <Text as="h2" variant="title2">
          Build your float
        </Text>
        <Choice
          label="Size"
          options={['Small', 'Large', 'Huge']}
          initial="Large"
        />
        <CheckboxGroup
          variant="chips"
          name="toppings"
          aria-label="Toppings"
          value={toppings}
          onChange={setToppings}
        >
          <Checkbox value="cherry">Cherry</Checkbox>
          <Checkbox value="cream">Ice cream</Checkbox>
          <Checkbox value="mint">Mint</Checkbox>
          <Checkbox value="lime">Lime</Checkbox>
        </CheckboxGroup>
        <Stack horizontal alignItems="center" spacing="m">
          <Counter label="Floats" defaultValue={2} min={1} max={9} />
          <Button style={{ flex: 1 }}>Order</Button>
        </Stack>
      </Stack>
    </Panel>
  );
}

function FloatStatus() {
  return (
    <Panel elevation="1" padding="l">
      <Stack spacing="m" alignItems="center">
        <CircularProgress
          aria-label="Your order"
          size={132}
          thickness={12}
          value={70}
          color="var(--colors-primary)"
        >
          <Text as="span" variant="title2" weight="bold">
            3 min
          </Text>
        </CircularProgress>
        <Text as="h2" variant="title3">
          Almost ready
        </Text>
        <Text muted>We are adding the cherry.</Text>
      </Stack>
    </Panel>
  );
}

/* Synthwave: a mixer */

const channels = [
  { name: 'Bass', value: 78 },
  { name: 'Lead', value: 54 },
  { name: 'Drums', value: 88 },
];

function Mixer() {
  return (
    <Panel elevation="1" padding="l">
      <Stack spacing="m" justifyContent="space-between">
        <Stack horizontal alignItems="center" justifyContent="space-between">
          <Text as="h2" variant="title2">
            Night drive
          </Text>
          <Badge pill>118 bpm</Badge>
        </Stack>
        {channels.map((channel) => (
          <Stack key={channel.name} spacing="xs">
            <Stack horizontal justifyContent="space-between">
              <span>{channel.name}</span>
              <Text as="span" muted className={styles.numbers}>
                {channel.value}
              </Text>
            </Stack>
            <Slider aria-label={channel.name} defaultValue={channel.value} />
          </Stack>
        ))}
        <SegmentedControl
          aria-label="Pattern"
          defaultValue="b"
          fullWidth
          options={[
            { value: 'a', label: 'Intro' },
            { value: 'b', label: 'Verse' },
            { value: 'c', label: 'Drop' },
          ]}
        />
      </Stack>
    </Panel>
  );
}

function Tracks() {
  return (
    <Panel elevation="1" padding="l">
      <Stack spacing="m">
        <ListGroup flush aria-label="Tracks">
          <ListGroupItem
            start={<LuMusic aria-hidden size={20} />}
            title="Neon coast"
            end="3:42"
          />
          <ListGroupItem
            start={<LuMusic aria-hidden size={20} />}
            title="Chrome heart"
            end="4:08"
          />
          <ListGroupItem
            start={<LuMusic aria-hidden size={20} />}
            title="Last arcade"
            end="2:57"
          />
        </ListGroup>
        <Switch defaultChecked labelPosition="start">
          Reverb
        </Switch>
        <Switch labelPosition="start">Tape noise</Switch>
        <Button>Export mix</Button>
      </Stack>
    </Panel>
  );
}

/* Retro OS: windows on a desktop */

function Window({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: ComponentType<{ 'aria-hidden': boolean }>;
  children: ReactNode;
}) {
  return (
    <Panel elevation="2" padding="xs">
      <div className={styles.titleBar}>
        <Icon aria-hidden />
        <span>{title}</span>
        <button type="button" aria-label={`Close ${title}`}>
          <LuX aria-hidden />
        </button>
      </div>
      <div className={styles.window}>{children}</div>
    </Panel>
  );
}

function UploadFiles() {
  return (
    <Window title="Uploading 3 items" icon={LuFolder}>
      <Stack spacing="m">
        <UploadList
          aria-label="Files"
          items={[
            { id: 1, name: 'homework.doc', size: 48_000, status: 'done' },
            {
              id: 2,
              name: 'mixtape.mp3',
              size: 3_900_000,
              status: 'uploading',
              progress: 0.62,
            },
            {
              id: 3,
              name: 'holiday.bmp',
              size: 1_200_000,
              status: 'uploading',
              progress: 0.2,
            },
          ]}
        />
        <Stack horizontal justifyContent="flex-end" spacing="s">
          <Button variant="outlined">Pause</Button>
          <Button>Hide</Button>
        </Stack>
      </Stack>
    </Window>
  );
}

function DiskFull() {
  return (
    <Window title="Drive C:" icon={LuHardDrive}>
      <Stack spacing="m">
        <Stack horizontal spacing="m" alignItems="center">
          <LuTriangleAlert aria-hidden size={40} style={{ flexShrink: 0 }} />
          <Text>Your disk is almost full. Make some room?</Text>
        </Stack>
        <ProgressBar value={0.93} aria-label="Disk space used" />
        <Checkbox defaultChecked>Empty the trash</Checkbox>
        <Checkbox>Delete old games</Checkbox>
        <Stack horizontal justifyContent="flex-end" spacing="s">
          <Button variant="outlined">No</Button>
          <Button>Yes</Button>
        </Stack>
      </Stack>
    </Window>
  );
}

/* Art Deco: a hotel */

const may = (day: number) => new Date(2027, 4, day);

function Stay() {
  const [stay, setStay] = useState<{ start: Date; end: Date } | null>({
    start: may(12),
    end: may(20),
  });

  return (
    <Panel elevation="1" padding="l">
      <DateRangeCalendar
        aria-label="Your stay"
        style={{ marginInline: 'auto' }}
        value={stay}
        onChange={(value) => setStay(value as typeof stay)}
      />
    </Panel>
  );
}

function Reservation() {
  return (
    <Panel elevation="1" padding="l">
      <Stack spacing="m">
        <Text as="h2" variant="title2" weight="bold">
          Grand Hotel
        </Text>
        <Select label="Room" defaultValue="suite">
          <option value="suite">Corner suite</option>
          <option value="double">Double room</option>
        </Select>
        <DescriptionList alignValues="end" divided>
          <DescriptionItem label="8 nights">
            <Dollars value={2320} />
          </DescriptionItem>
          <DescriptionItem label="Breakfast">Included</DescriptionItem>
          <DescriptionItem label="Late check-out">Free</DescriptionItem>
        </DescriptionList>
        <Button>Reserve</Button>
      </Stack>
    </Panel>
  );
}

/* Clay: a smart home */

function Home() {
  return (
    <Panel elevation="1" padding="l">
      <Stack spacing="m">
        <Stack horizontal alignItems="center" justifyContent="space-between">
          <Text as="h2" variant="title2" weight="bold">
            Living room
          </Text>
          <LuCloudSun aria-hidden size={26} />
        </Stack>
        <ListGroup flush aria-label="Devices">
          <ListGroupItem
            start={<LuLamp aria-hidden size={22} />}
            title="Floor lamp"
            end={<Switch defaultChecked aria-label="Floor lamp" />}
          />
          <ListGroupItem
            start={<LuSpeaker aria-hidden size={22} />}
            title="Speakers"
            end={<Switch defaultChecked aria-label="Speakers" />}
          />
          <ListGroupItem
            start={<LuThermometer aria-hidden size={22} />}
            title="Floor heating"
            end={<Switch aria-label="Floor heating" />}
          />
        </ListGroup>
        <Stack spacing="xs">
          <Stack horizontal justifyContent="space-between">
            <span>Light</span>
            <Text as="span" muted>
              65%
            </Text>
          </Stack>
          <Slider aria-label="Light" defaultValue={65} />
        </Stack>
      </Stack>
    </Panel>
  );
}

function Heat() {
  return (
    <Panel elevation="1" padding="l">
      <Stack spacing="l" alignItems="center">
        <CircularProgress
          aria-label="Temperature"
          aria-valuetext="21 degrees"
          size={168}
          thickness={14}
          value={64}
          color="var(--colors-primary)"
        >
          <Text as="span" variant="large-title" weight="bold">
            21°
          </Text>
        </CircularProgress>
        <SegmentedControl
          aria-label="Mode"
          defaultValue="home"
          fullWidth
          options={[
            { value: 'home', label: 'Home' },
            { value: 'away', label: 'Away' },
            { value: 'night', label: 'Night' },
          ]}
        />
      </Stack>
    </Panel>
  );
}

/* Brutalist: log in */

function Code() {
  return (
    <Panel elevation="1" padding="l">
      <Stack spacing="m">
        <Text as="h2" variant="title1" weight="bold">
          Is it you?
        </Text>
        <OtpInput
          label="Code"
          hint="We sent it to kari@example.com"
          defaultValue="4071"
        />
        <Checkbox defaultChecked>Trust this laptop</Checkbox>
        <Button size="l">Log in</Button>
      </Stack>
    </Panel>
  );
}

function Help() {
  return (
    <Stack spacing="l">
      <Alert intent="warning" title="Two tries left">
        Then you must wait an hour.
      </Alert>
      <Panel elevation="1">
        <Accordion initialIndex={0}>
          <AccordionRow title="No code?">
            Look in your spam folder, or ask for a new one.
          </AccordionRow>
          <AccordionRow title="New phone?">Use a backup code.</AccordionRow>
        </Accordion>
      </Panel>
    </Stack>
  );
}

/* Broadsheet: a newspaper */

function News() {
  return (
    <Stack spacing="m">
      <Text as="h2" className={styles.masthead}>
        The Daily Render
      </Text>
      <Tabs defaultSelectedId="news">
        <TabList aria-label="Sections">
          <Tab to="news">News</Tab>
          <Tab to="culture">Culture</Tab>
          <Tab to="weather">Weather</Tab>
        </TabList>
        <TabPanel id="news">
          <Stack spacing="s">
            <Text as="h3" variant="title1" weight="normal">
              Button seen in many colors
            </Text>
            <Text className={styles.article}>
              Readers across the country report the same button in every shade.
              “It was round in the morning and square at noon,” says one
              witness. Experts point to the theme. The button did not want to
              comment, but it did respond to a click.
            </Text>
          </Stack>
        </TabPanel>
        <TabPanel id="culture">Nothing today.</TabPanel>
        <TabPanel id="weather">Rain in Bergen.</TabPanel>
      </Tabs>
    </Stack>
  );
}

function Subscribe() {
  return (
    <Panel elevation="1" padding="l">
      <Stack spacing="m">
        <Text as="h2" variant="title2" weight="normal">
          Get it by mail
        </Text>
        <Text muted>Five minutes to read, and no ads.</Text>
        <Input
          type="email"
          label="Email"
          defaultValue="kari@example.com"
          name="email"
        />
        <Checkbox defaultChecked>Only on Sundays</Checkbox>
        <Button>Subscribe</Button>
      </Stack>
    </Panel>
  );
}

/* Blueprint: a cabin */

function FloorPlan() {
  return (
    <Panel padding="l">
      <Stack spacing="m">
        <Stack horizontal alignItems="center" justifyContent="space-between">
          <Text as="h2" variant="title2" weight="bold">
            Cabin 04
          </Text>
          <Badge intent="warning">Draft</Badge>
        </Stack>
        <svg
          className={styles.floorPlan}
          viewBox="0 0 360 168"
          role="img"
          aria-label="Floor plan with three rooms"
        >
          <path d="M8 8H352V160H232M192 160H8V8M136 8V60M136 96V160M136 96H60M24 96H8M248 8V84M248 128V160" />
          <path d="M192 160A40 40 0 0 1 232 120V160M136 60A36 36 0 0 1 100 96M24 96A36 36 0 0 1 60 60V96" />
          <path d="M270 28H332V72H270ZM156 28H226V50H156ZM28 116H56V146H28Z" />
          <text x="72" y="42">
            Bed
          </text>
          <text x="192" y="90">
            Living
          </text>
          <text x="300" y="120">
            Kitchen
          </text>
          <text x="94" y="134">
            Bath
          </text>
        </svg>
        <SegmentedControl
          aria-label="Floor"
          defaultValue="ground"
          fullWidth
          options={[
            { value: 'ground', label: 'Ground' },
            { value: 'loft', label: 'Loft' },
            { value: 'site', label: 'Site' },
          ]}
        />
      </Stack>
    </Panel>
  );
}

function CabinFacts() {
  return (
    <Panel padding="l">
      <Stack spacing="m">
        <DescriptionList alignValues="end" divided>
          <DescriptionItem label="Area">64 m²</DescriptionItem>
          <DescriptionItem label="Height">3.2 m</DescriptionItem>
          <DescriptionItem label="Beds">4</DescriptionItem>
        </DescriptionList>
        <Divider horizontal />
        <Checkbox defaultChecked>Show measures</Checkbox>
        <Checkbox defaultChecked>Snap to grid</Checkbox>
        <Button startIcon={<LuSave />}>Save drawing</Button>
      </Stack>
    </Panel>
  );
}

export const scenes: readonly PromoScene[] = [
  {
    theme: 'default',
    columns: '1.25fr 1fr',
    zoom: 1.08,
    tileZoom: 0.86,
    Main: Invoices,
    Aside: InvoiceNumbers,
  },
  {
    theme: 'synthwave',
    columns: '1.25fr 1fr',
    zoom: 1.2,
    Main: Mixer,
    Aside: Tracks,
  },
  {
    theme: 'porcelain',
    columns: '1.25fr 1fr',
    zoom: 1.2,
    Main: Teapot,
    Aside: TeaOrder,
  },
  {
    theme: 'wall-street',
    columns: '1.35fr 1fr',
    zoom: 1.14,
    tileZoom: 0.82,
    Main: Watchlist,
    Aside: Order,
  },
  {
    theme: 'melon-soda',
    columns: '1.35fr 1fr',
    zoom: 1.2,
    Main: Float,
    Aside: FloatStatus,
  },
  {
    theme: 'retro-os',
    columns: '1.15fr 1fr',
    zoom: 1.12,
    Main: UploadFiles,
    Aside: DiskFull,
  },
  {
    theme: 'art-deco',
    columns: '396px 1fr',
    zoom: 0.98,
    tileZoom: 0.8,
    Main: Stay,
    Aside: Reservation,
  },
  {
    theme: 'pit-lane',
    columns: '1.2fr 1fr',
    zoom: 1.2,
    Main: RaceOrder,
    Aside: PitStop,
  },
  {
    theme: 'clay',
    columns: '1.25fr 1fr',
    zoom: 1.2,
    Main: Home,
    Aside: Heat,
  },
  {
    theme: 'broadsheet',
    columns: '1.5fr 1fr',
    zoom: 1.2,
    Main: News,
    Aside: Subscribe,
  },
  {
    theme: 'blueprint',
    columns: '1.35fr 1fr',
    zoom: 1.12,
    Main: FloorPlan,
    Aside: CabinFacts,
  },
  {
    theme: 'brutalist',
    columns: '1.15fr 1fr',
    zoom: 1.16,
    Main: Code,
    Aside: Help,
  },
];
