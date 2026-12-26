import styles from './Input.stories.module.scss';

import { useId, useState, type SubmitEvent } from 'react';
import { HiOutlineEye, HiOutlineEyeSlash } from 'react-icons/hi2';

import { Button } from './Button';
import { Card } from './Card';
import { TextErrorMessage } from './Form';
import { Input } from './Input';
import { Stack } from './Layout';
import { Money } from './Money';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'forms';

export function Playground() {
  const [adornment, setAdornment] = useState<'none' | 'start' | 'end'>('end');
  const [hint, setHint] = useState(true);
  const [error, setError] = useState(false);
  const [multiline, setMultiline] = useState(false);
  const [autoGrow, setAutoGrow] = useState(true);
  const [disabled, setDisabled] = useState(false);

  const code = jsx('Input', [
    multiline ? 'label="Note to the driver"' : 'label="Weight"',
    hint &&
      (multiline
        ? 'hint="Where to leave the parcel"'
        : 'hint="Round up to the nearest kg"'),
    error && 'error="Must be 30 kg or less"',
    !multiline && adornment === 'start' && 'startAdornment="≈"',
    !multiline && adornment === 'end' && 'endAdornment="kg"',
    !multiline && 'inputMode="decimal"',
    multiline && 'multiline',
    multiline && autoGrow && 'autoGrow',
    disabled && 'disabled',
  ]);

  return (
    <>
      <Intro>
        Input is a text field with its label, hint and error message. Give it a{' '}
        <code>label</code> so it has a name, put units like kr or kg in an
        adornment, and set <code>multiline</code> for longer text. With{' '}
        <code>autoGrow</code> the field grows with the text, which is good on
        phones.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Adornment">
              <Toggles
                name="adornment"
                value={adornment}
                onChange={setAdornment}
                options={[
                  ['none', 'None'],
                  ['start', 'Start'],
                  ['end', 'End'],
                ]}
              />
            </Control>
            <Switch
              checked={hint}
              onChange={(e) => setHint(e.currentTarget.checked)}
            >
              Hint
            </Switch>
            <Switch
              checked={error}
              onChange={(e) => setError(e.currentTarget.checked)}
            >
              Error
            </Switch>
            <Switch
              checked={multiline}
              onChange={(e) => setMultiline(e.currentTarget.checked)}
            >
              Multiline
            </Switch>
            {multiline && (
              <Switch
                checked={autoGrow}
                onChange={(e) => setAutoGrow(e.currentTarget.checked)}
              >
                Grow with the text
              </Switch>
            )}
            <Switch
              checked={disabled}
              onChange={(e) => setDisabled(e.currentTarget.checked)}
            >
              Disabled
            </Switch>
          </>
        }
      >
        <div style={{ maxWidth: 360 }}>
          {multiline ? (
            <Input
              key="multiline"
              label="Note to the driver"
              hint={hint ? 'Where to leave the parcel' : undefined}
              error={error ? 'Must be 30 kg or less' : undefined}
              multiline
              autoGrow={autoGrow}
              defaultValue="Leave it by the back door, please."
              disabled={disabled}
            />
          ) : (
            <Input
              key="single"
              label="Weight"
              hint={hint ? 'Round up to the nearest kg' : undefined}
              error={error ? 'Must be 30 kg or less' : undefined}
              startAdornment={adornment === 'start' ? '≈' : undefined}
              endAdornment={adornment === 'end' ? 'kg' : undefined}
              inputMode="decimal"
              defaultValue="32"
              disabled={disabled}
            />
          )}
        </div>
      </PlaygroundLayout>
    </>
  );
}

/**
 * Keep the conversation visible with a one-line reply that grows up to
 * `8rem`. The project brief starts at four lines and can use half the
 * screen. Paste a few paragraphs into either field to try scrolling.
 * Use `autoGrowMaxHeight="none"` when the full text should stay visible.
 */
export function AutoGrow() {
  const [brief, setBrief] = useState('');
  const template = 'Goal\n\nAudience\n\nDeliverables\n\nDeadline\n';

  return (
    <Stack horizontal={[false, true, true]} alignItems="start">
      <Stack as="form" spacing="s" alignItems="start">
        <Input
          label="Reply"
          multiline
          autoGrow
          rows={1}
          autoGrowMaxHeight="8rem"
          placeholder="Write a reply"
        />
        <Button type="reset" variant="outlined" size="m">
          Clear reply
        </Button>
      </Stack>
      <Stack spacing="s" alignItems="start">
        <Input
          label="Project brief"
          multiline
          autoGrow
          rows={4}
          value={brief}
          onChange={(e) => setBrief(e.currentTarget.value)}
        />
        <Button
          type="button"
          variant="outlined"
          size="m"
          onClick={() => setBrief(brief ? '' : template)}
        >
          {brief ? 'Clear brief' : 'Insert template'}
        </Button>
      </Stack>
    </Stack>
  );
}

/**
 * A sign in form. The eye button shows the password. It is a real button
 * with a name and `aria-pressed`, so it works with the keyboard and screen
 * readers.
 */
export function SignIn() {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <Card className={styles.form} title="Sign in to Turbo Kafé">
      <form onSubmit={(e) => e.preventDefault()}>
        <Stack spacing="m" marginTop="s">
          <Input
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="kari@example.no"
            required
          />
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            name="password"
            autoComplete="current-password"
            required
            endAdornment={
              <Button
                variant="text"
                className={styles.iconButton}
                aria-label="Show password"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((show) => !show)}
              >
                {showPassword ? (
                  <HiOutlineEyeSlash aria-hidden />
                ) : (
                  <HiOutlineEye aria-hidden />
                )}
              </Button>
            }
          />
          <Button type="submit" size="l">
            Sign in
          </Button>
          <Button as="a" variant="text" href="#forgot-password">
            Forgot your password?
          </Button>
        </Stack>
      </form>
    </Card>
  );
}

/**
 * An invoice line. Units sit in adornments, so the user types only the
 * number. `inputMode="decimal"` gives a number keyboard on phones.
 */
export function InvoiceLine() {
  const [hours, setHours] = useState('7,5');
  const [rate, setRate] = useState('1250');

  const toNumber = (value: string) => Number(value.replace(',', '.')) || 0;
  const total = toNumber(hours) * toNumber(rate);

  return (
    <Card className={styles.form} title="Invoice #1043 · Fjordlys AS">
      <Stack spacing="m" marginTop="s">
        <Input label="Description" defaultValue="Design of new web shop" />
        <div className={styles.row}>
          <Input
            label="Hours"
            inputMode="decimal"
            value={hours}
            onChange={(e) => setHours(e.currentTarget.value)}
            endAdornment="h"
          />
          <Input
            label="Rate"
            inputMode="decimal"
            value={rate}
            onChange={(e) => setRate(e.currentTarget.value)}
            startAdornment="kr"
            endAdornment="/h"
          />
        </div>
        <div className={styles.total}>
          <span>Total, before VAT</span>
          <Money value={total} />
        </div>
      </Stack>
    </Card>
  );
}

/**
 * Check a field when the user leaves it, not on every key press. The label
 * and hint stay, and screen readers read the error out.
 */
export function Validation() {
  const [postalCode, setPostalCode] = useState('03');
  const [touched, setTouched] = useState(true);
  const error =
    touched && !/^\d{4}$/.test(postalCode)
      ? 'A postal code has 4 digits, like 0150'
      : undefined;

  return (
    <Card className={styles.form} title="Delivery address">
      <Stack spacing="m" marginTop="s">
        <Input
          label="Street address"
          autoComplete="street-address"
          defaultValue="Thorvald Meyers gate 12"
        />
        <div className={styles.row}>
          <Input
            label="Postal code"
            autoComplete="postal-code"
            inputMode="numeric"
            maxLength={4}
            value={postalCode}
            onChange={(e) => setPostalCode(e.currentTarget.value)}
            onBlur={() => setTouched(true)}
            error={error}
          />
          <Input
            label="City"
            autoComplete="address-level2"
            defaultValue="Oslo"
          />
        </div>
        <Input
          label="Phone"
          type="tel"
          autoComplete="tel"
          hint="The driver sends a text when they are close"
          startAdornment="+47"
          defaultValue="912 34 567"
        />
      </Stack>
    </Card>
  );
}

/**
 * One error for two fields. Show the message under both, set `aria-invalid`
 * on each field, and point `aria-describedby` at the message. Screen readers
 * read it with each field, and both fields get the error border.
 */
export function SharedError() {
  const [min, setMin] = useState('5000');
  const [max, setMax] = useState('2000');
  const invalid = Number(min) > Number(max);
  const errorId = useId();

  return (
    <Card className={styles.form} title="Price range">
      <Stack spacing="xs" marginTop="s">
        <div className={styles.row}>
          <Input
            label="From"
            inputMode="numeric"
            endAdornment="kr"
            value={min}
            onChange={(e) => setMin(e.currentTarget.value)}
            aria-invalid={invalid}
            aria-describedby={invalid ? errorId : undefined}
          />
          <Input
            label="To"
            inputMode="numeric"
            endAdornment="kr"
            value={max}
            onChange={(e) => setMax(e.currentTarget.value)}
            aria-invalid={invalid}
            aria-describedby={invalid ? errorId : undefined}
          />
        </div>
        {invalid && (
          <TextErrorMessage id={errorId}>
            "From" must be lower than "To"
          </TextErrorMessage>
        )}
      </Stack>
    </Card>
  );
}

/**
 * A message to a seller. `multiline` gives a text area, and `rows` sets its
 * height. The hint counts the characters left.
 */
export function Message() {
  const max = 300;
  const [message, setMessage] = useState(
    'Hi! Is the bike still for sale? I can pick it up in Bergen on Saturday.',
  );
  const [sent, setSent] = useState(false);

  const onSubmit = (e: SubmitEvent) => {
    e.preventDefault();
    setSent(true);
  };

  return (
    <Card
      className={styles.form}
      eyebrow="Used bikes · Bergen"
      title="Ask about: Bike, 28 inch, 7 gears"
      description="Seller: Ingrid Solberg"
    >
      <form onSubmit={onSubmit}>
        <Stack spacing="m" marginTop="s">
          <Input
            label="Message"
            multiline
            rows={5}
            maxLength={max}
            hint={`${max - message.length} characters left`}
            value={message}
            onChange={(e) => {
              setMessage(e.currentTarget.value);
              setSent(false);
            }}
          />
          <Stack horizontal alignItems="center" justifyContent="space-between">
            <span className={styles.muted} aria-live="polite">
              {sent ? 'Message sent' : ''}
            </span>
            <Button type="submit" size="m" disabled={message.trim() === ''}>
              Send message
            </Button>
          </Stack>
        </Stack>
      </form>
    </Card>
  );
}
