import playgroundStyles from './storybook/Playground.module.scss';

import { useId, useState } from 'react';
import {
  HiOutlineAdjustmentsHorizontal,
  HiOutlineCog6Tooth,
  HiOutlineQuestionMarkCircle,
} from 'react-icons/hi2';

import { Badge } from './Badge';
import { Button } from './Button';
import { Checkbox } from './Checkbox';
import { CheckboxGroup } from './CheckboxGroup';
import { Label } from './Form';
import { Input } from './Input';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Panel } from './Panel';
import { Popover, type PopoverPlacement } from './Popover';
import { SearchInput } from './SearchInput';
import { SegmentedControl } from './SegmentedControl';
import { Select } from './Select';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export function Playground() {
  const [placement, setPlacement] =
    useState<NonNullable<PopoverPlacement>>('bottom');
  const [arrow, setArrow] = useState(true);
  const [title, setTitle] = useState(true);

  const code = jsx(
    'Popover',
    [
      title && 'title="Opening hours"',
      placement !== 'bottom' && `placement="${placement}"`,
      arrow && 'arrow',
      'content={<p>Mon–Fri 10–18, Sat 10–16</p>}',
    ],
    '<Button variant="outlined">Opening hours</Button>',
  );

  return (
    <>
      <Intro>
        A Popover shows a small panel next to a button: a few filters, a short
        form or some extra facts. It opens on click or tap, and closes with
        Escape or a click outside. For a short label on hover, use a Tooltip. A
        title names the panel for screen readers, even when it is a count of
        zero.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Placement">
              <Toggles
                name="placement"
                value={placement}
                onChange={setPlacement}
                options={[
                  ['top', 'Top'],
                  ['right', 'Right'],
                  ['bottom', 'Bottom'],
                  ['left', 'Left'],
                ]}
              />
            </Control>
            <Switch
              checked={arrow}
              onChange={(e) => setArrow(e.currentTarget.checked)}
            >
              Arrow
            </Switch>
            <Switch
              checked={title}
              onChange={(e) => setTitle(e.currentTarget.checked)}
            >
              Title
            </Switch>
          </>
        }
      >
        <Stack alignItems="center" justifyContent="center" padding="xl">
          <Popover
            title={title ? 'Opening hours' : undefined}
            placement={placement}
            arrow={arrow}
            content={<p>Mon–Fri 10–18, Sat 10–16</p>}
          >
            <Button variant="outlined">Opening hours</Button>
          </Popover>
        </Stack>
      </PlaygroundLayout>
    </>
  );
}

const PRODUCTS = [
  { name: 'Wool sweater', town: 'Oslo', status: 'for-sale', price: 'kr 899' },
  {
    name: 'Oak dining table',
    town: 'Bergen',
    status: 'sold',
    price: 'kr 2 400',
  },
  { name: 'Ski boots, 42', town: 'Oslo', status: 'for-sale', price: 'kr 650' },
  { name: 'Bicycle', town: 'Trondheim', status: 'reserved', price: 'kr 1 800' },
];

const STATUS_LABELS: Record<string, string> = {
  'for-sale': 'For sale',
  reserved: 'Reserved',
  sold: 'Sold',
};

/**
 * Filters in a toolbar. The popover holds the filters, and the button shows
 * how many are on. The popover is controlled, so
 * “Show results” can close it.
 */
export function FilterToolbar() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState(['for-sale', 'reserved']);
  const [town, setTown] = useState('');

  const count = (status.length < 3 ? 1 : 0) + (town ? 1 : 0);
  const items = PRODUCTS.filter(
    (product) =>
      status.includes(product.status) &&
      (!town || product.town === town) &&
      product.name.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <Stack spacing="m" style={{ maxWidth: 560 }}>
      <Stack horizontal spacing="s" alignItems="end">
        <SearchInput
          label="Search"
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
          style={{ flex: 1 }}
        />
        <Popover
          open={open}
          onOpenChange={setOpen}
          title="Filters"
          placement="bottom-end"
          content={
            <Stack spacing="m" style={{ minWidth: 240 }}>
              <CheckboxGroup
                name="status"
                aria-label="Status"
                value={status}
                onChange={setStatus}
              >
                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                  <Checkbox key={value} value={value}>
                    {label}
                  </Checkbox>
                ))}
              </CheckboxGroup>
              <Select
                label="Town"
                value={town}
                onChange={(e) => setTown(e.currentTarget.value)}
              >
                <option value="">All towns</option>
                <option>Oslo</option>
                <option>Bergen</option>
                <option>Trondheim</option>
              </Select>
              <Stack horizontal spacing="s">
                <Button onClick={() => setOpen(false)}>Show results</Button>
                <Button
                  variant="text"
                  onClick={() => {
                    setStatus(Object.keys(STATUS_LABELS));
                    setTown('');
                  }}
                >
                  Clear
                </Button>
              </Stack>
            </Stack>
          }
        >
          <Button
            variant="outlined"
            startIcon={<HiOutlineAdjustmentsHorizontal />}
          >
            Filters
            {count > 0 && <Badge pill>{count}</Badge>}
          </Button>
        </Popover>
      </Stack>
      <ListGroup>
        {items.map((product) => (
          <ListGroupItem
            key={product.name}
            title={product.name}
            description={`${product.town} · ${STATUS_LABELS[product.status]}`}
            end={product.price}
          />
        ))}
        {items.length === 0 && (
          <ListGroupItem className="dmk-text-muted">
            Nothing matches the filters.
          </ListGroupItem>
        )}
      </ListGroup>
    </Stack>
  );
}

/**
 * Help next to a field label. The help button sits outside the label, so it
 * is not read as part of the field name.
 */
export function FieldHelp() {
  const id = useId();

  return (
    <div style={{ maxWidth: 360 }}>
      <Stack horizontal spacing="xs" alignItems="center" marginBottom="xs">
        <Label htmlFor={id} style={{ width: 'auto', paddingBottom: 0 }}>
          Organisation number
        </Label>
        <Popover
          arrow
          placement="top"
          title="Organisation number"
          content={
            <p>
              Nine digits, given by Brønnøysundregistrene. You find it on
              invoices and on proff.no.
            </p>
          }
        >
          <Button
            variant="text"
            size={['m', 's', 's']}
            icon={<HiOutlineQuestionMarkCircle />}
            aria-label="About organisation number"
          />
        </Popover>
      </Stack>
      <Input id={id} inputMode="numeric" placeholder="123 456 789" />
    </div>
  );
}

/** A share panel. The Copy button gives feedback in place. */
export function ShareLink() {
  const [copied, setCopied] = useState(false);
  const url = 'https://løpeklubben.no/turer/sognsvann-rundt';

  return (
    <Popover
      title="Share the route"
      onOpenChange={() => setCopied(false)}
      content={
        <Stack spacing="s">
          <Input label="Link" readOnly value={url} />
          <div>
            <Button
              variant="outlined"
              onClick={() => {
                void navigator.clipboard?.writeText(url);
                setCopied(true);
              }}
            >
              {copied ? 'Copied' : 'Copy link'}
            </Button>
          </div>
        </Stack>
      }
    >
      <Button>Share</Button>
    </Popover>
  );
}

/**
 * Settings behind a cog, in a Panel. The Panel cuts its content off at the
 * rounded corners, but the popover is in a portal, so it is shown in full,
 * also at the bottom edge of the Panel.
 */
export function SettingsInPanel() {
  const [goal, setGoal] = useState('3:30:00');
  const [unit, setUnit] = useState('min/km');
  const seconds = goal
    .split(':')
    .reduce((total, part) => total * 60 + (Number(part) || 0), 0);
  const perKm = seconds / 42.195;
  // Round first, so 299.6 seconds is 5:00 and not 4:60.
  const rounded = Math.round(perKm);
  const pace =
    unit === 'min/km'
      ? `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')} min/km`
      : `${perKm ? (3600 / perKm).toFixed(1) : '0.0'} km/h`;

  return (
    <Panel style={{ maxWidth: 360 }}>
      <Stack spacing="s">
        <Input
          label="Marathon goal"
          value={goal}
          onChange={(e) => setGoal(e.currentTarget.value)}
        />
        <Stack horizontal spacing="s" alignItems="center">
          <span style={{ flex: 1 }}>
            Pace: <strong>{pace}</strong>
          </span>
          <Popover
            placement="bottom-end"
            title="Settings"
            content={
              <SegmentedControl
                className={playgroundStyles.segments}
                aria-label="Speed unit"
                value={unit}
                onChange={setUnit}
                options={[
                  { value: 'min/km', label: 'min/km' },
                  { value: 'km/h', label: 'km/h' },
                ]}
              />
            }
          >
            <Button variant="text" aria-label="Settings">
              <HiOutlineCog6Tooth aria-hidden />
            </Button>
          </Popover>
        </Stack>
      </Stack>
    </Panel>
  );
}
