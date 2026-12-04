import { useState } from 'react';
import {
  HiOutlineArrowPath,
  HiOutlineCreditCard,
  HiOutlineTruck,
} from 'react-icons/hi2';

import { Accordion, AccordionRow } from './Accordion';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { DescriptionItem, DescriptionList } from './DescriptionList';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Panel } from './Panel';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';

export const category = 'layout';

export function Playground() {
  const [initial, setInitial] = useState<'none' | '0' | '1'>('0');

  const code = jsx(
    'Accordion',
    [initial !== 'none' && `initialIndex={${initial}}`],
    [
      '<AccordionRow title="How long does delivery take?">',
      '  2 to 4 work days in Norway.',
      '</AccordionRow>',
      '<AccordionRow title="Can I return an item?">',
      '  Yes, within 30 days.',
      '</AccordionRow>',
    ].join('\n'),
  );

  return (
    <>
      <Intro>
        An Accordion hides answers or details until the user asks for them. One
        row is open at a time. Use it for FAQs and for extra details that most
        people do not need.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <Control label="Open at start">
            <Toggles
              name="initial"
              value={initial}
              onChange={setInitial}
              options={[
                ['none', 'None'],
                ['0', 'First'],
                ['1', 'Second'],
              ]}
            />
          </Control>
        }
      >
        <Accordion
          key={initial}
          initialIndex={initial === 'none' ? undefined : Number(initial)}
        >
          <AccordionRow title="How long does delivery take?">
            2 to 4 work days in Norway.
          </AccordionRow>
          <AccordionRow title="Can I return an item?">
            Yes, within 30 days.
          </AccordionRow>
        </Accordion>
      </PlaygroundLayout>
    </>
  );
}

/** A help page for a shop. Icons in the titles make the topics easy to find. */
export function FaqPage() {
  return (
    <Stack spacing="m" style={{ maxWidth: 640 }}>
      <div>
        <h2 className="dmk-text-title2">Questions and answers</h2>
        <p className="dmk-text-muted">
          Can not find what you need? Write to us at hjelp@fjellbutikken.no.
        </p>
      </div>
      <Panel padding="none">
        <Accordion>
          <AccordionRow
            title={
              <span className="dmk-text-with-icon">
                <HiOutlineTruck aria-hidden /> How long does delivery take?
              </span>
            }
          >
            <p>
              We send orders from Lillehammer within one work day. Posten
              delivers in 2 to 4 work days. Northern Norway can take a day or
              two more.
            </p>
          </AccordionRow>
          <AccordionRow
            title={
              <span className="dmk-text-with-icon">
                <HiOutlineArrowPath aria-hidden /> Can I return an item?
              </span>
            }
          >
            <p>
              Yes. You have 30 days to return items that are not used. Print the
              return label from your order page, and put it on the box.
            </p>
          </AccordionRow>
          <AccordionRow
            title={
              <span className="dmk-text-with-icon">
                <HiOutlineCreditCard aria-hidden /> How can I pay?
              </span>
            }
          >
            <p>Vipps, card or invoice with Klarna.</p>
          </AccordionRow>
        </Accordion>
      </Panel>
    </Stack>
  );
}

/**
 * Rich titles. Put a summary in the title, so the user sees the most
 * important facts without opening the row.
 */
export function TrainingPlan() {
  const weeks = [
    {
      week: 'Week 1',
      km: '24 km',
      status: <Badge intent="success">Done</Badge>,
      runs: ['Easy run, 6 km', 'Intervals, 6 × 800 m', 'Long run, 12 km'],
    },
    {
      week: 'Week 2',
      km: '28 km',
      status: <Badge>This week</Badge>,
      runs: ['Easy run, 7 km', 'Tempo run, 8 km', 'Long run, 13 km'],
    },
    {
      week: 'Week 3',
      km: '32 km',
      status: null,
      runs: ['Easy run, 8 km', 'Hills, 8 × 200 m', 'Long run, 16 km'],
    },
  ];

  return (
    <Panel padding="none" style={{ maxWidth: 520 }}>
      <Accordion initialIndex={1}>
        {weeks.map((item) => (
          <AccordionRow
            key={item.week}
            title={
              <Stack horizontal spacing="s" alignItems="center">
                <strong>{item.week}</strong>
                <span className="dmk-text-muted">{item.km}</span>
                {item.status}
              </Stack>
            }
          >
            <ListGroup>
              {item.runs.map((run) => (
                <ListGroupItem key={run}>{run}</ListGroupItem>
              ))}
            </ListGroup>
          </AccordionRow>
        ))}
      </Accordion>
    </Panel>
  );
}

/** Order details in a Card. The main facts are on top, the rest is folded. */
export function InACard() {
  return (
    <Card title="Order #1043" style={{ maxWidth: 480 }}>
      <Stack spacing="m" marginTop="s">
        <DescriptionList>
          <DescriptionItem label="Customer">
            Sigrid Nilsen, Bergen
          </DescriptionItem>
          <DescriptionItem label="Total">kr 1 290</DescriptionItem>
          <DescriptionItem label="Status">
            <Badge intent="warning">Packed</Badge>
          </DescriptionItem>
        </DescriptionList>
        <Accordion>
          <AccordionRow title="Items (3)">
            <ListGroup>
              <ListGroupItem title="Wool sweater" end="kr 899" />
              <ListGroupItem title="Wool socks, 2 pairs" end="kr 298" />
              <ListGroupItem title="Shipping" end="kr 93" />
            </ListGroup>
          </AccordionRow>
          <AccordionRow title="Delivery address">
            Sigrid Nilsen
            <br />
            Strandgaten 12
            <br />
            5013 Bergen
          </AccordionRow>
        </Accordion>
        <div>
          <Button>Mark as sent</Button>
        </div>
      </Stack>
    </Card>
  );
}

function AdminRow() {
  return (
    <AccordionRow title="Admin notes" value="admin">
      Customer asked to ship before Friday.
    </AccordionRow>
  );
}

/**
 * Rows can come from your own components, and from a Fragment that shows
 * some rows only sometimes. Give a row a `value` to open it at start with
 * `defaultValue`.
 */
export function RowsFromComponents() {
  const [isAdmin, setIsAdmin] = useState(true);
  return (
    <Stack spacing="m" style={{ maxWidth: 520 }}>
      <div>
        <Button onClick={() => setIsAdmin((value) => !value)}>
          {isAdmin ? 'Hide admin rows' : 'Show admin rows'}
        </Button>
      </div>
      <Panel padding="none">
        <Accordion defaultValue="admin">
          <AccordionRow title="Delivery">2 to 4 work days.</AccordionRow>
          {isAdmin && (
            <>
              <AdminRow />
              <AccordionRow title="Payment log">
                Paid with Vipps at 10:42.
              </AccordionRow>
            </>
          )}
        </Accordion>
      </Panel>
    </Stack>
  );
}
