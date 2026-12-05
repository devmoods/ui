import { useState } from 'react';

import { Badge } from './Badge';
import { Card } from './Card';
import { DescriptionItem, DescriptionList } from './DescriptionList';
import { Divider } from './Divider';
import { Stack } from './Layout';
import { Money } from './Money';
import { Panel } from './Panel';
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
  const [horizontal, setHorizontal] = useState(true);
  const [divided, setDivided] = useState(false);
  const [alignValues, setAlignValues] = useState<'start' | 'end'>('start');

  const code = jsx(
    'DescriptionList',
    [
      !horizontal && 'horizontal={false}',
      divided && 'divided',
      alignValues !== 'start' && 'alignValues="end"',
    ],
    '<DescriptionItem label="Make">Volvo</DescriptionItem>\n<DescriptionItem label="Model">V90 Cross Country</DescriptionItem>\n…',
  );

  return (
    <>
      <Intro>
        A DescriptionList shows pairs of labels and values, like the details of
        a product, an order or a car. It uses <code>dl</code>, so screen readers
        read each label with its value.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Labels">
              <Toggles
                name="layout"
                value={horizontal ? 'left' : 'above'}
                onChange={(value) => setHorizontal(value === 'left')}
                options={[
                  ['left', 'On the left'],
                  ['above', 'Above'],
                ]}
              />
            </Control>
            <Control label="Values">
              <Toggles
                name="align"
                value={alignValues}
                onChange={setAlignValues}
                options={[
                  ['start', 'Start'],
                  ['end', 'End'],
                ]}
              />
            </Control>
            <Switch
              checked={divided}
              onChange={(e) => setDivided(e.currentTarget.checked)}
            >
              Lines between rows
            </Switch>
          </>
        }
      >
        <Panel style={{ maxWidth: 420 }}>
          <DescriptionList
            horizontal={horizontal}
            divided={divided}
            alignValues={alignValues}
          >
            <DescriptionItem label="Make">Volvo</DescriptionItem>
            <DescriptionItem label="Model">V90 Cross Country</DescriptionItem>
            <DescriptionItem label="Registration">EK 12345</DescriptionItem>
            <DescriptionItem label="Next service">
              <Badge intent="warning" pill>
                In 3 weeks
              </Badge>
            </DescriptionItem>
            <DescriptionItem label="Notes">
              New tyres in March. Small scratch on the rear bumper.
            </DescriptionItem>
          </DescriptionList>
        </Panel>
      </PlaygroundLayout>
    </>
  );
}

/** The totals on an invoice or a receipt, with the values at the end. */
export function Totals() {
  return (
    <Panel style={{ maxWidth: 360 }}>
      <Stack spacing="s">
        <DescriptionList alignValues="end">
          <DescriptionItem label="Subtotal">
            <Money value={2000} />
          </DescriptionItem>
          <DescriptionItem label="VAT 25%">
            <Money value={500} />
          </DescriptionItem>
          <DescriptionItem label="Shipping">
            <Money value={99} />
          </DescriptionItem>
        </DescriptionList>
        <Divider horizontal />
        <DescriptionList alignValues="end">
          <DescriptionItem label={<strong>Total</strong>}>
            <strong>
              <Money value={2599} />
            </strong>
          </DescriptionItem>
        </DescriptionList>
      </Stack>
    </Panel>
  );
}

/**
 * An order page. `horizontal={[false, true, true]}` puts the labels above
 * the values on phones, where there is no room next to them, and on the
 * left from tablets up.
 */
export function Responsive() {
  return (
    <Card title="Order #1042" style={{ maxWidth: 560 }}>
      <DescriptionList horizontal={[false, true, true]} divided>
        <DescriptionItem label="Placed">12 Nov 2026, 14:32</DescriptionItem>
        <DescriptionItem label="Customer">Kari Nordmann</DescriptionItem>
        <DescriptionItem label="Address">Storgata 1, 0155 Oslo</DescriptionItem>
        <DescriptionItem label="Status">
          <Badge intent="success" pill>
            Sent
          </Badge>
        </DescriptionItem>
      </DescriptionList>
    </Card>
  );
}
