import { type SubmitEventHandler, useState, useTransition } from 'react';
import {
  HiArrowRight,
  HiOutlinePencilSquare,
  HiOutlineTrash,
  HiPlus,
} from 'react-icons/hi2';

import { Badge } from './Badge';
import {
  Button,
  type ButtonIntent,
  type ButtonSize,
  type ButtonVariant,
} from './Button';
import { Input } from './Input';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Money } from './Money';
import { Panel } from './Panel';
import {
  Control,
  Intro,
  jsx,
  Playground as PlaygroundLayout,
  Toggles,
} from './storybook/Playground';
import { Tooltip } from './Tooltip';

export const category = 'forms';

type IconPlace = 'none' | 'start' | 'end' | 'only';
type State = 'normal' | 'pending' | 'disabled';

export function Playground() {
  const [variant, setVariant] = useState<ButtonVariant>('contained');
  const [intent, setIntent] = useState<ButtonIntent>('none');
  const [size, setSize] = useState<ButtonSize>('m');
  const [iconPlace, setIconPlace] = useState<IconPlace>('none');
  const [state, setState] = useState<State>('normal');

  const danger = intent === 'danger';
  const label = danger ? 'Delete invoice' : 'New invoice';
  const iconName = danger ? 'HiOutlineTrash' : 'HiPlus';
  const icon = danger ? <HiOutlineTrash /> : <HiPlus />;

  const code = jsx(
    'Button',
    [
      variant !== 'contained' && `variant="${variant}"`,
      intent !== 'none' && `intent="${intent}"`,
      size !== 'm' && `size="${size}"`,
      iconPlace === 'start' && `startIcon={<${iconName} />}`,
      iconPlace === 'end' && `endIcon={<${iconName} />}`,
      iconPlace === 'only' && `icon={<${iconName} />}`,
      iconPlace === 'only' && `aria-label="${label}"`,
      state === 'pending' && 'isPending',
      state === 'disabled' && 'disabled',
    ],
    iconPlace === 'only' ? undefined : label,
  );

  return (
    <>
      <Intro>
        Use one <code>contained</code> button for the main action on a screen,{' '}
        <code>outlined</code> for other actions next to it, and{' '}
        <code>text</code> for small actions like Cancel.{' '}
        <code>intent="neutral"</code> draws a button in the color of the text
        around it, for secondary actions like Save draft or Back.{' '}
        <code>isPending</code> shows a spinner and keeps the width, so the
        layout does not jump. A button with only an icon needs an{' '}
        <code>aria-label</code>. Its tap area is at least 44px, also at size{' '}
        <code>s</code>. To give filled buttons depth, set{' '}
        <code>button.containedShadow</code> and{' '}
        <code>button.containedActiveShadow</code> in <code>createTheme</code>.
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
                  ['contained', 'Contained'],
                  ['outlined', 'Outlined'],
                  ['text', 'Text'],
                ]}
              />
            </Control>
            <Control label="Intent">
              <Toggles
                name="intent"
                value={intent}
                onChange={setIntent}
                options={[
                  ['none', 'None'],
                  ['neutral', 'Neutral'],
                  ['danger', 'Danger'],
                ]}
              />
            </Control>
            <Control label="Size">
              <Toggles
                name="size"
                value={size}
                onChange={setSize}
                options={[
                  ['s', 's'],
                  ['m', 'm'],
                  ['l', 'l'],
                ]}
              />
            </Control>
            <Control label="Icon">
              <Toggles
                name="icon"
                value={iconPlace}
                onChange={setIconPlace}
                options={[
                  ['none', 'None'],
                  ['start', 'Start'],
                  ['end', 'End'],
                  ['only', 'Only'],
                ]}
              />
            </Control>
            <Control label="State">
              <Toggles
                name="state"
                value={state}
                onChange={setState}
                options={[
                  ['normal', 'Normal'],
                  ['pending', 'Pending'],
                  ['disabled', 'Disabled'],
                ]}
              />
            </Control>
          </>
        }
      >
        <Button
          variant={variant}
          intent={intent}
          size={size}
          isPending={state === 'pending'}
          disabled={state === 'disabled'}
          startIcon={iconPlace === 'start' && icon}
          endIcon={iconPlace === 'end' && icon}
          icon={iconPlace === 'only' && icon}
          aria-label={iconPlace === 'only' ? label : undefined}
        >
          {iconPlace === 'only' ? undefined : label}
        </Button>
      </PlaygroundLayout>
    </>
  );
}

/**
 * The buttons at the end of a form. Save is the main action, so it is
 * `contained`, and Cancel is `text`. While the form saves, `isPending`
 * shows a spinner in Save. Save keeps focus but can not be pressed again,
 * and Cancel is disabled.
 */
export function SaveForm() {
  const [isPending, startTransition] = useTransition();
  const [savedName, setSavedName] = useState<string>();

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get('shopName'));
    startTransition(async () => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      setSavedName(name);
    });
  };

  return (
    <Panel style={{ maxWidth: 480 }}>
      <Stack as="form" spacing="l" onSubmit={handleSubmit}>
        <Input
          name="shopName"
          label="Shop name"
          hint="Shown at the top of your shop and on receipts"
          defaultValue="Fjord Bakeri"
          required
        />
        <Stack horizontal justifyContent="flex-end" alignItems="center">
          <Button type="reset" variant="text" disabled={isPending}>
            Cancel
          </Button>
          {/* Only isPending: the button keeps focus while it saves. */}
          <Button type="submit" isPending={isPending}>
            Save changes
          </Button>
        </Stack>
        <p role="status" className="dmk-text-muted">
          {savedName && !isPending && `Saved. Your shop is now “${savedName}”.`}
        </p>
      </Stack>
    </Panel>
  );
}

const invoices = [
  { id: 1042, customer: 'Nordlys Kafé', amount: 12_450, status: 'Paid' },
  { id: 1043, customer: 'Bergen Bryggeri', amount: 8_900, status: 'Sent' },
  { id: 1044, customer: 'Lofoten Fisk AS', amount: 23_100, status: 'Draft' },
] as const;

/**
 * Icons in a list of invoices. `startIcon` puts an icon before the text of
 * the main action, and `endIcon` after it, like the arrow in "See all".
 * The icon buttons are small on desktop and make room for a finger on
 * touch screens. The `aria-label` names them for screen readers, and a
 * Tooltip shows the name on hover, focus and long press.
 */
export function InvoiceList() {
  return (
    <Stack spacing="m" style={{ maxWidth: 560 }}>
      <Stack horizontal justifyContent="space-between" alignItems="center">
        <h3 className="dmk-text-title3 dmk-text-semibold">Invoices</h3>
        <Button size="s" startIcon={<HiPlus />}>
          New invoice
        </Button>
      </Stack>
      <ListGroup>
        {invoices.map((invoice) => (
          <ListGroupItem
            key={invoice.id}
            title={invoice.customer}
            description={
              <>
                #{invoice.id} ·{' '}
                <Money value={invoice.amount} fractionDigits={0} />
              </>
            }
            end={
              <Stack horizontal spacing="xxs" alignItems="center">
                <Badge
                  intent={invoice.status === 'Paid' ? 'success' : 'none'}
                  className="dmk-margin-right-xs"
                >
                  {invoice.status}
                </Badge>
                <Tooltip title="Edit">
                  <Button
                    size={['m', 's', 's']}
                    variant="text"
                    icon={<HiOutlinePencilSquare />}
                    aria-label={`Edit invoice ${invoice.id}`}
                  />
                </Tooltip>
                <Tooltip title="Delete">
                  <Button
                    size={['m', 's', 's']}
                    variant="text"
                    intent="danger"
                    icon={<HiOutlineTrash />}
                    aria-label={`Delete invoice ${invoice.id}`}
                  />
                </Tooltip>
              </Stack>
            }
          />
        ))}
      </ListGroup>
      <div>
        <Button variant="text" size="s" endIcon={<HiArrowRight />}>
          See all invoices
        </Button>
      </div>
    </Stack>
  );
}

/**
 * A step in a checkout flow. The size is responsive: `l` on a phone, where
 * the buttons are full width and Continue is last, close to the thumb, and
 * `m` from tablets up, where they sit in a row. Back is `neutral`, so only
 * Continue has the primary color.
 */
export function CheckoutStep() {
  return (
    <Panel style={{ maxWidth: 480 }}>
      <Stack spacing="l">
        <div>
          <p className="dmk-text-caption1 dmk-text-muted">Step 2 of 3</p>
          <h3 className="dmk-text-title3 dmk-text-semibold dmk-margin-top-xxs">
            Where should we send your order?
          </h3>
        </div>
        <Input label="Street address" autoComplete="street-address" />
        <Stack
          horizontal={[false, true, true]}
          justifyContent="space-between"
          spacing="s"
        >
          <Button size={['l', 'm', 'm']} variant="outlined" intent="neutral">
            Back
          </Button>
          <Button size={['l', 'm', 'm']} endIcon={<HiArrowRight />}>
            Continue
          </Button>
        </Stack>
      </Stack>
    </Panel>
  );
}

/**
 * The look of a button can be changed with CSS variables:
 * `--Button-color`, `--Button-hoverColor`, `--Button-activeColor` and
 * `--Button-textColor`. Use theme tokens, so it works in every theme. Here
 * a round button in the success color asks the user to start a trial.
 */
export function CustomColors() {
  return (
    <Panel style={{ maxWidth: 480 }}>
      <Stack spacing="m" alignItems="flex-start">
        <div>
          <h3 className="dmk-text-title3 dmk-text-semibold">
            Try Pro free for 30 days
          </h3>
          <p className="dmk-text-muted dmk-margin-top-xxs">
            Online booking, gift cards and reports. No card needed.
          </p>
        </div>
        <Button
          size="l"
          style={{
            borderRadius: '99em',
            ['--Button-color' as string]: 'var(--colors-success)',
            ['--Button-hoverColor' as string]:
              'color-mix(in srgb, var(--colors-success) 85%, var(--colors-primary-text))',
            ['--Button-activeColor' as string]:
              'color-mix(in srgb, var(--colors-success) 75%, var(--colors-primary-text))',
            ['--Button-textColor' as string]: 'var(--colors-on-success)',
          }}
        >
          Start free trial
        </Button>
      </Stack>
    </Panel>
  );
}
