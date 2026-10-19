import styles from './Money.stories.module.scss';

import { useState } from 'react';
import { HiOutlineShoppingCart } from 'react-icons/hi2';

import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { DescriptionItem, DescriptionList } from './DescriptionList';
import { formatNumber } from './format';
import { Stack } from './Layout';
import { LinkOverlay } from './LinkOverlay';
import { Money } from './Money';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
// @ts-expect-error: importing files
import image from './storybook/test.png';
import { Switch } from './Switch';
import { Table, TableContainer } from './Table';

export function Playground() {
  const [amount, setAmount] = useState<'small' | 'large' | 'negative'>('large');
  const [currency, setCurrency] = useState<'NOK' | 'EUR' | 'USD'>('NOK');
  const [minorUnits, setMinorUnits] = useState(false);
  const [noDecimals, setNoDecimals] = useState(false);
  const [sign, setSign] = useState(false);

  const base = { small: 49.9, large: 12_499.5, negative: -350 }[amount];
  const value = minorUnits ? Math.round(base * 100) : base;
  const locale = { NOK: undefined, EUR: 'de-DE', USD: 'en-US' }[currency];

  const code = jsx('Money', [
    `value={${value}}`,
    minorUnits && 'minorUnits',
    currency !== 'NOK' && `currency="${currency}"`,
    locale && `locale="${locale}"`,
    noDecimals && 'fractionDigits={0}',
    sign && 'signDisplay="exceptZero"',
  ]);

  return (
    <>
      <Intro>
        Money shows an amount with the right currency, spacing and decimals,
        like <Money value={1234.5} />. Digits have the same width, so amounts
        line up in lists and tables, and an amount never breaks over two lines.
        Norwegian kroner is the default.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Amount">
              <Toggles
                name="amount"
                value={amount}
                onChange={setAmount}
                options={[
                  ['small', 'Small'],
                  ['large', 'Large'],
                  ['negative', 'Negative'],
                ]}
              />
            </Control>
            <Control label="Currency">
              <Toggles
                name="currency"
                value={currency}
                onChange={setCurrency}
                options={[
                  ['NOK', 'NOK'],
                  ['EUR', 'EUR'],
                  ['USD', 'USD'],
                ]}
              />
            </Control>
            <Switch
              checked={minorUnits}
              onChange={(e) => setMinorUnits(e.currentTarget.checked)}
            >
              Value is in øre (minorUnits)
            </Switch>
            <Switch
              checked={noDecimals}
              onChange={(e) => setNoDecimals(e.currentTarget.checked)}
            >
              No decimals
            </Switch>
            <Switch
              checked={sign}
              onChange={(e) => setSign(e.currentTarget.checked)}
            >
              Always show the sign
            </Switch>
          </>
        }
      >
        <Money
          className={styles.big}
          value={value}
          minorUnits={minorUnits}
          currency={currency}
          locale={locale}
          fractionDigits={noDecimals ? 0 : undefined}
          signDisplay={sign ? 'exceptZero' : undefined}
        />
      </PlaygroundLayout>
    </>
  );
}

/** Prices on a product card. Whole kroner read best with `fractionDigits={0}`, and the old price is struck through with `as="s"`. `alignItems="baseline"` puts the two prices on the same text line. */
export function ProductCard() {
  return (
    <div style={{ maxWidth: 280 }}>
      <Card
        media={<img src={image} alt="" style={{ aspectRatio: '4 / 3' }} />}
        eyebrow="Kitchen"
        title={
          <LinkOverlay href="#coffee-grinder">
            Hand coffee grinder, steel
          </LinkOverlay>
        }
        actions={
          <Stack spacing="s" style={{ width: '100%' }}>
            <Stack horizontal spacing="s" alignItems="baseline">
              <Money
                value={899}
                fractionDigits={0}
                className="dmk-text-title3"
              />
              <Money
                as="s"
                value={1249}
                fractionDigits={0}
                className="dmk-text-muted"
              />
              <Badge intent="success">−28 %</Badge>
            </Stack>
            <Button>
              <span className="dmk-text-with-icon">
                <HiOutlineShoppingCart aria-hidden /> Add to cart
              </span>
            </Button>
          </Stack>
        }
      />
    </div>
  );
}

const INVOICE_LINES = [
  { id: 1, text: 'Web design, 12 hours', amount: 1_440_000 },
  { id: 2, text: 'Hosting, 12 months', amount: 238_800 },
  { id: 3, text: 'Discount, returning customer', amount: -50_000 },
];

/** An invoice total. Amounts from the server are often in øre, so `minorUnits` divides by 100. The totals line up at the end with `alignValues="end"`. */
export function InvoiceTotal() {
  const subtotal = INVOICE_LINES.reduce((sum, line) => sum + line.amount, 0);
  const vat = Math.round(subtotal * 0.25);

  return (
    <Card
      title="Invoice 2026-041"
      description="To Bakeriet på hjørnet AS. Due 1 November."
      style={{ maxWidth: 420 }}
    >
      <DescriptionList alignValues="end">
        {INVOICE_LINES.map((line) => (
          <DescriptionItem key={line.id} label={line.text}>
            <Money value={line.amount} minorUnits className={styles.amount} />
          </DescriptionItem>
        ))}
      </DescriptionList>
      <DescriptionList alignValues="end" className={styles.totals}>
        <DescriptionItem label="Subtotal">
          <Money value={subtotal} minorUnits />
        </DescriptionItem>
        <DescriptionItem label="VAT 25 %">
          <Money value={vat} minorUnits />
        </DescriptionItem>
        <DescriptionItem label={<strong>To pay</strong>}>
          <Money
            value={subtotal + vat}
            minorUnits
            className="dmk-text-headline"
          />
        </DescriptionItem>
      </DescriptionList>
    </Card>
  );
}

const TRANSACTIONS = [
  { id: 1, date: '14.10', text: 'Salary, Fjordkraft AS', amount: 42_350 },
  { id: 2, date: '13.10', text: 'Rema 1000 Grünerløkka', amount: -612.4 },
  { id: 3, date: '12.10', text: 'Vipps from Kari', amount: 250 },
  { id: 4, date: '11.10', text: 'Ruter, 30-day ticket', amount: -919 },
  { id: 5, date: '10.10', text: 'Rent, October', amount: -14_500 },
];

/** A bank statement. `signDisplay="exceptZero"` shows a plus on money in. Money sets `data-negative` on money out but gives it no color, so the story colors it with `.amount[data-negative]` in its own CSS. */
export function NegativeAmounts() {
  return (
    <Card style={{ maxWidth: 480 }}>
      <ul className={styles.transactions}>
        {TRANSACTIONS.map((transaction) => (
          <li key={transaction.id}>
            <span className={styles.text}>
              {transaction.text}
              <span className="dmk-text-footnote dmk-text-muted">
                {transaction.date}
              </span>
            </span>
            <Money
              value={transaction.amount}
              signDisplay="exceptZero"
              className={styles.amount}
            />
          </li>
        ))}
      </ul>
    </Card>
  );
}

const PRODUCTS = [
  { id: 1, name: 'Wool blanket', sold: 41, price: 899 },
  { id: 2, name: 'Enamel mug', sold: 318, price: 89 },
  { id: 3, name: 'Cast iron pan', sold: 12, price: 1099 },
  { id: 4, name: 'Linen tea towel', sold: 1204, price: 99.5 },
];

/** In a table column. Put the amounts on the right with `data-align="right"`, and the tabular digits make them line up. */
export function InTable() {
  return (
    <TableContainer>
      <Table
        caption="Sales this month"
        items={PRODUCTS}
        renderHeaderRow={() => (
          <tr>
            <th>Product</th>
            <th data-align="right">Sold</th>
            <th data-align="right">Price</th>
            <th data-align="right">Revenue</th>
          </tr>
        )}
        renderRow={(product) => (
          <tr key={product.id}>
            <td>{product.name}</td>
            <td data-align="right" className={styles.number}>
              {formatNumber(product.sold)}
            </td>
            <td data-align="right">
              <Money value={product.price} />
            </td>
            <td data-align="right">
              <Money value={product.sold * product.price} />
            </td>
          </tr>
        )}
      />
    </TableContainer>
  );
}
