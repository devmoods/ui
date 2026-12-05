import { useState } from 'react';

import { Button } from './Button';
import { Card } from './Card';
import { Grid } from './Grid';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Money } from './Money';
import { Panel } from './Panel';
import { Select } from './Select';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';
import {
  Text,
  TEXT_VARIANTS,
  TEXT_WEIGHTS,
  type TextVariant,
  type TextWeight,
} from './Text';

type Element = 'p' | 'h2' | 'span';

export function Playground() {
  const [as, setAs] = useState<Element>('h2');
  const [variant, setVariant] = useState<TextVariant | ''>('title2');
  const [weight, setWeight] = useState<TextWeight | ''>('');
  const [muted, setMuted] = useState(false);
  const [danger, setDanger] = useState(false);

  const code = jsx(
    'Text',
    [
      as !== 'p' && `as="${as}"`,
      variant && `variant="${variant}"`,
      weight !== '' &&
        (typeof weight === 'number'
          ? `weight={${weight}}`
          : `weight="${weight}"`),
      muted && 'muted',
      danger && 'danger',
    ],
    'Orders this week',
  );

  return (
    <>
      <Intro>
        Text has the sizes, weights and colors of the theme. The look and the
        element are separate: <code>variant</code> is how it looks, and{' '}
        <code>as</code> is what it is, like a heading. The default element is{' '}
        <code>p</code>. Without <code>variant</code>, the size comes from the
        parent. A <code>weight</code> is a name or a number: <code>normal</code>{' '}
        is 400 and <code>bold</code> is 700.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Select
              label="Variant"
              value={variant}
              onChange={(e) =>
                setVariant(e.currentTarget.value as TextVariant | '')
              }
            >
              <option value="">None</option>
              {TEXT_VARIANTS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
            <Select
              label="Weight"
              value={String(weight)}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setWeight(
                  value === ''
                    ? ''
                    : (TEXT_WEIGHTS.find((w) => String(w) === value) ?? ''),
                );
              }}
            >
              <option value="">None</option>
              {TEXT_WEIGHTS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
            <Control label="Element">
              <Toggles
                name="as"
                value={as}
                onChange={setAs}
                options={[
                  ['p', 'p'],
                  ['h2', 'h2'],
                  ['span', 'span'],
                ]}
              />
            </Control>
            <Switch
              checked={muted}
              onChange={(e) => setMuted(e.currentTarget.checked)}
            >
              Muted
            </Switch>
            <Switch
              checked={danger}
              onChange={(e) => setDanger(e.currentTarget.checked)}
            >
              Danger
            </Switch>
          </>
        }
      >
        <Text
          as={as}
          variant={variant || undefined}
          weight={weight === '' ? undefined : weight}
          muted={muted}
          danger={danger}
        >
          Orders this week
        </Text>
      </PlaygroundLayout>
    </>
  );
}

/** All the sizes, with the normal weight of each, and semibold. */
export function Variants() {
  return (
    <Stack spacing="l">
      {TEXT_VARIANTS.map((variant) => (
        <Stack key={variant} spacing="xxs">
          <Text variant="caption1" muted>
            {variant}
          </Text>
          <Text variant={variant}>Fresh bread every morning</Text>
          <Text variant={variant} weight="semibold">
            Fresh bread every morning
          </Text>
        </Stack>
      ))}
    </Stack>
  );
}

/**
 * A page: one `h1`, then an `h2` for each card. The levels follow the page,
 * and `variant` sets the size.
 */
export function PageHeadings() {
  return (
    <Stack spacing="l">
      <Stack spacing="xs">
        <Text as="h1" variant="title1" weight="semibold">
          Fjellstua Bakeri
        </Text>
        <Text variant="subhead" muted>
          Open today from 07 to 17
        </Text>
      </Stack>
      <Grid minItemWidth={220}>
        <Card>
          <Stack spacing="xs">
            <Text as="h2" variant="headline">
              Orders
            </Text>
            <Text variant="title1">24</Text>
            <Text variant="footnote" muted>
              Updated 5 minutes ago
            </Text>
          </Stack>
        </Card>
        <Card>
          <Stack spacing="xs">
            <Text as="h2" variant="headline">
              Sales
            </Text>
            <Text variant="title1">
              <Money value={8450} fractionDigits={0} />
            </Text>
            <Text variant="footnote" muted>
              12% more than last Friday
            </Text>
          </Stack>
        </Card>
      </Grid>
    </Stack>
  );
}

/** `as="span"` is for a part of a line. It only changes what you set. */
export function InsideALine() {
  return (
    <Panel style={{ maxWidth: 420 }}>
      <ListGroup flush>
        <ListGroupItem
          title="Sourdough"
          description="Ready at 09:30"
          end={
            <span>
              <Text as="span" weight="semibold">
                79 kr
              </Text>{' '}
              <Text as="span" variant="footnote" muted>
                each
              </Text>
            </span>
          }
        />
        <ListGroupItem
          title="Cinnamon buns"
          description={
            <Text as="span" danger>
              Sold out
            </Text>
          }
          end={
            <span>
              <Text as="span" weight="semibold">
                39 kr
              </Text>{' '}
              <Text as="span" variant="footnote" muted>
                each
              </Text>
            </span>
          }
        />
      </ListGroup>
    </Panel>
  );
}

/**
 * `danger` is for a short error next to what failed. `role="alert"` makes
 * screen readers say it. Use `Alert` when the error needs a box.
 */
export function ErrorText() {
  const [failed, setFailed] = useState(true);

  return (
    <Panel style={{ maxWidth: 420 }}>
      <Stack spacing="s">
        <Text as="h2" variant="headline">
          Opening hours
        </Text>
        <Text>Monday to Friday, 07 to 17</Text>
        <div role="alert">
          {failed && (
            <Text variant="footnote" danger>
              Could not save the new hours. Check the network and try again.
            </Text>
          )}
        </div>
        <Stack horizontal>
          <Button size="s" onClick={() => setFailed(!failed)}>
            {failed ? 'Try again' : 'Show the error'}
          </Button>
        </Stack>
      </Stack>
    </Panel>
  );
}
