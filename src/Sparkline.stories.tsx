import { useState } from 'react';

import { Card } from './Card';
import { formatNumber } from './format/number';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Money } from './Money';
import { Sparkline } from './Sparkline';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'layout';

const WEEKS = Array.from({ length: 12 }, (_, i) => `Week ${i + 30}`);
const PRICES = [212, 215, 213, 219, 224, 221, 226, 230, 228, 234, 238, 236];
// Two weeks without trading data.
const PRICES_WITH_GAPS = PRICES.map((value, i) =>
  i === 3 || i === 8 ? NaN : value,
);

export function Playground() {
  const [variant, setVariant] = useState<'line' | 'bar'>('line');
  const [height, setHeight] = useState<'28' | '40' | '64'>('40');
  const [fromZero, setFromZero] = useState(false);
  const [gaps, setGaps] = useState(false);

  const code = jsx('Sparkline', [
    gaps ? 'data={[212, 215, 213, NaN, 224, …]}' : 'data={[212, 215, 213, …]}',
    'labels={weeks}',
    // The code shown in the story, not a template.
    // oxlint-disable-next-line no-template-curly-in-string
    'formatValue={(value) => `kr ${formatNumber(value)}`}',
    variant !== 'line' && `variant="${variant}"`,
    height !== '40' && `height={${height}}`,
    fromZero && variant === 'line' && 'min={0}',
    'aria-label="Share price, last 12 weeks"',
  ]);

  return (
    <>
      <Intro>
        A Sparkline is a small chart with no axes, for a trend next to a number.
        It fills the width of its parent. Use a line for change over time, and
        bars for amounts per day or week. Hover, touch or use the arrow keys to
        see each value with its label. Inside a dialog or popover, the first
        Escape hides the value even when you hover without clicking. A value
        that is not a number, like <code>NaN</code> for a week with no data, is
        left out. The line joins the points around it, and the bar is empty. An
        empty array leaves space for the chart and keeps your event handlers.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Variant">
              <Toggles
                name="variant"
                value={variant}
                onChange={setVariant}
                options={[
                  ['line', 'Line'],
                  ['bar', 'Bar'],
                ]}
              />
            </Control>
            <Control label="Height">
              <Toggles
                name="height"
                value={height}
                onChange={setHeight}
                options={[
                  ['28', '28'],
                  ['40', '40'],
                  ['64', '64'],
                ]}
              />
            </Control>
            <Switch
              checked={fromZero}
              disabled={variant === 'bar'}
              onChange={(e) => setFromZero(e.currentTarget.checked)}
            >
              Start the line at 0
            </Switch>
            <Switch
              checked={gaps}
              onChange={(e) => setGaps(e.currentTarget.checked)}
            >
              Weeks with no data
            </Switch>
          </>
        }
      >
        <div style={{ width: 240, maxWidth: '100%' }}>
          <Sparkline
            data={gaps ? PRICES_WITH_GAPS : PRICES}
            labels={WEEKS}
            formatValue={(value) => `kr ${formatNumber(value)}`}
            variant={variant}
            height={Number(height)}
            min={fromZero && variant === 'line' ? 0 : undefined}
            aria-label="Share price, last 12 weeks"
          />
        </div>
      </PlaygroundLayout>
    </>
  );
}

/** Stock prices in a list, with the trend next to the latest price. */
export function InAList() {
  const stocks = [
    { name: 'Equinor', price: 284.1, data: [270, 275, 272, 280, 279, 284] },
    { name: 'DNB', price: 211.4, data: [220, 218, 215, 214, 212, 211] },
    { name: 'Telenor', price: 128.9, data: [125, 127, 126, 128, 129, 129] },
  ];

  return (
    <ListGroup style={{ maxWidth: 420 }}>
      {stocks.map((stock) => (
        <ListGroupItem
          key={stock.name}
          title={stock.name}
          end={
            <Stack horizontal alignItems="center" spacing="m">
              <Sparkline
                data={stock.data}
                height={28}
                style={{ width: 80 }}
                formatValue={(value) => formatNumber(value)}
                aria-label={`${stock.name}, last 6 days`}
              />
              <Money value={stock.price} />
            </Stack>
          }
        />
      ))}
    </ListGroup>
  );
}

/** A month of daily orders in a narrow column. Drag across the bars to read each day. */
export function DailyOrders() {
  const orders = [
    8, 14, 9, 13, 19, 4, 6, 10, 15, 11, 22, 17, 5, 3, 12, 13, 16, 9, 18, 8, 2,
    15, 17, 21, 13, 24, 5, 4, 18, 22,
  ];
  return (
    <Card title="June orders" style={{ maxWidth: 320 }}>
      <Stack horizontal alignItems="center" justifyContent="space-between">
        <span className="dmk-text-title2">
          {orders.reduce((a, b) => a + b, 0)}
        </span>
        <Sparkline
          variant="bar"
          style={{ width: 90 }}
          height={48}
          data={orders}
          labels={orders.map((_, index) => `June ${index + 1}`)}
          aria-label="Orders per day in June"
        />
      </Stack>
    </Card>
  );
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
// The watch was charging on Thursday, so that day has no value.
const STEPS = [8240, 11030, 6410, NaN, 9870, 14520, 7300];

/**
 * Steps per day in a fitness app. Bars fit amounts per day. Thursday has
 * no data, so its bar is empty and reads "No value", instead of a zero
 * that looks like a lazy day.
 */
export function StepsThisWeek() {
  const total = STEPS.filter(Number.isFinite).reduce((a, b) => a + b, 0);
  return (
    <Card title="Steps this week" style={{ maxWidth: 320 }}>
      <Stack spacing="s">
        <p className="dmk-text-title2">{formatNumber(total)}</p>
        <Sparkline
          variant="bar"
          height={56}
          data={STEPS}
          labels={DAYS}
          formatValue={(value) => `${formatNumber(value)} steps`}
          aria-label="Steps per day, this week"
        />
      </Stack>
    </Card>
  );
}

const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const RESULT = [42_000, 18_500, -12_000, -31_500, 0, 27_000];

/**
 * Result per month for a small shop. Bars grow from zero: a profit goes up
 * and a loss goes down, so the worst month is the longest bar below the
 * line. November broke even, and shows as a thin bar on the line.
 */
export function ProfitAndLoss() {
  return (
    <Card title="Result, last 6 months" style={{ maxWidth: 320 }}>
      <Sparkline
        variant="bar"
        height={64}
        data={RESULT}
        labels={MONTHS}
        formatValue={(value) => `${formatNumber(value)} kr`}
        aria-label="Result per month, last 6 months"
      />
    </Card>
  );
}
