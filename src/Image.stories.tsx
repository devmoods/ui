import styles from './Image.stories.module.scss';

import { useState } from 'react';

import { Card } from './Card';
import { Grid } from './Grid';
import { Image, ImageContainer, type ImageFit } from './Image';
import { LinkOverlay } from './LinkOverlay';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Money } from './Money';
import { Panel } from './Panel';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

// In a real app these are photo URLs. Here they are drawn, so each one
// looks different and the story works offline.
function photo(index: number, width = 600, height = 400) {
  const hue = (index * 53 + 190) % 360;
  const peak = 120 + ((index * 97) % 260);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="hsl(${hue} 60% 55%)"/>
<stop offset="1" stop-color="hsl(${(hue + 30) % 360} 70% 85%)"/>
</linearGradient></defs>
<rect width="600" height="400" fill="url(#s)"/>
<circle cx="${460 - ((index * 70) % 300)}" cy="90" r="36" fill="hsl(45 100% 88%)"/>
<path d="M0 290 L${peak} 120 L${peak + 200} 290 Z" fill="hsl(${hue} 25% 35%)"/>
<path d="M${peak + 60} 300 L${peak + 230} 150 L600 300 Z" fill="hsl(${hue} 20% 26%)"/>
<rect y="280" width="600" height="120" fill="hsl(${(hue + 110) % 360} 30% 32%)"/>
<rect x="250" y="250" width="90" height="55" fill="hsl(10 45% 38%)"/>
<path d="M238 252 L295 212 L352 252 Z" fill="hsl(10 25% 20%)"/>
<rect x="285" y="275" width="18" height="30" fill="hsl(40 80% 75%)"/>
</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

// Shown when a photo can not load. A small icon in the middle of a 3:2
// see-through picture, so the gray background of the box shows behind it
// in every theme, and the icon stays small when the picture is stretched.
const NO_PHOTO = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="-36 -20 96 64" fill="none" stroke="#8a8f98" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
<rect x="3" y="4.5" width="18" height="15" rx="2"/>
<circle cx="8.5" cy="9.5" r="1.5"/>
<path d="M21 15.5 16 11 6 19.5"/>
</svg>`,
)}`;

// A link that does not exist, so the image fails to load.
const BROKEN = '/photos/cabin-missing.jpg';

const FITS: readonly (readonly [NonNullable<ImageFit>, string])[] = [
  ['cover', 'Cover'],
  ['contain', 'Contain'],
  ['fill', 'Fill'],
  ['scale-down', 'Scale down'],
  ['none', 'None'],
];

const FRAMES = {
  wide: '16 / 9',
  square: '1 / 1',
  tall: '3 / 4',
};

export function Playground() {
  const [fit, setFit] = useState<NonNullable<ImageFit>>('cover');
  const [frame, setFrame] = useState<keyof typeof FRAMES>('square');
  const [broken, setBroken] = useState(false);
  const [withFallback, setWithFallback] = useState(true);

  const code = `<ImageContainer style={{ aspectRatio: '${FRAMES[frame]}' }}>
  ${jsx('Image', [
    broken ? `src="${BROKEN}"` : 'src={photo}',
    withFallback && 'fallback={noPhoto}',
    'alt="A red cabin below the mountains"',
    fit !== 'cover' && `fit="${fit}"`,
  ]).replace(/\n/g, '\n  ')}
</ImageContainer>`;

  return (
    <>
      <Intro>
        Image is an <code>img</code> that fades in when it has loaded. When the
        link is broken it shows the <code>fallback</code> picture instead.{' '}
        <code>fit</code> says how the photo fills a box with a fixed size. The
        default is <code>cover</code>: the photo fills the box and is cut at the
        edges, but never stretched. <code>none</code> keeps the size of the
        photo. <code>ImageContainer</code> gives the box a gray background,
        round corners and a small zoom on hover.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Fit">
              <Toggles
                name="fit"
                wrap
                value={fit}
                onChange={setFit}
                options={FITS}
              />
            </Control>
            <Control label="Box">
              <Toggles
                name="frame"
                value={frame}
                onChange={setFrame}
                options={[
                  ['wide', 'Wide'],
                  ['square', 'Square'],
                  ['tall', 'Tall'],
                ]}
              />
            </Control>
            <Switch
              checked={broken}
              onChange={(e) => setBroken(e.currentTarget.checked)}
            >
              Broken link
            </Switch>
            <Switch
              checked={withFallback}
              onChange={(e) => setWithFallback(e.currentTarget.checked)}
            >
              Fallback
            </Switch>
          </>
        }
      >
        <ImageContainer
          className={styles.frame}
          style={{ aspectRatio: FRAMES[frame] }}
        >
          <Image
            // A new image for each case, so the fallback starts over.
            key={`${broken}-${withFallback}`}
            src={broken ? BROKEN : photo(0)}
            fallback={withFallback ? NO_PHOTO : undefined}
            alt="A red cabin below the mountains"
            fit={fit}
          />
        </ImageContainer>
      </PlaygroundLayout>
    </>
  );
}

const CABINS = [
  { id: 1, name: 'Fjellro', place: 'Hemsedal', guests: 6, price: 1850 },
  { id: 2, name: 'Lyngheia', place: 'Lofoten', guests: 4, price: 2400 },
  { id: 3, name: 'Bjørkely', place: 'Trysil', guests: 8, price: 2100 },
  // This photo is missing, so the card shows the fallback.
  { id: 4, name: 'Solbakken', place: 'Geilo', guests: 5, price: 1590 },
];

/**
 * Cabins for rent. Every photo fills the same 3:2 box with `fit="cover"`,
 * so the cards line up even when the photos have different sizes. The
 * last photo is missing, and the fallback keeps the card whole.
 * `loading="lazy"` waits with photos below the screen.
 */
export function CabinListings() {
  return (
    <Grid minItemWidth={220}>
      {CABINS.map((cabin) => (
        <Card
          key={cabin.id}
          media={
            <Image
              src={cabin.id === 4 ? BROKEN : photo(cabin.id)}
              fallback={NO_PHOTO}
              alt={`The cabin ${cabin.name} in ${cabin.place}`}
              fit="cover"
              loading="lazy"
              className={styles.listingPhoto}
            />
          }
          eyebrow={`${cabin.place} · ${cabin.guests} guests`}
          title={
            <LinkOverlay href={`#cabin-${cabin.id}`}>{cabin.name}</LinkOverlay>
          }
          description={
            <>
              <Money value={cabin.price} fractionDigits={0} /> per night
            </>
          }
        />
      ))}
    </Grid>
  );
}

const BOOKINGS = [
  { id: 1, cabin: 'Fjellro', dates: '13–16 Feb', price: 5550 },
  { id: 3, cabin: 'Bjørkely', dates: '27–29 Mar', price: 4200 },
  { id: 4, cabin: 'Solbakken', dates: '4–11 Jul', price: 11130 },
];

/**
 * Small square thumbnails in a list of bookings. `ImageContainer` gives
 * each one the same gray box and round corners. Solbakken has no photo,
 * so it shows the fallback. Without `fallback`, the browser shows a broken
 * image icon. The photos are only decoration here, as the name is next to
 * them, so `alt` is empty.
 */
export function BookingList() {
  return (
    <Panel padding="s" className={styles.list}>
      <ListGroup flush>
        {BOOKINGS.map((booking) => (
          <ListGroupItem
            key={booking.id}
            start={
              <ImageContainer className={styles.thumbnail}>
                <Image
                  src={booking.id === 4 ? BROKEN : photo(booking.id, 160, 160)}
                  fallback={NO_PHOTO}
                  alt=""
                  fit="cover"
                />
              </ImageContainer>
            }
            title={
              <LinkOverlay href={`#booking-${booking.id}`}>
                {booking.cabin}
              </LinkOverlay>
            }
            description={booking.dates}
            end={<Money value={booking.price} fractionDigits={0} />}
          />
        ))}
      </ListGroup>
    </Panel>
  );
}
