import { useState } from 'react';
import {
  HiOutlineArrowTopRightOnSquare,
  HiOutlineHeart,
  HiOutlineMapPin,
} from 'react-icons/hi2';

import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Grid } from './Grid';
import { Stack } from './Layout';
import { LinkOverlay } from './LinkOverlay';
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

export const category = 'layout';

const PRODUCTS = [
  { id: 1, name: 'Oak dining table', price: 'kr 2 400', place: 'Oslo' },
  { id: 2, name: 'Four chairs, painted', price: 'kr 800', place: 'Bergen' },
  {
    id: 3,
    name: 'Floor lamp with a very long name',
    price: 'kr 350',
    place: 'Trondheim',
  },
  { id: 4, name: 'Bookshelf', price: 'kr 600', place: 'Oslo' },
  { id: 5, name: 'Rug, 200 × 300', price: 'kr 1 100', place: 'Stavanger' },
];

export function Playground() {
  const [media, setMedia] = useState(true);
  const [horizontal, setHorizontal] = useState(false);
  const [clickable, setClickable] = useState(true);
  const [actions, setActions] = useState(true);
  const [elevation, setElevation] = useState<'0' | '1' | '2'>('0');
  const [titleAs, setTitleAs] = useState<'h2' | 'h3' | 'p'>('h3');

  const code = jsx('Card', [
    media && 'media={<img src={photo} alt="" />}',
    'eyebrow="Oslo"',
    clickable
      ? 'title={<LinkOverlay href="/products/1">Oak dining table</LinkOverlay>}'
      : 'title="Oak dining table"',
    titleAs !== 'h3' && `titleAs="${titleAs}"`,
    'description="Seats six. Some marks on the top."',
    actions && 'actions={<Button>Save</Button>}',
    horizontal && 'horizontal',
    elevation !== '0' && `elevation="${elevation}"`,
  ]);

  return (
    <>
      <Intro>
        A Card shows one thing in a list or a grid: a product, a post, an
        activity. Put a <code>LinkOverlay</code> in the title and the whole card
        becomes a link. Buttons in the card still work on their own. The title
        is an <code>h3</code>; pick another level with <code>titleAs</code>.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Media">
              <Toggles
                name="layout"
                value={horizontal ? 'left' : 'top'}
                onChange={(value) => setHorizontal(value === 'left')}
                options={[
                  ['top', 'On top'],
                  ['left', 'On the left'],
                ]}
              />
            </Control>
            <Control label="Elevation">
              <Toggles
                name="elevation"
                value={elevation}
                onChange={setElevation}
                options={[
                  ['0', 'Border'],
                  ['1', '1'],
                  ['2', '2'],
                ]}
              />
            </Control>
            <Control label="Title">
              <Toggles
                name="titleAs"
                value={titleAs}
                onChange={setTitleAs}
                options={[
                  ['h2', 'h2'],
                  ['h3', 'h3'],
                  ['p', 'Not a heading'],
                ]}
              />
            </Control>
            <Switch
              checked={media}
              onChange={(e) => setMedia(e.currentTarget.checked)}
            >
              Image
            </Switch>
            <Switch
              checked={clickable}
              onChange={(e) => setClickable(e.currentTarget.checked)}
            >
              Whole card is a link
            </Switch>
            <Switch
              checked={actions}
              onChange={(e) => setActions(e.currentTarget.checked)}
            >
              Actions
            </Switch>
          </>
        }
      >
        <div style={{ maxWidth: horizontal ? 520 : 300 }}>
          <Card
            media={
              media ? (
                <img
                  src={image}
                  alt=""
                  style={horizontal ? undefined : { aspectRatio: '4 / 3' }}
                />
              ) : undefined
            }
            eyebrow="Oslo"
            title={
              clickable ? (
                <LinkOverlay href="#oak-dining-table">
                  Oak dining table
                </LinkOverlay>
              ) : (
                'Oak dining table'
              )
            }
            titleAs={titleAs}
            description="Seats six. Some marks on the top."
            actions={
              actions ? (
                <Button variant="outlined">
                  <span className="dmk-text-with-icon">
                    <HiOutlineHeart aria-hidden /> Save
                  </span>
                </Button>
              ) : undefined
            }
            horizontal={horizontal}
            elevation={elevation}
          />
        </div>
      </PlaygroundLayout>
    </>
  );
}

/** A grid of products. `Grid` fits as many columns as there is room for: two on a phone, more on a desktop. */
export function ProductGrid() {
  return (
    <Grid as="ul" minItemWidth={150}>
      {PRODUCTS.map((product) => (
        <li key={product.id} style={{ display: 'flex' }}>
          <Card
            media={<img src={image} alt="" style={{ aspectRatio: '1' }} />}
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
            actions={<strong>{product.price}</strong>}
          />
        </li>
      ))}
    </Grid>
  );
}

const ACTIVITIES = [
  {
    id: 1,
    name: 'Morning run',
    when: 'Today, 07:12',
    stats: '10.2 km · 52:10 · 5:07 /km',
    best: true,
  },
  {
    id: 2,
    name: 'Intervals at the track',
    when: 'Yesterday, 18:30',
    stats: '8.0 km · 36:05 · 4:31 /km',
    best: false,
  },
];

/** Media on the left from tablet width, on top on phones. */
export function Horizontal() {
  return (
    <Stack spacing="m" style={{ maxWidth: 640 }}>
      {ACTIVITIES.map((activity) => (
        <Card
          key={activity.id}
          horizontal={[false, true, true]}
          media={<img src={image} alt="" style={{ minHeight: 140 }} />}
          eyebrow={activity.when}
          title={
            <LinkOverlay href={`#activity-${activity.id}`}>
              {activity.name}
            </LinkOverlay>
          }
          description={activity.stats}
          actions={
            <>
              {activity.best && (
                <Badge intent="success" pill>
                  Personal best
                </Badge>
              )}
              <Button as="a" href="#strava" variant="outlined" size="s">
                <span className="dmk-text-with-icon">
                  Open in Strava <HiOutlineArrowTopRightOnSquare aria-hidden />
                </span>
              </Button>
            </>
          }
        />
      ))}
    </Stack>
  );
}

/** Without media, a Card is a box with a title and some content. */
export function TextOnly() {
  return (
    <Grid minItemWidth={220}>
      <Card title="Orders" description="12 waiting to be sent" />
      <Card title="Products" description="48 for sale, 3 sold out" />
      <Card
        title="Shop"
        description="Open. Customers can place orders."
        actions={<Button variant="outlined">Close the shop</Button>}
      />
    </Grid>
  );
}

/**
 * A shared folder with its link. The link has no spaces, and wraps in the
 * card instead of being cut off.
 */
export function SharedLink() {
  return (
    <Grid minItemWidth={220}>
      <Card
        title="Cabin photos 2026"
        description="https://files.fjellstua.no/shared/folders/7f3c9a1e2b4d4f6a8c0e1d2f3a4b5c6d"
        actions={<Button variant="outlined">Copy link</Button>}
      />
    </Grid>
  );
}
