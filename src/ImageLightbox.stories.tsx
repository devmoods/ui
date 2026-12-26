import styles from './ImageLightbox.stories.module.scss';

import { useState } from 'react';
import {
  HiOutlineArrowsPointingOut,
  HiOutlineShoppingCart,
} from 'react-icons/hi2';

import { Badge } from './Badge';
import { Button } from './Button';
import { Grid } from './Grid';
import { ImageLightbox, type ImageLightboxImage } from './ImageLightbox';
import { Stack } from './Layout';
import { Money } from './Money';
// @ts-expect-error: importing files
import fallback from './storybook/fallback.png';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
// @ts-expect-error: importing files
import image from './storybook/test.png';
import { useBoolean } from './useBoolean';

// In a real app these are the photo URLs of the product.
const PHOTOS: string[] = [image, fallback, image, fallback, image];

// Drawn landscapes, so each photo and thumbnail looks different.
function landscape(index: number) {
  const hue = (index * 47) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="hsl(${hue} 70% 45%)"/>
<stop offset="1" stop-color="hsl(${(hue + 40) % 360} 80% 80%)"/>
</linearGradient></defs>
<rect width="1200" height="800" fill="url(#s)"/>
<circle cx="${250 + ((index * 170) % 700)}" cy="230" r="80" fill="hsl(45 100% 85%)"/>
<path d="M0 560 L${200 + ((index * 90) % 300)} 300 L620 560 Z" fill="hsl(${hue} 30% 30%)"/>
<path d="M380 600 L${750 + ((index * 60) % 200)} 260 L1200 600 Z" fill="hsl(${hue} 25% 22%)"/>
<rect y="580" width="1200" height="220" fill="hsl(${(hue + 120) % 360} 35% 28%)"/>
</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const LANDSCAPES = Array.from({ length: 20 }, (_, index) => landscape(index));

export function Playground() {
  const [count, setCount] = useState<'1' | '5' | '20'>('5');
  const [thumbnails, setThumbnails] = useState<'on' | 'off'>('on');
  const [zoom, setZoom] = useState<'on' | 'off'>('on');
  const lightbox = useBoolean(false);
  const [index, setIndex] = useState(0);
  const images = LANDSCAPES.slice(0, Number(count));

  const code = `const lightbox = useBoolean(false);
const [index, setIndex] = useState(0);

${jsx('ImageLightbox', [
  'images={photos}',
  'currentImage={index}',
  'onImageChange={setIndex}',
  thumbnails === 'off' && 'thumbnails={false}',
  zoom === 'on' && 'zoom',
  'open={lightbox.value}',
  'onClose={lightbox.disable}',
])}`;

  return (
    <>
      <Intro>
        ImageLightbox shows photos full screen, one at a time. Arrow keys, the
        buttons, a swipe or the thumbnails at the bottom go to another photo.
        The strip scrolls sideways when there are many. Escape closes it, or
        drag the photo down: it follows the finger, shrinks and lets go when
        dragged far enough. You keep the open state and the current photo, so
        you can open it at the photo the user tapped. With <code>zoom</code>, a
        pinch or a double-tap zooms in on the photo, and a drag moves it.
        Reopening starts with the whole photo in view.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Photos">
              <Toggles
                name="count"
                value={count}
                onChange={(value) => {
                  setCount(value);
                  setIndex(0);
                }}
                options={[
                  ['1', '1'],
                  ['5', '5'],
                  ['20', '20'],
                ]}
              />
            </Control>
            <Control label="Thumbnails">
              <Toggles
                name="thumbnails"
                value={thumbnails}
                onChange={setThumbnails}
                options={[
                  ['on', 'On'],
                  ['off', 'Off'],
                ]}
              />
            </Control>
            <Control label="Zoom">
              <Toggles
                name="zoom"
                value={zoom}
                onChange={setZoom}
                options={[
                  ['on', 'On'],
                  ['off', 'Off'],
                ]}
              />
            </Control>
          </>
        }
      >
        <Button onClick={lightbox.enable}>
          <span className="dmk-text-with-icon">
            <HiOutlineArrowsPointingOut aria-hidden /> Show {count}{' '}
            {count === '1' ? 'photo' : 'photos'}
          </span>
        </Button>
        <ImageLightbox
          images={images}
          currentImage={Math.min(index, images.length - 1)}
          onImageChange={setIndex}
          thumbnails={thumbnails === 'on'}
          zoom={zoom === 'on'}
          open={lightbox.value}
          onClose={lightbox.disable}
        />
      </PlaygroundLayout>
    </>
  );
}

const PRODUCT_PHOTO_ALTS = [
  'The grey wool blanket folded on a bed',
  'Close-up of the woven pattern',
  'The blanket over the arm of a sofa',
  'The fringed edge of the blanket',
  'The blanket rolled up with a paper label',
];

// Alt text tells screen reader users what each photo shows.
const PRODUCT_PHOTOS: ImageLightboxImage[] = PHOTOS.map((src, index) => ({
  src,
  alt: PRODUCT_PHOTO_ALTS[index],
}));

/** A product page. The big photo and the thumbnails are buttons, and a tap opens the lightbox at that photo. Each photo has its own alt text. */
export function ProductGallery() {
  const lightbox = useBoolean(false);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState(0);

  return (
    <div className={styles.product}>
      <Stack spacing="s">
        <button
          type="button"
          className={styles.main}
          aria-label={`Show photo ${selected + 1} of ${PHOTOS.length} full screen`}
          onClick={() => {
            setIndex(selected);
            lightbox.enable();
          }}
        >
          <img src={PHOTOS[selected]} alt="" />
        </button>
        <div className={styles.thumbnails}>
          {PHOTOS.map((photo, photoIndex) => (
            <button
              // The same photo is in the list more than once.
              // oxlint-disable-next-line react/no-array-index-key
              key={photoIndex}
              type="button"
              className={styles.thumbnail}
              aria-label={`Show photo ${photoIndex + 1}`}
              aria-pressed={photoIndex === selected}
              onClick={() => setSelected(photoIndex)}
            >
              <img src={photo} alt="" />
            </button>
          ))}
        </div>
      </Stack>
      <Stack spacing="s">
        <span className="dmk-text-footnote dmk-text-muted">Røros Tweed</span>
        <h3 className="dmk-text-title2">Wool blanket, grey</h3>
        <Stack horizontal spacing="s" alignItems="center">
          <Money value={899} fractionDigits={0} className="dmk-text-title3" />
          <Badge intent="success">In stock</Badge>
        </Stack>
        <p className="dmk-text-muted">
          Woven from Norwegian wool in Røros. 150 × 210 cm.
        </p>
        <div>
          <Button size="l">
            <span className="dmk-text-with-icon">
              <HiOutlineShoppingCart aria-hidden /> Add to cart
            </span>
          </Button>
        </div>
      </Stack>
      <ImageLightbox
        images={PRODUCT_PHOTOS}
        currentImage={index}
        onImageChange={(value) => {
          setIndex(value);
          setSelected(value);
        }}
        open={lightbox.value}
        onClose={lightbox.disable}
      />
    </div>
  );
}

const TRIP_PHOTOS = [
  {
    title: 'The start at Gjendesheim',
    alt: 'Hikers by the boat dock at the end of a long lake',
  },
  {
    title: 'Besseggen ridge',
    alt: 'A narrow ridge between a green lake and a blue lake',
  },
  { title: 'View over Gjende', alt: 'A green lake far below the mountain' },
  {
    title: 'Lunch at Veslefjellet',
    alt: 'Two hikers eating on a flat rock',
  },
  { title: 'Memurubu', alt: 'Red wooden cabins by the lake' },
  { title: 'The boat back', alt: 'A white boat on the lake in the evening' },
];

/** Photos from a hike in an activity app. The grid shows small photos, and the lightbox shows them big, with the title as a caption. Pass objects with `src`, `alt` and `caption` instead of plain URLs. */
export function TripPhotos() {
  const lightbox = useBoolean(false);
  const [index, setIndex] = useState(0);
  const photos: ImageLightboxImage[] = TRIP_PHOTOS.map(
    ({ title, alt }, photoIndex) => ({
      src: LANDSCAPES[photoIndex],
      alt,
      caption: title,
    }),
  );

  return (
    <Stack spacing="s">
      <h3 className="dmk-text-headline">Besseggen, 14 km</h3>
      <Grid as="ul" minItemWidth={100} spacing="xs">
        {TRIP_PHOTOS.map(({ title, alt }, photoIndex) => (
          <li key={title}>
            <button
              type="button"
              className={styles.tile}
              onClick={() => {
                setIndex(photoIndex);
                lightbox.enable();
              }}
            >
              <img src={photos[photoIndex].src} alt={alt} />
            </button>
          </li>
        ))}
      </Grid>
      <ImageLightbox
        images={photos}
        currentImage={index}
        onImageChange={setIndex}
        open={lightbox.value}
        onClose={lightbox.disable}
      />
    </Stack>
  );
}

// A drawn screenshot of a terminal on a phone: tall, with small text.
function terminalScreenshot() {
  const lines = Array.from({ length: 60 }, (_, index) => {
    const y = 120 + index * 36;
    const text =
      index % 6 === 0
        ? `$ pnpm test --run src/Step${index / 6 + 1}.spec.tsx`
        : `  \u2713 step ${index} renders and passes (${(index * 7) % 90} ms)`;
    const color = index % 6 === 0 ? '#e5e5e5' : '#4ade80';
    return `<text x="24" y="${y}" fill="${color}">${text}</text>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 780 2400" font-family="monospace" font-size="22">
<rect width="780" height="2400" fill="#111"/>
<rect width="780" height="72" fill="#2a2a2a"/>
<text x="390" y="46" fill="#ccc" text-anchor="middle" font-size="26">Terminal</text>
${lines}
</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** Screenshots with small text, like a terminal or a pull request. With `zoom`, the reader can pinch or double-tap to read a line, drag to move along it, and double-tap again to see all of it. The buttons at the top and the + - and 0 keys do the same. */
export function Screenshots() {
  const lightbox = useBoolean(false);
  const [index, setIndex] = useState(0);
  const shots: ImageLightboxImage[] = [
    {
      src: terminalScreenshot(),
      alt: 'A terminal with the output of a test run',
      caption: 'Tall screenshot',
    },
    {
      src: LANDSCAPES[3],
      alt: 'Mountains over a lake',
      caption: 'Landscape photo',
    },
  ];

  return (
    <Stack spacing="s" alignItems="start">
      <Button
        onClick={() => {
          setIndex(0);
          lightbox.enable();
        }}
      >
        Show screenshots
      </Button>
      <ImageLightbox
        images={shots}
        currentImage={index}
        onImageChange={setIndex}
        zoom
        open={lightbox.value}
        onClose={lightbox.disable}
      />
    </Stack>
  );
}
