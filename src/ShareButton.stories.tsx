import { useState } from 'react';
import { HiOutlineHeart, HiOutlineMapPin } from 'react-icons/hi2';

import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Grid } from './Grid';
import { Stack } from './Layout';
import { Money } from './Money';
import { ShareButton } from './ShareButton';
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

const LINKS = {
  product: {
    title: 'Wool blanket, grey',
    url: 'https://fjellbutikken.no/products/wool-blanket-grey',
  },
  run: {
    title: 'Morning run along Akerselva',
    url: 'https://lopelogg.no/runs/8812',
  },
} as const;

export function Playground() {
  const [link, setLink] = useState<keyof typeof LINKS>('product');
  const { title, url } = LINKS[link];

  const code = jsx('ShareButton', [`title="${title}"`, `url="${url}"`]);

  return (
    <>
      <Intro>
        ShareButton opens the share sheet of the phone, so the user can send a
        link in a message or an app. Where the browser has no share sheet, it
        opens a dialog with the link and a copy button. Give it the title and
        the full URL of the page. Changing the URL clears the copy confirmation.
        Copying another link stops a pending retry of the first one.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <Control label="Share">
            <Toggles
              name="link"
              value={link}
              onChange={setLink}
              options={[
                ['product', 'A product'],
                ['run', 'A run'],
              ]}
            />
          </Control>
        }
      >
        <ShareButton title={title} url={url} />
      </PlaygroundLayout>
    </>
  );
}

/** The top of a product page. Share sits next to the other actions, and the user can send the product to a friend. */
export function Product() {
  const [saved, setSaved] = useState(false);
  const { title, url } = LINKS.product;

  return (
    <Card
      horizontal={[false, true, true]}
      media={<img src={image} alt="" style={{ minHeight: 200 }} />}
      eyebrow="Røros Tweed"
      title={title}
      description="Woven from Norwegian wool. 150 × 210 cm."
      actions={
        <Stack
          horizontal
          spacing="xs"
          alignItems="center"
          style={{ width: '100%' }}
        >
          <Money value={899} fractionDigits={0} className="dmk-text-title3" />
          <span className="dmk-margin-left-auto" />
          <Button
            variant="text"
            aria-label={saved ? 'Remove from wish list' : 'Add to wish list'}
            aria-pressed={saved}
            onClick={() => setSaved((value) => !value)}
          >
            <HiOutlineHeart
              aria-hidden
              size={24}
              style={{ fill: saved ? 'currentColor' : 'none' }}
            />
          </Button>
          <ShareButton title={title} url={url} />
        </Stack>
      }
      style={{ maxWidth: 640 }}
    />
  );
}

/** A finished run in a running app. Share is the natural next step after a good run. */
export function Run() {
  const { title, url } = LINKS.run;

  return (
    <Card
      eyebrow="Today, 07:12"
      title={title}
      description={
        <span className="dmk-text-with-icon">
          <HiOutlineMapPin aria-hidden /> Oslo
        </span>
      }
      actions={
        <Stack
          horizontal
          spacing="s"
          alignItems="center"
          style={{ width: '100%' }}
        >
          <Badge intent="success" pill>
            Personal best
          </Badge>
          <span className="dmk-margin-left-auto">
            <ShareButton title={title} url={url} />
          </span>
        </Stack>
      }
      style={{ maxWidth: 420 }}
    >
      <Grid minItemWidth={90} spacing="s">
        <Stat size="s" label="Distance" value="10.2 km" />
        <Stat size="s" label="Time" value="52:10" />
        <Stat size="s" label="Pace" value="5:07 /km" />
      </Grid>
    </Card>
  );
}
