import styles from './DropdownMenu.stories.module.scss';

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
    {
      label: <span className={styles.danger}>Delete</span>,
      action: action('Delete'),
    },
  ];

  const label =
    trigger === 'icon'
      ? 'label={<>\n    <HiOutlineEllipsisHorizontal aria-hidden />\n    <span className="dmk-visually-hidden">Actions</span>\n  </>}'
      : 'label="Actions"';

  const code = jsx('DropdownMenu', [
    label,
    variant !== 'contained' && `buttonProps={{ variant: '${variant}' }}`,
    !arrow && 'arrow={false}',
    `items={[\n    { label: 'Edit', action: edit },\n    { label: 'Duplicate', action: duplicate },${separator ? '\n    { label: null, separator: true },' : ''}\n    { label: 'Delete', action: remove },\n  ]}`,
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
                <>
                  <HiOutlineEllipsisHorizontal aria-hidden />
                  <span className="dmk-visually-hidden">Actions</span>
                </>
              ) : (
                'Actions'
              )
            }
            buttonProps={{ variant }}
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
 * gets a hidden text that says which row it is for. Icons in the items are
 * `aria-hidden`, and Delete is set apart at the end.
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
              buttonProps={{ variant: 'text' }}
              label={
                <>
                  <HiOutlineEllipsisHorizontal aria-hidden />
                  <span className="dmk-visually-hidden">
                    Actions for invoice {invoice.number}
                  </span>
                </>
              }
              items={[
                {
                  label: (
                    <span className={styles.item}>
                      <HiOutlinePencilSquare aria-hidden /> Edit
                    </span>
                  ),
                  action: action(`Edit ${invoice.number}`),
                },
                {
                  label: (
                    <span className={styles.item}>
                      <HiOutlineEnvelope aria-hidden /> Send reminder
                    </span>
                  ),
                  action:
                    invoice.status === 'Paid'
                      ? undefined
                      : action(`Remind ${invoice.number}`),
                },
                {
                  label: (
                    <span className={styles.item}>
                      <HiOutlineArrowDownTray aria-hidden /> Download PDF
                    </span>
                  ),
                  action: action(`PDF ${invoice.number}`),
                },
                {
                  label: (
                    <span className={styles.item}>
                      <HiOutlineDocumentDuplicate aria-hidden /> Duplicate
                    </span>
                  ),
                  action: action(`Duplicate ${invoice.number}`),
                },
                { label: null, separator: true },
                {
                  label: (
                    <span className={`${styles.item} ${styles.danger}`}>
                      <HiOutlineTrash aria-hidden /> Delete
                    </span>
                  ),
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
 * A sort menu. `selected` puts a check mark on the chosen item, and the
 * button shows the current choice.
 */
export function SortMenu() {
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>('newest');
  const current = SORTS.find(([key]) => key === sort)![1];

  return (
    <Stack
      horizontal
      spacing="s"
      alignItems="center"
      style={{ paddingBottom: 160 }}
    >
      <span className="dmk-text-muted">48 products</span>
      <DropdownMenu
        buttonProps={{ variant: 'outlined', size: 's' }}
        label={`Sort: ${current}`}
        items={SORTS.map(([key, label]) => ({
          label,
          selected: key === sort,
          action: () => setSort(key),
        }))}
      />
    </Stack>
  );
}

/**
 * An account menu in the top bar. The avatar is the button, and the hidden
 * text gives it a name.
 */
export function AccountMenu({ action }: StoryProps) {
  return (
    <div style={{ minHeight: 220 }}>
      <DropdownMenu
        arrow={false}
        buttonProps={{ variant: 'text' }}
        label={
          <>
            <Avatar as="span" aria-hidden name="Kari Nordmann" size={32} />
            <span className="dmk-visually-hidden">Account</span>
          </>
        }
        items={[
          {
            label: (
              <span className={styles.item}>
                <HiOutlineUser aria-hidden /> Profile
              </span>
            ),
            action: action('Profile'),
          },
          {
            label: (
              <span className={styles.item}>
                <HiOutlineCog6Tooth aria-hidden /> Settings
              </span>
            ),
            action: action('Settings'),
          },
          { label: null, separator: true },
          {
            label: (
              <span className={styles.item}>
                <HiOutlineArrowRightOnRectangle aria-hidden /> Log out
              </span>
            ),
            action: action('Log out'),
          },
        ]}
      />
    </div>
  );
}
