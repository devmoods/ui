import styles from './Checkbox.stories.module.scss';

import { type SubmitEvent, useId, useState } from 'react';

import { Button } from './Button';
import { Card } from './Card';
import { Checkbox } from './Checkbox';
import { TextErrorMessage } from './Form';
import { Stack } from './Layout';
import { Money } from './Money';
import {
  Intro,
  Playground as PlaygroundLayout,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'forms';

const SHORT_LABEL = 'Send me the newsletter';
const LONG_LABEL =
  'Send me news and offers by email, about once a month. You can stop them at any time with the link at the bottom of each email.';

export function Playground() {
  const [checked, setChecked] = useState(true);
  const [indeterminate, setIndeterminate] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [error, setError] = useState(false);
  const [long, setLong] = useState(false);

  const code = jsx(
    'Checkbox',
    [
      'checked={checked}',
      'onChange={(e) => setChecked(e.currentTarget.checked)}',
      indeterminate && 'indeterminate',
      disabled && 'disabled',
      error && 'error',
    ],
    long ? 'Send me news and offers by email, …' : SHORT_LABEL,
  );

  return (
    <>
      <Intro>
        A Checkbox is a yes or no choice that is saved with a form, like
        accepting terms. For a setting that takes effect at once, use a Switch.
        The children are the label, so tapping the text also checks the box. A
        long label wraps under itself. When you control the box, the form
        follows <code>checked</code> even if you cancel the click.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Switch
              checked={indeterminate}
              onChange={(e) => setIndeterminate(e.currentTarget.checked)}
            >
              Indeterminate
            </Switch>
            <Switch
              checked={disabled}
              onChange={(e) => setDisabled(e.currentTarget.checked)}
            >
              Disabled
            </Switch>
            <Switch
              checked={error}
              onChange={(e) => setError(e.currentTarget.checked)}
            >
              Error
            </Switch>
            <Switch
              checked={long}
              onChange={(e) => setLong(e.currentTarget.checked)}
            >
              Long label
            </Switch>
          </>
        }
      >
        <div className={styles.narrow}>
          <Checkbox
            checked={checked}
            onChange={(e) => setChecked(e.currentTarget.checked)}
            indeterminate={indeterminate}
            disabled={disabled}
            error={error}
          >
            {long ? LONG_LABEL : SHORT_LABEL}
          </Checkbox>
        </div>
      </PlaygroundLayout>
    </>
  );
}

/**
 * The last step of a checkout. The user must accept the terms before they
 * can pay. When they forget, `error` marks the box, and the message is tied
 * to it with `aria-describedby`, so screen readers read it too. The
 * newsletter box is optional, and starts unchecked.
 */
export function AcceptTerms() {
  const [terms, setTerms] = useState(false);
  const [newsletter, setNewsletter] = useState(false);
  const [tried, setTried] = useState(false);
  const [paid, setPaid] = useState(false);
  const errorId = useId();
  const error = tried && !terms;

  const onSubmit = (e: SubmitEvent) => {
    e.preventDefault();
    setTried(true);
    setPaid(terms);
  };

  return (
    <Card
      className={styles.narrow}
      title="Confirm your order"
      description={
        <>
          2 items, total <Money value={1748} fractionDigits={0} />
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate>
        <Stack spacing="m" marginTop="s">
          <Stack spacing="xs">
            <Checkbox
              checked={terms}
              onChange={(e) => {
                setTerms(e.currentTarget.checked);
                setPaid(false);
              }}
              error={error}
              aria-describedby={error ? errorId : undefined}
            >
              I accept the <a href="#terms-of-sale">terms of sale</a>
            </Checkbox>
            {error && (
              <TextErrorMessage id={errorId}>
                Accept the terms to place the order
              </TextErrorMessage>
            )}
          </Stack>
          <Checkbox
            checked={newsletter}
            onChange={(e) => setNewsletter(e.currentTarget.checked)}
          >
            Send me news and offers by email. You can stop them at any time.
          </Checkbox>
          <Button type="submit" size="l">
            Pay <Money value={1748} fractionDigits={0} />
          </Button>
        </Stack>
        <p className={styles.status} aria-live="polite">
          {paid ? 'Thank you! Your order is on its way.' : ''}
        </p>
      </form>
    </Card>
  );
}
