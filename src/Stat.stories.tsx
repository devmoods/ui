import { useState } from 'react';

import { Card } from './Card';
import { formatNumber } from './format/number';
import { Grid } from './Grid';
import { Money } from './Money';
import { Panel } from './Panel';
import { Sparkline } from './Sparkline';
import { Stat, type StatTrend } from './Stat';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'layout';

const PRICES = [212, 215, 213, 219, 224, 221, 226, 230, 228, 234, 238, 236];

export function Playground() {
  const [trend, setTrend] = useState<StatTrend>('up');
  const [upIsGood, setUpIsGood] = useState(true);
  const [size, setSize] = useState<'s' | 'm' | 'l'>('m');
  const [chart, setChart] = useState(true);

  const code = jsx('Stat', [
    'label="Total value"',
    'value={<Money value={1284500} fractionDigits={0} />}',
    `change="${trend === 'down' ? '−2.4%' : trend === 'up' ? '+2.4%' : '0%'}"`,
    `trend="${trend}"`,
    !upIsGood && 'upIsGood={false}',
    'description="Since last week"',
    chart &&
      'chart={<Sparkline data={prices} aria-label="Value, last 12 weeks" />}',
    size !== 'm' && `size="${size}"`,
  ]);

  return (
    <>
      <Intro>
        A Stat shows one key number: what it is, the number, and how it has
        changed. The arrow is green when the change is good and red when it is
        bad. Set <code>upIsGood</code> to false for numbers where lower is
        better, like costs.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Trend">
              <Toggles
                name="trend"
                value={trend}
                onChange={setTrend}
                options={[
                  ['up', 'Up'],
                  ['flat', 'Flat'],
                  ['down', 'Down'],
                ]}
              />
            </Control>
            <Control label="Size">
              <Toggles
                name="size"
                value={size}
                onChange={setSize}
                options={[
                  ['s', 'S'],
                  ['m', 'M'],
                  ['l', 'L'],
                ]}
              />
            </Control>
            <Switch
              checked={upIsGood}
              onChange={(e) => setUpIsGood(e.currentTarget.checked)}
            >
              Up is good
            </Switch>
            <Switch
              checked={chart}
              onChange={(e) => setChart(e.currentTarget.checked)}
            >
              Chart
            </Switch>
          </>
        }
      >
        <Panel style={{ maxWidth: 320 }}>
          <Stat
            label="Total value"
            value={<Money value={1284500} fractionDigits={0} />}
            change={
              trend === 'down' ? '−2.4%' : trend === 'up' ? '+2.4%' : '0%'
            }
            trend={trend}
            upIsGood={upIsGood}
            description="Since last week"
            chart={
              chart ? (
                <Sparkline
                  data={trend === 'down' ? [...PRICES].reverse() : PRICES}
                  formatValue={(value) => formatNumber(value)}
                  aria-label="Value, last 12 weeks"
                />
              ) : undefined
            }
            size={size}
          />
        </Panel>
      </PlaygroundLayout>
    </>
  );
}

/**
 * The top of a shop dashboard. Each number is in a `Card`, and `Grid`
 * wraps them on phones. Delivery time and returns are better when they go
 * down, so they set `upIsGood={false}`.
 */
export function KeyNumbers() {
  return (
    <Grid minItemWidth={180}>
      <Card>
        <Stat
          label="Orders today"
          value="24"
          change="+6"
          trend="up"
          description="vs. yesterday"
        />
      </Card>
      <Card>
        <Stat
          label="Sales this month"
          value={<Money value={48250} fractionDigits={0} />}
          change="+12%"
          trend="up"
          description="vs. last month"
        />
      </Card>
      <Card>
        <Stat
          label="Delivery time"
          value="1.8 days"
          change="−0.3"
          trend="down"
          upIsGood={false}
          description="Faster than last month"
        />
      </Card>
      <Card>
        <Stat
          label="Returns"
          value="3"
          change="+2"
          trend="up"
          upIsGood={false}
          description="vs. last month"
        />
      </Card>
    </Grid>
  );
}

/**
 * Counts per webhook event in an admin tool. Event names have no spaces,
 * and wrap in a small card instead of making the page scroll sideways.
 */
export function WebhookEvents() {
  return (
    <Grid minItemWidth={150}>
      <Card>
        <Stat
          size="s"
          label="payment_intent.succeeded"
          value="1 204"
          description="To https://hooks.fjellstua.no/payments/v2/stripe"
        />
      </Card>
      <Card>
        <Stat
          size="s"
          label="charge.dispute.funds_withdrawn"
          value="2"
          description="To https://hooks.fjellstua.no/payments/v2/stripe"
        />
      </Card>
    </Grid>
  );
}
