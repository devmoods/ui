import { useState } from 'react';
import {
  HiOutlineArrowDownTray,
  HiOutlineArrowRightOnRectangle,
  HiOutlineCog6Tooth,
  HiOutlineDocumentDuplicate,
  HiOutlineEllipsisHorizontal,
  HiOutlineEnvelope,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiOutlineUser,
} from 'react-icons/hi2';

import { Avatar } from './Avatar';
import { Badge, type BadgeIntent } from './Badge';
import { DropdownMenu, type DropdownMenuItem } from './DropdownMenu';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Panel } from './Panel';
import { type StoryProps } from './storybook/App';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'layout';

export function Playground({ action }: StoryProps) {
  const [trigger, setTrigger] = useState<'text' | 'icon'>('text');
  const [variant, setVariant] = useState<'contained' | 'outlined' | 'text'>(
    'outlined',
  );
  const [arrow, setArrow] = useState(true);
  const [separator, setSeparator] = useState(true);

  const items: DropdownMenuItem[] = [
    { label: 'Edit', action: action('Edit') },
    { label: 'Duplicate', action: action('Duplicate') },
    ...(separator ? [{ label: null, separator: true }] : []),
    { label: 'Delete', intent: 'danger', action: action('Delete') },
  ];

  const buttonProps = [
    variant !== 'contained' && `variant: '${variant}'`,
    trigger === 'icon' && `'aria-label': 'Actions'`,
  ].filter(Boolean);

  const code = jsx('DropdownMenu', [
    trigger === 'icon'
      ? 'label={<HiOutlineEllipsisHorizontal aria-hidden />}'
      : 'label="Actions"',
    buttonProps.length > 0 && `buttonProps={{ ${buttonProps.join(', ')} }}`,
    !arrow && 'arrow={false}',
    `items={[\n    { label: 'Edit', action: edit },\n    { label: 'Duplicate', action: duplicate },${separator ? '\n    { label: null, separator: true },' : ''}\n    { label: 'Delete', intent: 'danger', action: remove },\n  ]}`,
  ]);

  return (
    <>
      <Intro>
        A DropdownMenu puts a list of actions behind one button. Use it when a
        row or a page has more actions than there is room for. It works with the
        arrow keys, and Escape closes it.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Button">
              <Toggles
                name="trigger"
                value={trigger}
                onChange={setTrigger}
                options={[
                  ['text', 'Text'],
                  ['icon', 'Icon only'],
                ]}
              />
            </Control>
            <Control label="Variant">
              <Toggles
                name="variant"
                value={variant}
                onChange={setVariant}
                options={[
                  ['contained', 'Contained'],
                  ['outlined', 'Outlined'],
                  ['text', 'Text'],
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
              checked={separator}
              onChange={(e) => setSeparator(e.currentTarget.checked)}
            >
              Separator
            </Switch>
          </>
        }
      >
        <div style={{ minHeight: 200 }}>
          <DropdownMenu
            label={
              trigger === 'icon' ? (
                <HiOutlineEllipsisHorizontal aria-hidden />
              ) : (
                'Actions'
              )
            }
            buttonProps={{
              variant,
              'aria-label': trigger === 'icon' ? 'Actions' : undefined,
            }}
            arrow={arrow}
            items={items}
          />
        </div>
      </PlaygroundLayout>
    </>
  );
}

const INVOICES: {
  number: number;
  customer: string;
  amount: string;
  status: string;
  intent: BadgeIntent;
}[] = [
  {
    number: 1043,
    customer: 'Fjord Bakeri AS',
    amount: 'kr\u00a012\u00a0500',
    status: 'Paid',
    intent: 'success',
  },
  {
    number: 1044,
    customer: 'Nordlys Kaffebar',
    amount: 'kr\u00a04\u00a0380',
    status: 'Due in 3 days',
    intent: 'warning',
  },
  {
    number: 1045,
    customer: 'Solberg Snekkeri',
    amount: 'kr\u00a027\u00a0900',
    status: 'Overdue',
    intent: 'danger',
  },
];

/**
 * A "…" menu on each row of a list. The button has only an icon, so it
 * gets an `aria-label` in `buttonProps` that says which row it is for.
 * Items have an `icon`, a paid invoice can not get a reminder (`disabled`),
 * and Delete is set apart at the end with `intent: 'danger'`.
 */
export function RowActions({ action }: StoryProps) {
  return (
    <ListGroup style={{ maxWidth: 560 }}>
      {INVOICES.map((invoice) => (
        <ListGroupItem
          key={invoice.number}
          title={`#${invoice.number} · ${invoice.customer}`}
          description={
            <Stack horizontal spacing="s" alignItems="center">
              <span>{invoice.amount}</span>
              <Badge intent={invoice.intent}>{invoice.status}</Badge>
            </Stack>
          }
          end={
            <DropdownMenu
              arrow={false}
              buttonProps={{
                variant: 'text',
                'aria-label': `Actions for invoice ${invoice.number}`,
              }}
              label={<HiOutlineEllipsisHorizontal aria-hidden />}
              items={[
                {
                  label: 'Edit',
                  icon: <HiOutlinePencilSquare />,
                  action: action(`Edit ${invoice.number}`),
                },
                {
                  label: 'Send reminder',
                  icon: <HiOutlineEnvelope />,
                  action: action(`Remind ${invoice.number}`),
                  disabled: invoice.status === 'Paid',
                },
                {
                  label: 'Download PDF',
                  icon: <HiOutlineArrowDownTray />,
                  action: action(`PDF ${invoice.number}`),
                },
                {
                  label: 'Duplicate',
                  icon: <HiOutlineDocumentDuplicate />,
                  action: action(`Duplicate ${invoice.number}`),
                },
                { label: null, separator: true },
                {
                  label: 'Delete',
                  icon: <HiOutlineTrash />,
                  intent: 'danger',
                  action: action(`Delete ${invoice.number}`),
                },
              ]}
            />
          }
        />
      ))}
    </ListGroup>
  );
}

const SORTS = [
  ['newest', 'Newest first'],
  ['price-low', 'Price, low to high'],
  ['price-high', 'Price, high to low'],
] as const;

/**
 * A sort menu. `selected` puts a check mark on the chosen item, and
 * `type: 'radio'` tells screen readers only one can be chosen. The button
 * shows the current choice.
 */
export function SortMenu() {
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>('newest');
  const current = SORTS.find(([key]) => key === sort)![1];

  return (
    <Stack horizontal spacing="s" alignItems="center">
      <span className="dmk-text-muted">48 products</span>
      <DropdownMenu
        buttonProps={{ variant: 'outlined', size: 's' }}
        label={`Sort: ${current}`}
        items={SORTS.map(([key, label]) => ({
          label,
          selected: key === sort,
          type: 'radio' as const,
          action: () => setSort(key),
        }))}
      />
    </Stack>
  );
}

/**
 * An account menu in the top bar. The avatar is the button, and
 * `aria-label` gives it a name.
 */
export function AccountMenu({ action }: StoryProps) {
  return (
    <Panel padding="s" style={{ maxWidth: 560 }}>
      <Stack horizontal justifyContent="space-between" alignItems="center">
        <strong>Fjord Bakeri</strong>
        <DropdownMenu
          arrow={false}
          buttonProps={{
            variant: 'text',
            'aria-label': 'KN Account',
            // A text button underlines its content, also the initials.
            style: { textDecoration: 'none' },
          }}
          label={
            <Avatar as="span" aria-hidden name="Kari Nordmann" size={32} />
          }
          items={[
            {
              label: 'Profile',
              icon: <HiOutlineUser />,
              action: action('Profile'),
            },
            {
              label: 'Settings',
              icon: <HiOutlineCog6Tooth />,
              action: action('Settings'),
            },
            { label: null, separator: true },
            {
              label: 'Log out',
              icon: <HiOutlineArrowRightOnRectangle />,
              action: action('Log out'),
            },
          ]}
        />
      </Stack>
    </Panel>
  );
}
