import styles from './Modal.stories.module.scss';
import playgroundStyles from './storybook/Playground.module.scss';

import { type ChangeEvent, useId, useRef, useState } from 'react';
import { HiOutlineEllipsisHorizontal, HiOutlineTrash } from 'react-icons/hi2';

import { Alert } from './Alert';
import { Button } from './Button';
import { Card } from './Card';
import { Checkbox } from './Checkbox';
import { CheckboxGroup, useCheckboxGroupState } from './CheckboxGroup';
import { DatePicker } from './DatePicker';
import { DescriptionItem, DescriptionList } from './DescriptionList';
import { DropdownMenu } from './DropdownMenu';
import { FieldSet, Legend } from './Form';
import { Input } from './Input';
import { Stack } from './Layout';
import { LinkOverlay } from './LinkOverlay';
import { ListGroup, ListGroupItem } from './ListGroup';
import {
  Modal,
  type SheetAppearance,
  useModal,
  useModalFor,
  useModalState,
} from './Modal';
import { Money } from './Money';
import { Radio, RadioGroup, useRadioGroupState } from './RadioGroup';
import { SegmentedControl } from './SegmentedControl';
import { Select } from './Select';
import { type StoryProps } from './storybook/App';
import { Intro } from './storybook/Playground';
import { Switch } from './Switch';
import { TimePicker } from './TimePicker';
import { Tooltip } from './Tooltip';

export const category = 'layout';

const GROCERIES = [
  { id: 1, name: 'Whole milk, 1\u00a0l', quantity: 2, price: 23.9 },
  { id: 2, name: 'Brown cheese, 500\u00a0g', quantity: 1, price: 79.9 },
  { id: 3, name: 'Wholegrain bread', quantity: 1, price: 42.5 },
  { id: 4, name: 'Free-range eggs, 12\u00a0pack', quantity: 1, price: 54.9 },
  { id: 5, name: 'Butter, 500\u00a0g', quantity: 1, price: 52.9 },
  { id: 6, name: 'Salmon fillet, 400\u00a0g', quantity: 2, price: 129 },
  { id: 7, name: 'Potatoes, 2\u00a0kg', quantity: 1, price: 34.9 },
  { id: 8, name: 'Carrots, 1\u00a0kg', quantity: 1, price: 21.9 },
  { id: 9, name: 'Apples, 1\u00a0kg', quantity: 1, price: 39.9 },
  { id: 10, name: 'Bananas, 6\u00a0pack', quantity: 1, price: 24.9 },
  { id: 11, name: 'Greek yoghurt, 1\u00a0kg', quantity: 1, price: 44.9 },
  { id: 12, name: 'Ground coffee, 250\u00a0g', quantity: 2, price: 69.9 },
  { id: 13, name: 'Oat flakes, 1\u00a0kg', quantity: 1, price: 27.9 },
  { id: 14, name: 'Cherry tomatoes, 250\u00a0g', quantity: 2, price: 32.9 },
  { id: 15, name: 'Cucumber', quantity: 1, price: 17.9 },
  { id: 16, name: 'Taco kit', quantity: 1, price: 59.9 },
  { id: 17, name: 'Cheddar, 400\u00a0g', quantity: 1, price: 64.9 },
  {
    id: 18,
    name: 'Dishwasher tablets, 40\u00a0pack',
    quantity: 1,
    price: 99.9,
  },
];

const DELIVERY_FEE = 69;

export function ReviewOrder() {
  const [toggle, modalProps] = useModalState(false);
  const [items, setItems] = useState(GROCERIES);
  const [paid, setPaid] = useState(false);
  const subtotal = items.reduce(
    (sum, item) => sum + item.quantity * item.price,
    0,
  );
  const total = subtotal + DELIVERY_FEE;

  return (
    <>
      <Intro>
        A Modal shows a task on top of the page, and the page behind can not be
        used until it is closed. Use it for a short task the user comes back
        from, like checking out or editing one thing. To only ask “Are you
        sure?”, use a Dialog. Here a grocery order is checked out. The list is
        long, so it scrolls, while the title at the top and the total and
        buttons in <code>Modal.Footer</code> stay in place.
      </Intro>
      <Stack spacing="m" alignItems="flex-start">
        {paid && (
          <Alert intent="success" title="Thank you for your order">
            We deliver it on Tuesday 8 December between 16 and 18.
          </Alert>
        )}
        {/* The same button stays after paying, so the modal can give focus
            back to it when it closes. */}
        <Button
          variant={paid ? 'outlined' : 'contained'}
          onClick={() => {
            if (paid) {
              setPaid(false);
              setItems(GROCERIES);
            } else {
              toggle();
            }
          }}
        >
          {paid ? 'Start a new order' : 'Go to checkout'}
        </Button>
      </Stack>
      <Modal title="Review your order" {...modalProps}>
        <Stack spacing="l">
          <DescriptionList horizontal={[false, true, true]} divided>
            <DescriptionItem label="Delivery">
              Tuesday 8 December, 16–18
            </DescriptionItem>
            <DescriptionItem label="Address">
              Thorvald Meyers gate 12, 0555 Oslo
            </DescriptionItem>
          </DescriptionList>

          <ListGroup aria-label="Items">
            {items.map((item) => (
              <ListGroupItem
                key={item.id}
                title={item.name}
                description={
                  <>
                    {item.quantity} × <Money value={item.price} />
                  </>
                }
                end={
                  <Stack horizontal spacing="xs" alignItems="center">
                    <Money value={item.quantity * item.price} />
                    <Tooltip title="Remove from order">
                      <Button
                        variant="text"
                        aria-label={`Remove ${item.name}`}
                        onClick={() =>
                          setItems((list) => list.filter((i) => i !== item))
                        }
                      >
                        <HiOutlineTrash aria-hidden />
                      </Button>
                    </Tooltip>
                  </Stack>
                }
              />
            ))}
          </ListGroup>

          <dl className={styles.summary}>
            <dt>Items ({items.length})</dt>
            <dd>
              <Money value={subtotal} />
            </dd>
            <dt>Delivery</dt>
            <dd>
              <Money value={DELIVERY_FEE} />
            </dd>
          </dl>
        </Stack>

        <Modal.Footer>
          <div className={styles.orderFooter}>
            <div className={styles.total}>
              <span>Total</span>
              <Money value={total} className="dmk-text-title3" />
            </div>
            <div className={styles.actions}>
              <Button variant="text" onClick={modalProps.onDismiss}>
                Cancel
              </Button>
              <Button
                disabled={items.length === 0}
                onClick={() => {
                  setPaid(true);
                  modalProps.onDismiss();
                }}
              >
                Pay <Money value={total} />
              </Button>
            </div>
          </div>
        </Modal.Footer>
      </Modal>
    </>
  );
}

interface CalendarEvent {
  title: string;
  date: Date | null;
  start: string | null;
  end: string | null;
  location: string;
  link: string;
  guests: string;
  repeat: string;
  reminder: string;
  calendar: string;
  notes: string;
}

const LUNCH: CalendarEvent = {
  title: 'Team lunch',
  date: new Date(2026, 11, 10),
  start: '11:30',
  end: '12:30',
  location: 'Mathallen, Vulkan 5, Oslo',
  link: '',
  guests: 'ingrid@fjordbakeri.no, ola@fjordbakeri.no',
  repeat: 'none',
  reminder: '30',
  calendar: 'work',
  notes: 'Table for 8 is booked in the name of Ingrid.',
};

function formatWhen(event: CalendarEvent) {
  const date = event.date?.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return `${date ?? 'No date'}, ${event.start ?? '?'}–${event.end ?? '?'}`;
}

/**
 * Edit an event in a bottom sheet. On a phone, scroll to Notes and tap it.
 * The form scrolls to keep Notes and Save above the keyboard. Try rotating
 * the phone or hiding the keyboard while you edit. In a short landscape
 * view the header and footer shrink to leave room for Notes. Hide the
 * keyboard to check the space below Save, then open it again and tap
 * Save to see the sheet slide away.
 * `initialFocusRef` puts the cursor in the title
 * field, instead of on the close button. A click outside does not close it
 * (`hideOnInteractOutside={false}`), so a stray click does not lose the
 * changes. The date and time pickers and the “…” menu in the footer open on
 * top of the modal.
 */
export function EditEvent({ action }: StoryProps) {
  const modal = useModal();
  const [event, setEvent] = useState(LUNCH);
  const [draft, setDraft] = useState(LUNCH);
  const titleRef = useRef<HTMLInputElement>(null);

  const field = (name: keyof CalendarEvent) => ({
    value: draft[name] as string,
    onChange: (
      e: ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) => setDraft({ ...draft, [name]: e.currentTarget.value }),
  });

  return (
    <>
      <Card
        eyebrow="Work"
        title={event.title}
        description={`${formatWhen(event)} · ${event.location}`}
        actions={
          <Button
            variant="outlined"
            onClick={() => {
              setDraft(event);
              modal.open();
            }}
          >
            Edit event
          </Button>
        }
        style={{ maxWidth: 420 }}
      />
      <Modal
        title="Edit event"
        description="Everyone invited gets the changes by email."
        sheet
        isOpen={modal.isOpen}
        onDismiss={modal.dismiss}
        initialFocusRef={titleRef}
        hideOnInteractOutside={false}
      >
        <form
          id="edit-event"
          onSubmit={(e) => {
            e.preventDefault();
            setEvent(draft);
            modal.dismiss();
          }}
        >
          <Stack spacing="m">
            <Input ref={titleRef} label="Title" required {...field('title')} />
            <div className={styles.when}>
              <DatePicker
                label="Date"
                value={draft.date}
                onChange={(date) => setDraft({ ...draft, date })}
              />
              <TimePicker
                label="Starts"
                step={900}
                value={draft.start}
                onChange={(start) => setDraft({ ...draft, start })}
              />
              <TimePicker
                label="Ends"
                step={900}
                value={draft.end}
                onChange={(end) => setDraft({ ...draft, end })}
              />
            </div>
            <Select label="Repeat" {...field('repeat')}>
              <option value="none">Does not repeat</option>
              <option value="weekly">Every week</option>
              <option value="monthly">Every month</option>
            </Select>
            <Input label="Location" {...field('location')} />
            <Input
              label="Video call link"
              type="url"
              placeholder="https://"
              {...field('link')}
            />
            <Input
              label="Guests"
              hint="Email addresses, separated by commas."
              {...field('guests')}
            />
            <Select label="Reminder" {...field('reminder')}>
              <option value="">No reminder</option>
              <option value="10">10 minutes before</option>
              <option value="30">30 minutes before</option>
              <option value="60">1 hour before</option>
              <option value="1440">1 day before</option>
            </Select>
            <Select label="Calendar" {...field('calendar')}>
              <option value="work">Work</option>
              <option value="family">Family</option>
              <option value="running">Running club</option>
            </Select>
            <Input label="Notes" multiline rows={4} {...field('notes')} />
          </Stack>
        </form>

        <Modal.Footer>
          <Stack horizontal spacing="s" alignItems="center">
            <DropdownMenu
              arrow={false}
              label={<HiOutlineEllipsisHorizontal aria-hidden />}
              buttonProps={{
                variant: 'outlined',
                'aria-label': 'More actions',
              }}
              items={[
                { label: 'Duplicate', action: action('Duplicate') },
                { label: 'Copy link', action: action('Copy link') },
                { label: null, separator: true },
                {
                  label: 'Delete event',
                  intent: 'danger',
                  action: action('Delete event'),
                },
              ]}
            />
            <Button
              variant="text"
              className="dmk-margin-left-auto"
              onClick={modal.dismiss}
            >
              Cancel
            </Button>
            <Button type="submit" form="edit-event">
              Save
            </Button>
          </Stack>
        </Modal.Footer>
      </Modal>
    </>
  );
}

const TERMS = [
  {
    title: '1. Who we are',
    text: 'Løpelogg AS (org. no. 923 456 789) runs the Løpelogg app and website. When these terms say “we”, they mean Løpelogg AS.',
  },
  {
    title: '2. Your account',
    text: 'You need an account to log runs. Keep your password to yourself. You are responsible for what happens in your account, and you must tell us at once if someone else has used it.',
  },
  {
    title: '3. Subscription and payment',
    text: 'Løpelogg Pro costs kr 79 a month or kr 690 a year. The subscription renews by itself until you cancel it. We charge your card on the first day of each period.',
  },
  {
    title: '4. Cancelling',
    text: 'You can cancel any time under Settings → Subscription. You keep Pro until the end of the period you have paid for. We do not refund the rest of a period.',
  },
  {
    title: '5. Your runs and photos',
    text: 'What you upload is yours. You let us store and show it to the people you choose, and to use it in anonymous statistics, like the most popular routes in a town.',
  },
  {
    title: '6. Location data',
    text: 'The app records your position while you log a run. New in these terms: you can now hide the first and last 200 metres of every route, so others can not see where you live.',
  },
  {
    title: '7. Privacy',
    text: 'Our privacy policy says what we collect and why. You can download or delete all your data under Settings → Privacy.',
  },
  {
    title: '8. Changes to these terms',
    text: 'We tell you by email and in the app at least 30 days before new terms apply. If you do not accept them, you can delete your account.',
  },
  {
    title: '9. Contact',
    text: 'Questions? Write to support@lopelogg.no. Norwegian law applies, and disputes go to Oslo District Court.',
  },
];

/**
 * New terms the user must accept before using the app. There is no
 * `onDismiss`, so Escape, a click outside and the X do not close it. The
 * user has to choose one of the buttons. The terms scroll, and the checkbox
 * and buttons in the footer are always in view. `initialFocusRef` puts the
 * focus at the start of the text, so a screen reader reads it from the top,
 * and the arrow keys scroll it.
 */
export function AcceptTerms() {
  const modal = useModal();
  const [accepted, setAccepted] = useState(false);
  const [answer, setAnswer] = useState<'accepted' | 'declined'>();
  const termsRef = useRef<HTMLDivElement>(null);

  return (
    <Stack spacing="m" alignItems="flex-start">
      {answer === 'accepted' && (
        <Alert intent="success">Welcome back, Kari.</Alert>
      )}
      {answer === 'declined' && (
        <Alert intent="info">
          You are logged out. Log in again to accept the new terms.
        </Alert>
      )}
      <Button
        onClick={() => {
          setAccepted(false);
          setAnswer(undefined);
          modal.open();
        }}
      >
        Log in
      </Button>
      <Modal
        title="New terms of use"
        isOpen={modal.isOpen}
        initialFocusRef={termsRef}
      >
        <div ref={termsRef} tabIndex={-1} className={styles.terms}>
          <p>
            The new terms apply from 1 January 2027. Read them, and accept them
            to keep using Løpelogg.
          </p>
          {TERMS.map(({ title, text }) => (
            <section key={title}>
              <h3 className="dmk-text-headline">{title}</h3>
              <p>{text}</p>
            </section>
          ))}
        </div>

        <Modal.Footer>
          <Stack spacing="m">
            <Checkbox
              checked={accepted}
              onChange={(e) => setAccepted(e.currentTarget.checked)}
            >
              I have read and accept the terms
            </Checkbox>
            <div className={styles.actions}>
              <Button
                variant="text"
                onClick={() => {
                  setAnswer('declined');
                  modal.dismiss();
                }}
              >
                Log out
              </Button>
              <Button
                disabled={!accepted}
                onClick={() => {
                  setAnswer('accepted');
                  modal.dismiss();
                }}
              >
                Continue
              </Button>
            </div>
          </Stack>
        </Modal.Footer>
      </Modal>
    </Stack>
  );
}

/**
 * News about a feature, with a picture. The heading is the `title`, which
 * also names the dialog for screen readers. A Modal without a title has
 * no name, so always give it one.
 */
export function WhatsNew() {
  const [toggle, modalProps] = useModalState(false);

  return (
    <>
      <Button variant="outlined" onClick={toggle}>
        See what is new
      </Button>
      <Modal
        title="Plan your route before you run"
        {...modalProps}
        style={{ maxWidth: 440 }}
      >
        <Stack spacing="m">
          <svg className={styles.map} viewBox="0 0 400 200" aria-hidden>
            <path
              className={styles.water}
              d="M260 0 H400 V200 H300 Q240 120 260 0 Z"
            />
            <path
              className={styles.road}
              d="M0 60 H400 M0 150 H400 M90 0 V200 M200 0 V200"
            />
            <path
              className={styles.route}
              d="M40 170 L90 150 L90 60 L200 60 L250 100 L265 170"
            />
            <circle className={styles.pin} cx="40" cy="170" r="9" />
            <circle className={styles.pin} cx="265" cy="170" r="9" />
          </svg>
          <p>
            Draw a route on the map and see the distance and the climb. Save it,
            and Løpelogg guides you while you run.
          </p>
          <Stack horizontal spacing="s" justifyContent="flex-end">
            <Button variant="text" onClick={modalProps.onDismiss}>
              Not now
            </Button>
            <Button onClick={modalProps.onDismiss}>Plan a route</Button>
          </Stack>
        </Stack>
      </Modal>
    </>
  );
}

/**
 * `sheet` slides the modal up from the bottom. Swipe it down to close it,
 * from the top or from the content when that is scrolled to the top. Let go
 * and it moves on at the speed of the finger. Here it is a sheet on phones
 * and a normal modal from tablets up. On Android with `CloseWatcher`,
 * try Back. It closes the sheet and leaves you on this page.
 */
export function BottomSheet() {
  const [toggle, modalProps] = useModalState(false);
  const sort = useRadioGroupState('newest');
  const brands = useCheckboxGroupState([]);
  const sortId = useId();
  const brandId = useId();

  return (
    <Stack horizontal>
      <Button onClick={toggle}>Sort and filter</Button>
      <Modal
        title="Sort and filter"
        sheet={[true, false, false]}
        {...modalProps}
      >
        <Stack spacing="l">
          <FieldSet>
            <Legend id={sortId}>Sort by</Legend>
            <RadioGroup name="sort" aria-labelledby={sortId} {...sort}>
              <Radio value="newest">Newest first</Radio>
              <Radio value="price-low">Price, low to high</Radio>
              <Radio value="price-high">Price, high to low</Radio>
            </RadioGroup>
          </FieldSet>
          <Switch>Only show items on sale</Switch>
          <FieldSet>
            <Legend id={brandId}>Brand</Legend>
            <CheckboxGroup name="brand" aria-labelledby={brandId} {...brands}>
              {[
                'Bergans',
                'Devold',
                'Helly Hansen',
                'Kari Traa',
                'Norrøna',
                'Swix',
                'Ulvang',
                'Dale of Norway',
              ].map((brand) => (
                <Checkbox key={brand} value={brand.toLowerCase()}>
                  {brand}
                </Checkbox>
              ))}
            </CheckboxGroup>
          </FieldSet>
        </Stack>
        <Modal.Footer>
          <Button onClick={modalProps.onDismiss}>Show 24 results</Button>
        </Modal.Footer>
      </Modal>
    </Stack>
  );
}

const STOPS = [
  'Nationaltheatret',
  'Stortinget',
  'Jernbanetorget',
  'Grønland',
  'Tøyen',
  'Ensjø',
  'Helsfyr',
  'Brynseng',
  'Høyenhall',
  'Manglerud',
  'Ryen',
  'Brattlikollen',
  'Karlsrud',
  'Lambertseter',
  'Munkelia',
  'Bergkrystallen',
];

/**
 * `sizes={['medium', 'large']}` opens the sheet at half the screen. Drag it up
 * to see more, and down to make it smaller and then close it. The list only
 * scrolls when the sheet is at its largest. The handle is a button too: press
 * it, or use the up and down arrows.
 *
 * `appearance="native"` is the look of an iOS app. Set it for the whole app
 * with `createTheme({ sheet: { appearance: 'native' } })`.
 */
export function SheetSizes() {
  const modal = useModal();
  const [appearance, setAppearance] = useState<SheetAppearance>('native');
  const [search, setSearch] = useState('');
  const stops = STOPS.filter((stop) =>
    stop.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <Stack spacing="l" alignItems="flex-start">
      <SegmentedControl
        className={playgroundStyles.segments}
        aria-label="Appearance"
        value={appearance}
        onChange={setAppearance}
        options={[
          { value: 'native', label: 'Native' },
          { value: 'default', label: 'Default' },
        ]}
      />
      <Button onClick={modal.open}>Show stops</Button>
      <Modal
        title="Line 4 to Bergkrystallen"
        description="Every 15 minutes until midnight."
        sheet
        sizes={['medium', 'large']}
        appearance={appearance}
        isOpen={modal.isOpen}
        onDismiss={modal.dismiss}
      >
        <Stack spacing="m">
          <Input
            label="Find a stop"
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
          />
          <ListGroup flush aria-label="Stops">
            {stops.map((stop) => (
              <ListGroupItem key={stop} title={stop} />
            ))}
          </ListGroup>
        </Stack>
      </Modal>
    </Stack>
  );
}

/**
 * `dismissDisabled` keeps the sheet open while it saves. A swipe gives a little
 * and springs back, and Escape, a tap outside and the close button do nothing.
 */
export function SaveInSheet() {
  const modal = useModal();
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 3000));
    setSaving(false);
    modal.dismiss();
  }

  return (
    <Stack horizontal>
      <Button onClick={modal.open}>Write a note</Button>
      <Modal
        title="New note"
        sheet
        appearance="native"
        isOpen={modal.isOpen}
        onDismiss={modal.dismiss}
        dismissDisabled={saving}
      >
        <Stack spacing="m">
          <Input label="Note" multiline rows={3} disabled={saving} />
          <Button onClick={save} isPending={saving}>
            Save
          </Button>
        </Stack>
      </Modal>
    </Stack>
  );
}

/**
 * `hasChanges` asks before the user loses what they typed. Change the text and
 * press Escape, tap outside, swipe the sheet down or use the close button.
 * With no changes it closes at once. While there are changes, the browser also
 * warns when you reload the page. Save closes the sheet without a question.
 */
export function EditWithChanges() {
  const modal = useModal();
  const [saved, setSaved] = useState('Lunch with the team');
  const [text, setText] = useState(saved);

  return (
    <Stack horizontal alignItems="center" spacing="m">
      <Button
        onClick={() => {
          setText(saved);
          modal.open();
        }}
      >
        Edit expense
      </Button>
      <span>{saved}</span>
      <Modal
        title="Expense"
        sheet={[true, false, false]}
        isOpen={modal.isOpen}
        onDismiss={modal.dismiss}
        hasChanges={text !== saved}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setSaved(text);
            modal.dismiss();
          }}
        >
          <Input
            label="What was it for?"
            value={text}
            onChange={(event) => setText(event.currentTarget.value)}
          />
          <Modal.Footer>
            <Button type="submit">Save</Button>
          </Modal.Footer>
        </form>
      </Modal>
    </Stack>
  );
}

const TEAM = [
  {
    id: 1,
    name: 'Ingrid Berg',
    role: 'Designer',
    email: 'ingrid@example.com',
    office: 'Oslo',
  },
  {
    id: 2,
    name: 'Ola Nordmann',
    role: 'Developer',
    email: 'ola@example.com',
    office: 'Bergen',
  },
  {
    id: 3,
    name: 'Kari Hansen',
    role: 'Product manager',
    email: 'kari@example.com',
    office: 'Trondheim',
  },
];

/**
 * `placement="left"` or `"right"` makes a drawer that slides in from that
 * edge and fills the height of the screen. The list behind it stays in
 * view. Swipe it toward the edge to close it. Here it is a sheet on phones,
 * with `placement={['bottom', side, side]}`. Pick a row to open it.
 *
 * `useModalFor` keeps the person while the drawer slides out. Try changing
 * the email and closing without saving. The form's `key` gives you the
 * saved address again when you open the same row.
 */
export function Drawer() {
  const [side, setSide] = useState<'left' | 'right'>('right');
  const [team, setTeam] = useState(TEAM);
  const editor = useModalFor<(typeof TEAM)[number]>();
  const person = editor.value;

  return (
    <Stack spacing="l" style={{ maxWidth: 480 }}>
      <SegmentedControl
        className={playgroundStyles.segments}
        aria-label="Side"
        value={side}
        onChange={setSide}
        options={[
          { value: 'left', label: 'Left' },
          { value: 'right', label: 'Right' },
        ]}
      />
      <ListGroup aria-label="Team">
        {team.map((member) => (
          <ListGroupItem
            key={member.id}
            title={
              <LinkOverlay
                as="button"
                type="button"
                onClick={() => editor.open(member)}
              >
                {member.name}
              </LinkOverlay>
            }
            description={member.role}
          />
        ))}
      </ListGroup>
      <Modal
        title={person?.name}
        placement={['bottom', side, side]}
        isOpen={editor.isOpen}
        onDismiss={editor.dismiss}
      >
        {person && (
          <form
            key={editor.contentKey}
            onSubmit={(event) => {
              event.preventDefault();
              const email = String(
                new FormData(event.currentTarget).get('email'),
              );
              setTeam(
                team.map((member) =>
                  member.id === person.id ? { ...member, email } : member,
                ),
              );
              editor.dismiss();
            }}
          >
            <Stack spacing="l">
              <DescriptionList divided>
                <DescriptionItem label="Role">{person.role}</DescriptionItem>
                <DescriptionItem label="Office">
                  {person.office}
                </DescriptionItem>
              </DescriptionList>
              <Input
                label="Email"
                name="email"
                type="email"
                defaultValue={person.email}
              />
            </Stack>
            <Modal.Footer>
              <Button type="submit">Save</Button>
            </Modal.Footer>
          </form>
        )}
      </Modal>
    </Stack>
  );
}
