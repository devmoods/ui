import { useState } from 'react';
import {
  HiOutlineBolt,
  HiOutlineDevicePhoneMobile,
  HiOutlineUserGroup,
} from 'react-icons/hi2';

import { Button } from './Button';
import { Card } from './Card';
import { Footer, FooterColumn } from './Footer';
import { Grid } from './Grid';
import { Hero } from './Hero';
import { Stack } from './Layout';
import {
  Intro,
  Playground as PlaygroundLayout,
  jsx,
} from './storybook/Playground';
// @ts-expect-error: importing files
import image from './storybook/test.png';
import { Switch } from './Switch';

export const category = 'layout';

export function Playground() {
  const [media, setMedia] = useState(true);
  const [centered, setCentered] = useState(false);
  const [tinted, setTinted] = useState(true);

  const code = jsx('Hero', [
    'eyebrow="Shopping lists"',
    'title="We need more stuff."',
    'description="Real-time shopping lists you share with your partner or friends."',
    'actions={<Button size="l">Get started</Button>}',
    media && 'media={<img src={screenshot} alt="The app" />}',
    centered && !media && 'centered',
    tinted && 'tinted',
  ]);

  return (
    <>
      <Intro>
        The Hero is the top of a front page. Keep the title short and the text
        to one or two sentences, and give one main action. The layout follows
        the width of the hero, including during server rendering. Try changing
        themes with the tinted background on. In <code>createTheme</code>, set{' '}
        <code>theme.heroBackground</code> for a pattern or gradient and{' '}
        <code>theme.heroTitleWeight</code> for the title weight.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Switch
              checked={media}
              onChange={(e) => setMedia(e.currentTarget.checked)}
            >
              Image
            </Switch>
            <Switch
              checked={centered}
              disabled={media}
              onChange={(e) => setCentered(e.currentTarget.checked)}
            >
              Centered (without image)
            </Switch>
            <Switch
              checked={tinted}
              onChange={(e) => setTinted(e.currentTarget.checked)}
            >
              Tinted background
            </Switch>
          </>
        }
      >
        <Hero
          eyebrow="Shopping lists"
          title="We need more stuff."
          description="Real-time shopping lists you share with your partner or friends."
          actions={
            <>
              <Button size="l">Get started</Button>
              <Button size="l" variant="outlined">
                See how it works
              </Button>
            </>
          }
          media={media ? <img src={image} alt="The app" /> : undefined}
          centered={centered}
          tinted={tinted}
        />
      </PlaygroundLayout>
    </>
  );
}

const FEATURES = [
  {
    icon: HiOutlineBolt,
    title: 'Up in minutes',
    text: 'Take a photo, set a price, and your shop is open.',
  },
  {
    icon: HiOutlineDevicePhoneMobile,
    title: 'Paid with Vipps',
    text: 'Buyers pay in the app, and the money is yours the same day.',
  },
  {
    icon: HiOutlineUserGroup,
    title: 'Buyers nearby',
    text: 'People in your town see your things first.',
  },
];

/** A whole front page: hero, features and footer. */
export function FrontPage() {
  return (
    <Stack spacing="xl">
      <Hero
        tinted
        title="Sell what you no longer need."
        description="Put your things up for sale in minutes, and let buyers order online."
        actions={<Button size="l">Open your shop</Button>}
        media={<img src={image} alt="" />}
      />
      <Grid minItemWidth={220}>
        {FEATURES.map((feature) => (
          <Card
            key={feature.title}
            title={
              <span className="dmk-text-with-icon">
                <feature.icon aria-hidden /> {feature.title}
              </span>
            }
            description={feature.text}
          />
        ))}
      </Grid>
      <Footer
        brand={<strong>Delemarked</strong>}
        description="A marketplace for things you no longer need."
        bottom={
          <>
            <span>© 2026 Delemarked</span>
            <a href="#terms">Terms</a>
            <a href="#privacy">Privacy</a>
          </>
        }
      >
        <FooterColumn title="Product">
          <a href="#pricing">Pricing</a>
          <a href="#features">Features</a>
        </FooterColumn>
        <FooterColumn title="Help">
          <a href="#contact">Contact</a>
          <a href="#help">Help centre</a>
        </FooterColumn>
      </Footer>
    </Stack>
  );
}
