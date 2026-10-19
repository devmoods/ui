import styles from './ImageLightbox.stories.module.scss';

import { useState } from 'react';
import {
  HiOutlineArrowsPointingOut,
  HiOutlineShoppingCart,
} from 'react-icons/hi2';

import { Badge } from './Badge';
import { Button } from './Button';
import { Grid } from './Grid';
import { ImageLightbox } from './ImageLightbox';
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

export function Playground() {
  const [count, setCount] = useState<'1' | '3' | '5'>('3');
  const lightbox = useBoolean(false);
  const [index, setIndex] = useState(0);
  const images = PHOTOS.slice(0, Number(count));

  const code = `const lightbox = useBoolean(false);
const [index, setIndex] = useState(0);

${jsx('ImageLightbox', [
  'images={photos}',
  'currentImage={index}',
  'onImageChange={setIndex}',
  'open={lightbox.value}',
  'onClose={lightbox.disable}',
])}`;

  return (
    <>
      <Intro>
        ImageLightbox shows photos full screen, one at a time. Arrow keys, the
        buttons or a swipe go to the next photo, and Escape or a swipe down
        closes it. You keep the open state and the current photo, so you can
        open it at the photo the user tapped.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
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
                ['3', '3'],
                ['5', '5'],
              ]}
            />
          </Control>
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
          open={lightbox.value}
          onClose={lightbox.disable}
        />
      </PlaygroundLayout>
    </>
  );
}

/** A product page. The big photo and the thumbnails are buttons, and a tap opens the lightbox at that photo. */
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
        images={PHOTOS}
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
  'The start at Gjendesheim',
  'Besseggen ridge',
  'View over Gjende',
  'Lunch at Veslefjellet',
  'Memurubu',
  'The boat back',
];

/** Photos from a hike in an activity app. The grid shows small photos, and the lightbox shows them big. */
export function TripPhotos() {
  const lightbox = useBoolean(false);
  const [index, setIndex] = useState(0);
  const photos = TRIP_PHOTOS.map((_, photoIndex) => PHOTOS[photoIndex % 2]);

  return (
    <Stack spacing="s">
      <h3 className="dmk-text-headline">Besseggen, 14 km</h3>
      <Grid as="ul" minItemWidth={100} spacing="xs">
        {TRIP_PHOTOS.map((title, photoIndex) => (
          <li key={title}>
            <button
              type="button"
              className={styles.tile}
              onClick={() => {
                setIndex(photoIndex);
                lightbox.enable();
              }}
            >
              <img src={photos[photoIndex]} alt={title} />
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
