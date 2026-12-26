import styles from './NumberInput.stories.module.scss';

import { useState } from 'react';
import { HiMinus, HiPlus } from 'react-icons/hi2';

import { Button } from './Button';
import { Card } from './Card';
import { Stack } from './Layout';
import { Money } from './Money';
import { NumberInput } from './NumberInput';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';
import { Text } from './Text';

export const category = 'forms';

type Locale = 'app' | 'nb' | 'en-US' | 'de';

export function Playground() {
  const [locale, setLocale] = useState<Locale>('nb');
  const [unit, setUnit] = useState(true);
  const [hint, setHint] = useState(true);
  const [limits, setLimits] = useState(false);
  const [error, setError] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [value, setValue] = useState('1499.5');

  const code = jsx('NumberInput', [
    'label="Price"',
    hint && 'hint="Before VAT"',
    error && 'error="The price is too high"',
    locale !== 'app' && `locale="${locale}"`,
    unit && 'endAdornment="kr"',
    limits && 'min={0}',
    limits && 'max={10000}',
    disabled && 'disabled',
    'defaultValue="1499.5"',
    'onChange={(e) => setPrice(e.target.value)}',
  ]);

  return (
    <>
      <Intro>
        NumberInput is a text field for numbers. It reads numbers the way the
        locale writes them: type <code>1 234,5</code> in Norwegian or{' '}
        <code>1,234.5</code> in English. The locale comes from the{' '}
        <code>locale</code> prop or from <code>LocaleProvider</code> ("App" uses
        the locale picked in the top bar). <code>onChange</code> gives the
        number as a plain JavaScript number in a string, the same in every
        locale, or <code>''</code> when the text cannot be read as a finite
        number. When the user leaves the field, the number is written back
        without groups, and <code>min</code> and <code>max</code> are applied.
        Text that is not a number, like <code>5x</code>, stays so the user can
        fix it, and the field is marked invalid. A form reset can move focus
        without saving the old edit. Canceling the reset keeps a new value
        supplied by the app. Set <code>min={0}</code> for a number keyboard on
        phones.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Locale">
              <Toggles
                name="locale"
                value={locale}
                onChange={setLocale}
                options={[
                  ['app', 'App'],
                  ['nb', 'nb'],
                  ['en-US', 'en-US'],
                  ['de', 'de'],
                ]}
              />
            </Control>
            <Switch
              checked={unit}
              onChange={(e) => setUnit(e.currentTarget.checked)}
            >
              Unit
            </Switch>
            <Switch
              checked={hint}
              onChange={(e) => setHint(e.currentTarget.checked)}
            >
              Hint
            </Switch>
            <Switch
              checked={limits}
              onChange={(e) => setLimits(e.currentTarget.checked)}
            >
              From 0 to 10 000
            </Switch>
            <Switch
              checked={error}
              onChange={(e) => setError(e.currentTarget.checked)}
            >
              Error
            </Switch>
            <Switch
              checked={disabled}
              onChange={(e) => setDisabled(e.currentTarget.checked)}
            >
              Disabled
            </Switch>
          </>
        }
      >
        <Stack spacing="s" className={styles.narrow}>
          <NumberInput
            label="Price"
            hint={hint ? 'Before VAT' : undefined}
            error={error ? 'The price is too high' : undefined}
            locale={locale === 'app' ? undefined : locale}
            endAdornment={unit ? 'kr' : undefined}
            min={limits ? 0 : undefined}
            max={limits ? 10_000 : undefined}
            disabled={disabled}
            defaultValue="1499.5"
            onChange={(e) => setValue(e.target.value)}
          />
          <Text muted>onChange value: {value === '' ? "''" : value}</Text>
        </Stack>
      </PlaygroundLayout>
    </>
  );
}

/**
 * A quantity in a shopping cart, with buttons for one more or one less. The
 * field is controlled, so the buttons just set `value`. The user can also
 * type a number, and `min` and `max` hold it between 1 and 10 when they leave
 * the field.
 */
export function Quantity() {
  const [quantity, setQuantity] = useState('2');
  const count = Number(quantity) || 0;
  const set = (next: number) =>
    setQuantity(`${Math.min(10, Math.max(1, next))}`);

  return (
    <Card
      className={styles.narrow}
      title="Coffee beans, Ethiopia, 250 g"
      description={
        <>
          <Money value={169} fractionDigits={0} /> per bag
        </>
      }
    >
      <Stack spacing="m" marginTop="m">
        <NumberInput
          className={styles.quantity}
          label="Quantity"
          hint="Up to 10 per order"
          min={1}
          max={10}
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          startAdornment={
            <Button
              variant="text"
              className={styles.iconButton}
              aria-label="One less"
              disabled={count <= 1}
              onClick={() => set(count - 1)}
            >
              <HiMinus aria-hidden />
            </Button>
          }
          endAdornment={
            <Button
              variant="text"
              className={styles.iconButton}
              aria-label="One more"
              disabled={count >= 10}
              onClick={() => set(count + 1)}
            >
              <HiPlus aria-hidden />
            </Button>
          }
        />
        <div className={styles.summary}>
          <span>Total</span>
          <Money value={count * 169} fractionDigits={0} />
        </div>
      </Stack>
    </Card>
  );
}

/**
 * Stock count in a warehouse app. A negative number takes items out, a
 * positive number puts them in. `min={-42}` stops the stock from going
 * below zero.
 */
export function StockAdjustment() {
  const inStock = 42;
  const [change, setChange] = useState('-3');
  const newStock = inStock + (Number(change) || 0);

  return (
    <Card
      className={styles.narrow}
      eyebrow="SKU 10-4471"
      title="Rain jacket, size M"
      description={`${inStock} in stock`}
    >
      <Stack spacing="m" marginTop="m">
        <NumberInput
          label="Change"
          hint="A minus for items out, like -3"
          min={-inStock}
          max={500}
          endAdornment="pcs"
          value={change}
          onChange={(e) => setChange(e.target.value)}
        />
        <div className={styles.summary}>
          <span>New stock</span>
          <span>{newStock} pcs</span>
        </div>
      </Stack>
    </Card>
  );
}
