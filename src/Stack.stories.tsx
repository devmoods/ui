import styles from './Stack.stories.module.scss';

import { useId } from 'react';
import { Link } from 'react-router';

import { Button } from './Button';
import { Stack } from './Layout';
import { Money } from './Money';
import { Intro } from './storybook/Playground';

export const category = 'layout';

const LINES = [
  { id: 1, name: 'Wool blanket, grey', quantity: 1, price: 899 },
  { id: 2, name: 'Enamel mug, 4 pack', quantity: 2, price: 349 },
  { id: 3, name: 'Linen tea towels', quantity: 1, price: 199 },
];

const DELIVERY = 79;

/**
 * Stack also takes `padding`, `paddingX`, `paddingY`, `margin` and the
 * other spacing props, each with a theme token or a responsive array, and
 * `as` for the right element. Here an order summary needs no CSS for its
 * spacing: the buttons are full width in a column on a phone, and in a row
 * on the right from tablet width.
 */
export function OrderSummary() {
  const headingId = useId();
  const subtotal = LINES.reduce(
    (sum, line) => sum + line.quantity * line.price,
    0,
  );

  return (
    <>
      <Intro>
        Stack lives in <code>Layout</code>. See the{' '}
        <Link to="/components/Layout">Layout page</Link> for a playground with
        direction, gap, alignment and wrap, and for common recipes.
      </Intro>
      <Stack
        as="section"
        aria-labelledby={headingId}
        paddingX={['m', 'l', 'l']}
        paddingY="m"
        spacing="s"
        className={styles.summary}
      >
        <h2 id={headingId} className="dmk-text-headline">
          Your order
        </h2>
        <Stack as="ul" spacing="s" className={styles.list}>
          {LINES.map((line) => (
            <Stack
              as="li"
              key={line.id}
              horizontal
              justifyContent="space-between"
              alignItems="baseline"
              spacing="m"
            >
              <span>
                {line.name}
                {line.quantity > 1 && (
                  <span className="dmk-text-muted"> × {line.quantity}</span>
                )}
              </span>
              <Money value={line.quantity * line.price} fractionDigits={0} />
            </Stack>
          ))}
        </Stack>
        <Stack horizontal justifyContent="space-between" spacing="m">
          <span className="dmk-text-muted">Delivery, Posten pick up</span>
          <Money value={DELIVERY} fractionDigits={0} />
        </Stack>
        <Stack
          horizontal
          justifyContent="space-between"
          spacing="m"
          paddingTop="s"
          className={styles.total}
        >
          <strong>Total</strong>
          <strong>
            <Money value={subtotal + DELIVERY} fractionDigits={0} />
          </strong>
        </Stack>
        <Stack
          horizontal={[false, true, true]}
          justifyContent="flex-end"
          spacing="s"
          marginTop="s"
        >
          <Button variant="outlined">Continue shopping</Button>
          <Button>Go to payment</Button>
        </Stack>
      </Stack>
    </>
  );
}
