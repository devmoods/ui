import styles from './Grid.stories.module.scss';

import { useState } from 'react';
import {
  HiOutlineBolt,
  HiOutlineClock,
  HiOutlineFire,
  HiOutlineMapPin,
} from 'react-icons/hi2';

import { Badge } from './Badge';
import { Card } from './Card';
import { Grid } from './Grid';
import { LinkOverlay } from './LinkOverlay';
import { Money } from './Money';
import { Stat } from './Stat';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
// @ts-expect-error: importing files
import image from './storybook/test.png';

export const category = 'layout';

const PRODUCTS = [
  { id: 1, name: 'Wool blanket, grey', price: 899, place: 'Røros' },
  { id: 2, name: 'Coffee grinder', price: 1249, place: 'Bergen' },
  { id: 3, name: 'Enamel mug, 4 pack', price: 349, place: 'Oslo' },
  { id: 4, name: 'Cast iron pan, 28 cm', price: 1099, place: 'Trondheim' },
  { id: 5, name: 'Linen tea towels', price: 199, place: 'Tromsø' },
  { id: 6, name: 'Birch cutting board', price: 449, place: 'Lillehammer' },
];

type Width = '160' | '240' | '320';
type Spacing = 's' | 'm' | 'l';

export function Playground() {
  const [minItemWidth, setMinItemWidth] = useState<Width>('240');
  const [spacing, setSpacing] = useState<Spacing>('m');

  const code = jsx(
    'Grid',
    [
      'as="ul"',
      minItemWidth !== '240' && `minItemWidth={${minItemWidth}}`,
      spacing !== 'm' && `spacing="${spacing}"`,
    ],
    '{products.map((product) => (\n  <li key={product.id}>\n    <Card title={product.name} />\n  </li>\n))}',
  );

  return (
    <>
      <Intro>
        Grid puts items in equal columns and wraps by itself. Set{' '}
        <code>minItemWidth</code> and the grid fits as many columns as there is
        room for, so you need no breakpoints. Use it for cards, photos and
        numbers.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="minItemWidth">
              <Toggles
                name="min-item-width"
                value={minItemWidth}
                onChange={setMinItemWidth}
                options={[
                  ['160', '160'],
                  ['240', '240'],
                  ['320', '320'],
                ]}
              />
            </Control>
            <Control label="Spacing">
              <Toggles
                name="spacing"
                value={spacing}
                onChange={setSpacing}
                options={[
                  ['s', 's'],
                  ['m', 'm'],
                  ['l', 'l'],
                ]}
              />
            </Control>
          </>
        }
      >
        <Grid as="ul" minItemWidth={Number(minItemWidth)} spacing={spacing}>
          {PRODUCTS.map((product) => (
            <li key={product.id} className={styles.cell}>
              <span className="dmk-text-semibold">{product.name}</span>
              <Money
                value={product.price}
                fractionDigits={0}
                className="dmk-text-muted"
              />
            </li>
          ))}
        </Grid>
      </PlaygroundLayout>
    </>
  );
}

/** A shop page: two columns on a phone, more on a desktop. Use `as="ul"` so screen readers know how many products there are. */
export function ProductCards() {
  return (
    <Grid as="ul" minItemWidth={150}>
      {PRODUCTS.map((product) => (
        <li key={product.id} className={styles.item}>
          <Card
            media={<img src={image} alt="" className={styles.square} />}
            eyebrow={
              <span className="dmk-text-with-icon">
                <HiOutlineMapPin aria-hidden /> {product.place}
              </span>
            }
            title={
              <LinkOverlay href={`#product-${product.id}`}>
                {product.name}
              </LinkOverlay>
            }
            actions={
              <>
                <Money
                  value={product.price}
                  fractionDigits={0}
                  className="dmk-text-semibold"
                />
                {product.price < 400 && <Badge intent="success">On sale</Badge>}
              </>
            }
          />
        </li>
      ))}
    </Grid>
  );
}

const PHOTOS = [
  'Preikestolen at sunrise',
  'Lofoten in March',
  'Bryggen in the rain',
  'Trolltunga',
  'Geirangerfjorden from Ørnesvingen',
  'Northern lights over Tromsø',
  'Senja, Segla',
  'Atlanterhavsveien',
];

/** A photo album. Small items and small spacing give many columns on a desktop and two on a phone. */
export function PhotoGrid() {
  return (
    <Grid as="ul" minItemWidth={120} spacing="xs">
      {PHOTOS.map((title) => (
        <li key={title}>
          <a href={`#photo-${title}`} className={styles.photo}>
            <img src={image} alt={title} />
          </a>
        </li>
      ))}
    </Grid>
  );
}

/** Key numbers on a dashboard. The row turns into a column on a phone without any breakpoints. */
export function StatTiles() {
  return (
    <Grid minItemWidth={180}>
      <Card>
        <Stat
          label="Distance this week"
          value="42.3 km"
          change="+8.1 km"
          trend="up"
        />
      </Card>
      <Card>
        <Stat
          label="Time"
          value="3 h 41 min"
          description={
            <span className="dmk-text-with-icon">
              <HiOutlineClock aria-hidden /> 5 runs
            </span>
          }
        />
      </Card>
      <Card>
        <Stat
          label="Average pace"
          value="5:14 /km"
          change="-0:09"
          trend="down"
          upIsGood={false}
          description={
            <span className="dmk-text-with-icon">
              <HiOutlineBolt aria-hidden /> Faster than last week
            </span>
          }
        />
      </Card>
      <Card>
        <Stat
          label="Calories"
          value="2 980"
          description={
            <span className="dmk-text-with-icon">
              <HiOutlineFire aria-hidden /> About 12 slices of pizza
            </span>
          }
        />
      </Card>
    </Grid>
  );
}
