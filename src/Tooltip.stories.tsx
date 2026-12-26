import { useState } from 'react';
import {
  HiOutlineArrowDownTray,
  HiOutlineEnvelope,
  HiOutlineMapPin,
  HiOutlineMinus,
  HiOutlinePlus,
  HiOutlinePrinter,
  HiOutlineSquare3Stack3D,
} from 'react-icons/hi2';
import { Link } from 'react-router';

import { Badge } from './Badge';
import { Button } from './Button';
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
import { Tooltip } from './Tooltip';

export function Playground() {
  const [trigger, setTrigger] = useState<'icon' | 'link' | 'text'>('icon');

  const children = {
    icon: '<Button variant="outlined" aria-label="Print invoice">\n  <HiOutlinePrinter aria-hidden />\n</Button>',
    link: '<Link to="/invoices/1043">#1043</Link>',
    text: '<abbr>MVA</abbr>',
  }[trigger];
  const title = {
    icon: 'Print invoice',
    link: 'Invoice to Fjord Bakeri AS',
    text: 'Merverdiavgift, the Norwegian VAT',
  }[trigger];

  return (
    <>
      <Intro>
        A Tooltip shows a short label when the user hovers or focuses an
        element. Use it to name icon buttons and explain short words. On touch
        screens, a long press on a button or link shows it, and a tap on text.
        Clearing the title while the user waits cancels the tooltip. Never put
        something the user must read only in a tooltip.
      </Intro>
      <PlaygroundLayout
        code={jsx('Tooltip', [`title="${title}"`], children)}
        controls={
          <Control label="On">
            <Toggles
              name="trigger"
              value={trigger}
              onChange={setTrigger}
              options={[
                ['icon', 'Icon button'],
                ['link', 'Link'],
                ['text', 'Text'],
              ]}
            />
          </Control>
        }
      >
        <Stack alignItems="center" padding="l">
          <Tooltip title={title}>
            {trigger === 'icon' ? (
              <Button variant="outlined" aria-label="Print invoice">
                <HiOutlinePrinter aria-hidden />
              </Button>
            ) : trigger === 'link' ? (
              <Link to="/invoices/1043">#1043</Link>
            ) : (
              <abbr>MVA</abbr>
            )}
          </Tooltip>
        </Stack>
      </PlaygroundLayout>
    </>
  );
}

/**
 * A toolbar of icon buttons on a map. Each button has an `aria-label` for
 * screen readers, and a Tooltip with the same text for everyone else.
 */
export function MapToolbar() {
  const tools = [
    { label: 'Zoom in', icon: HiOutlinePlus },
    { label: 'Zoom out', icon: HiOutlineMinus },
    { label: 'Show my position', icon: HiOutlineMapPin },
    { label: 'Map layers', icon: HiOutlineSquare3Stack3D },
  ];

  return (
    <Panel padding="s" style={{ display: 'inline-block' }}>
      <Stack horizontal spacing="xs" role="toolbar" aria-label="Map">
        {tools.map(({ label, icon: Icon }) => (
          <Tooltip key={label} title={label}>
            <Button variant="text" aria-label={label}>
              <Icon aria-hidden />
            </Button>
          </Tooltip>
        ))}
      </Stack>
    </Panel>
  );
}

/**
 * The exact date behind a short one. The list shows "3 days ago", and the
 * tooltip has the full date and time.
 */
export function ExactDates() {
  const invoices = [
    {
      number: 1045,
      customer: 'Solberg Snekkeri',
      sent: '2 hours ago',
      exact: 'Monday 19 October 2026, 08:14',
      status: <Badge>Sent</Badge>,
    },
    {
      number: 1044,
      customer: 'Nordlys Kaffebar',
      sent: '3 days ago',
      exact: 'Friday 16 October 2026, 15:40',
      status: <Badge intent="warning">Due soon</Badge>,
    },
    {
      number: 1043,
      customer: 'Fjord Bakeri AS',
      sent: '3 weeks ago',
      exact: 'Monday 28 September 2026, 09:02',
      status: <Badge intent="success">Paid</Badge>,
    },
  ];

  return (
    <ListGroup style={{ maxWidth: 560 }}>
      {invoices.map((invoice) => (
        <ListGroupItem
          key={invoice.number}
          title={`#${invoice.number} · ${invoice.customer}`}
          description={
            <Stack horizontal wrap spacing="s" alignItems="center">
              <span>
                Sent{' '}
                <Tooltip title={invoice.exact}>
                  <time>{invoice.sent}</time>
                </Tooltip>
              </span>
              {invoice.status}
            </Stack>
          }
          end={
            <Stack horizontal spacing="xs" alignItems="center">
              <Tooltip title="Send again">
                <Button
                  variant="text"
                  aria-label={`Send invoice ${invoice.number} again`}
                >
                  <HiOutlineEnvelope aria-hidden />
                </Button>
              </Tooltip>
              <Tooltip title="Download PDF">
                <Button
                  variant="text"
                  aria-label={`Download invoice ${invoice.number}`}
                >
                  <HiOutlineArrowDownTray aria-hidden />
                </Button>
              </Tooltip>
            </Stack>
          }
        />
      ))}
    </ListGroup>
  );
}

/**
 * On touch screens, tap the text to see the tooltip. On buttons and links,
 * use a long press instead, so a tap still presses them.
 */
export function OnText() {
  return (
    <p style={{ maxWidth: '60ch' }}>
      All prices include{' '}
      <Tooltip title="Merverdiavgift, the Norwegian VAT">
        <abbr>MVA</abbr>
      </Tooltip>
      . Orders over 1 000{' '}
      <Tooltip title="Norwegian kroner">
        <abbr>kr</abbr>
      </Tooltip>{' '}
      ship for free.
    </p>
  );
}
