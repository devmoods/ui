import styles from './CheckboxGroup.stories.module.scss';

import { useId, useState } from 'react';

import { Button } from './Button';
import { Card } from './Card';
import { Checkbox } from './Checkbox';
import {
  CheckboxGroup,
  InlineCheckboxGroupLayout,
  StandardCheckboxGroupLayout,
} from './CheckboxGroup';
import { FieldSet, Legend, TextErrorMessage } from './Form';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Money } from './Money';
import {
  Intro,
  Playground as PlaygroundLayout,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'forms';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function Playground() {
  const [days, setDays] = useState(['Tue', 'Thu']);
  const [inline, setInline] = useState(true);
  const [disabled, setDisabled] = useState(false);
  const [error, setError] = useState(false);
  const legendId = useId();
  const errorId = useId();

  const code = jsx(
    'CheckboxGroup',
    [
      'name="days"',
      'aria-labelledby={legendId}',
      'value={days}',
      'onChange={setDays}',
      inline && 'as={Stack}',
      inline && 'horizontal',
      inline && 'wrap',
      disabled && 'disabled',
      error && 'error',
    ],
    '<Checkbox value="Mon">Mon</Checkbox>\n…\n<Checkbox value="Sun" disabled>Sun</Checkbox>',
  );

  return (
    <>
      <Intro>
        CheckboxGroup holds the value of many checkboxes as a list of strings.
        Each Checkbox gets its <code>value</code>, and the group checks it when
        the value is in the list. <code>disabled</code> and <code>error</code>{' '}
        on the group go to all options, but an option's own{' '}
        <code>disabled</code> wins: Sunday stays off. Name the group with a{' '}
        <code>Legend</code>. By default the options are stacked. With{' '}
        <code>as={'{Stack}'}</code> and <code>horizontal wrap</code> they sit on
        one line, and wrap on a phone. Call <code>preventDefault()</code> in an
        option's <code>onClick</code> or <code>onChange</code> to keep the
        current selection.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Switch
              checked={inline}
              onChange={(e) => setInline(e.currentTarget.checked)}
            >
              On one line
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
          </>
        }
      >
        <FieldSet error={error}>
          <Legend id={legendId}>Which days can we deliver?</Legend>
          <CheckboxGroup
            name="days"
            aria-labelledby={legendId}
            aria-describedby={error ? errorId : undefined}
            value={days}
            onChange={setDays}
            disabled={disabled}
            error={error}
            // The same as `as={Stack} horizontal wrap` on one line.
            as={
              inline ? InlineCheckboxGroupLayout : StandardCheckboxGroupLayout
            }
            wrap={inline}
          >
            {DAYS.map((day) => (
              <Checkbox key={day} value={day} disabled={day === 'Sun'}>
                {day}
              </Checkbox>
            ))}
          </CheckboxGroup>
          {error && (
            <TextErrorMessage id={errorId}>
              Pick at least one day
            </TextErrorMessage>
          )}
        </FieldSet>
      </PlaygroundLayout>
    </>
  );
}

const EXTRAS = [
  { value: 'cheese', label: 'Extra cheese', price: 29 },
  { value: 'jalapenos', label: 'Jalapeños', price: 19 },
  { value: 'pepperoni', label: 'Pepperoni', price: 35 },
  { value: 'truffle', label: 'Truffle oil', price: 45, soldOut: true },
  { value: 'dip', label: 'Garlic dip', price: 25 },
];

/**
 * Extras on a pizza. The label can hold more than text, here the price. An
 * option that is sold out is disabled with the reason in the label. The
 * total in the button follows the choice.
 */
export function Extras() {
  const [extras, setExtras] = useState(['cheese']);
  const legendId = useId();
  const total =
    149 +
    EXTRAS.filter((extra) => extras.includes(extra.value)).reduce(
      (sum, extra) => sum + extra.price,
      0,
    );

  return (
    <Card
      className={styles.narrow}
      title="Margherita"
      description="Tomato, mozzarella and fresh basil"
    >
      <Stack spacing="l" marginTop="m">
        <FieldSet>
          <Legend id={legendId}>Extras</Legend>
          <CheckboxGroup
            name="extras"
            aria-labelledby={legendId}
            value={extras}
            onChange={setExtras}
          >
            {EXTRAS.map((extra) => (
              <Checkbox
                key={extra.value}
                value={extra.value}
                disabled={extra.soldOut}
              >
                {extra.label}{' '}
                <span className={styles.muted}>
                  {extra.soldOut ? (
                    '(sold out)'
                  ) : (
                    <>
                      +<Money value={extra.price} fractionDigits={0} />
                    </>
                  )}
                </span>
              </Checkbox>
            ))}
          </CheckboxGroup>
        </FieldSet>
        <Button size="l">
          Add to order · <Money value={total} fractionDigits={0} />
        </Button>
      </Stack>
    </Card>
  );
}

/**
 * The user must pick at least one. `error` on the group marks all options, and
 * the message says what to do. "All channels" is `indeterminate` when only
 * some are picked.
 */
export function SelectAll() {
  const channels = ['Email', 'Text message', 'Push'];
  const [value, setValue] = useState(['Email']);
  const error = value.length === 0;
  const errorId = useId();

  return (
    <Card
      className={styles.narrow}
      title="Order updates"
      description="How should we tell you when the parcel is on its way?"
    >
      <Stack spacing="s" marginTop="m">
        <Checkbox
          checked={value.length > 0}
          indeterminate={value.length > 0 && value.length < channels.length}
          onChange={() =>
            setValue(value.length === channels.length ? [] : channels)
          }
        >
          All channels
        </Checkbox>
        <CheckboxGroup
          className={styles.indent}
          name="channels"
          aria-label="Channels"
          aria-describedby={error ? errorId : undefined}
          value={value}
          onChange={setValue}
          error={error}
        >
          {channels.map((channel) => (
            <Checkbox key={channel} value={channel}>
              {channel}
            </Checkbox>
          ))}
        </CheckboxGroup>
        {error && (
          <TextErrorMessage id={errorId}>
            Pick at least one channel
          </TextErrorMessage>
        )}
      </Stack>
    </Card>
  );
}

const RECIPES = [
  { title: 'Lentil soup', tags: ['Vegan', 'Gluten free', 'Cheap'] },
  { title: 'Fish cakes', tags: ['Lactose free', 'Freezes well'] },
  { title: 'Tomato pasta', tags: ['Vegan', 'Lactose free', 'Under 20 min'] },
  { title: 'Omelette', tags: ['Gluten free', 'Cheap', 'Under 20 min'] },
  { title: 'Chili', tags: ['Gluten free', 'Cheap', 'Freezes well'] },
];

const TAGS = [...new Set(RECIPES.flatMap((recipe) => recipe.tags))];

/**
 * Chips that filter a list by many choices. Press a chip again to turn it
 * off. A chip that gives no hits is disabled, so the list is never empty.
 */
export function Chips() {
  const [value, setValue] = useState<string[]>([]);

  const matches = (tags: string[]) =>
    RECIPES.filter((recipe) => tags.every((tag) => recipe.tags.includes(tag)));

  return (
    <Stack className={styles.list}>
      <CheckboxGroup
        variant="chips"
        name="tags"
        aria-label="Tags"
        value={value}
        onChange={setValue}
      >
        {TAGS.map((tag) => (
          <Checkbox
            key={tag}
            value={tag}
            disabled={matches([...value, tag]).length === 0}
          >
            {tag}
          </Checkbox>
        ))}
      </CheckboxGroup>
      <ListGroup>
        {matches(value).map((recipe) => (
          <ListGroupItem
            key={recipe.title}
            title={recipe.title}
            description={recipe.tags.join(', ')}
          />
        ))}
      </ListGroup>
    </Stack>
  );
}
