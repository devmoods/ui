import styles from './MobilePage.stories.module.scss';

import { useRef, useState } from 'react';
import { HiChevronRight, HiOutlineEllipsisHorizontal } from 'react-icons/hi2';

import { Button } from './Button';
import { LinkOverlay } from './LinkOverlay';
import { ListGroup, ListGroupItem } from './ListGroup';
import { MobileNavigationStack } from './MobileNavigationStack';
import { MobilePage, scrollPageToTop } from './MobilePage';
import { ScrollToEndButton } from './ScrollToEndButton';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';
import { useInterval } from './useInterval';
import { useStickToEnd } from './useStickToEnd';

export const category = 'layout';

const trips = [
  { city: 'Bergen', text: 'Rain, fish and seven mountains' },
  { city: 'Copenhagen', text: 'Bikes and cardamom buns' },
  { city: 'Edinburgh', text: 'Up to Arthur’s Seat before breakfast' },
  { city: 'Florence', text: 'Booked the museum for Tuesday' },
  { city: 'Helsinki', text: 'Sauna by the sea' },
  { city: 'Kyoto', text: 'Temples early, noodles late' },
  { city: 'Lisbon', text: 'Tram 28 and too many stairs' },
  { city: 'Paris', text: 'Stay near Canal Saint-Martin' },
  { city: 'Porto', text: 'Walk over the bridge at sunset' },
  { city: 'Rome', text: 'Shoes that can take cobblestones' },
  { city: 'Stockholm', text: 'Take the ferry to the islands' },
  { city: 'Vienna', text: 'Cake, coffee and one opera' },
];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function Trips({
  onOpen,
  short = false,
}: {
  onOpen?: (city: string) => void;
  short?: boolean;
}) {
  return (
    <ListGroup flush padding="m">
      {trips.map(({ city, text }) => (
        <ListGroupItem
          key={city}
          title={
            onOpen ? (
              <LinkOverlay as="button" onClick={() => onOpen(city)}>
                {city}
              </LinkOverlay>
            ) : (
              city
            )
          }
          description={short ? undefined : text}
          end={onOpen && !short && <HiChevronRight aria-hidden />}
        />
      ))}
    </ListGroup>
  );
}

export function Playground() {
  const [largeTitle, setLargeTitle] = useState(true);
  const [subtitle, setSubtitle] = useState(false);
  const [toolbar, setToolbar] = useState(true);
  const [button, setButton] = useState<'none' | 'back' | 'close'>('back');
  const [appearance, setAppearance] = useState<'blur' | 'solid'>('blur');
  const [behavior, setBehavior] = useState<'smooth' | 'instant'>('smooth');

  const code = jsx(
    'MobilePage',
    [
      'title="Trips"',
      subtitle && 'subtitle="12 places"',
      largeTitle && 'largeTitle',
      button !== 'none' && 'onBack={back}',
      button === 'close' && 'backIcon="close"',
      appearance === 'solid' && 'barAppearance="solid"',
      behavior === 'instant' && 'scrollToTopBehavior="instant"',
      toolbar && 'toolbar={<Button>Plan a trip</Button>}',
      'onRefresh={refresh}',
    ],
    '<Trips />',
  );

  return (
    <>
      <Intro>
        A page on a phone. Scroll it: the large title goes away and shows in the
        bar, and a thin line comes when there is content under the bar. Tap the
        title to go back to the top. On a touch screen, pull the page down to
        refresh.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Look">
              <Switch
                checked={largeTitle}
                onChange={(event) => setLargeTitle(event.currentTarget.checked)}
              >
                Large title
              </Switch>
              <Switch
                checked={subtitle}
                onChange={(event) => setSubtitle(event.currentTarget.checked)}
              >
                Subtitle
              </Switch>
              <Switch
                checked={toolbar}
                onChange={(event) => setToolbar(event.currentTarget.checked)}
              >
                Toolbar
              </Switch>
            </Control>
            <Control label="Leave button">
              <Toggles
                name="button"
                value={button}
                onChange={setButton}
                options={[
                  ['none', 'None'],
                  ['back', 'Back'],
                  ['close', 'Close'],
                ]}
              />
            </Control>
            <Control label="barAppearance">
              <Toggles
                name="appearance"
                value={appearance}
                onChange={setAppearance}
                options={[
                  ['blur', 'Blur'],
                  ['solid', 'Solid'],
                ]}
              />
            </Control>
            <Control label="scrollToTopBehavior">
              <Toggles
                name="behavior"
                value={behavior}
                onChange={setBehavior}
                options={[
                  ['smooth', 'Smooth'],
                  ['instant', 'Instant'],
                ]}
              />
            </Control>
          </>
        }
      >
        <div className={styles.phone}>
          <MobilePage
            title="Trips"
            subtitle={subtitle && '12 places'}
            largeTitle={largeTitle}
            onBack={button === 'none' ? undefined : () => setButton('none')}
            backIcon={button === 'close' ? 'close' : 'back'}
            barAppearance={appearance}
            scrollToTopBehavior={behavior}
            toolbar={
              toolbar && <Button style={{ width: '100%' }}>Plan a trip</Button>
            }
            onRefresh={() => wait(1000)}
          >
            <Trips />
          </MobilePage>
        </div>
      </PlaygroundLayout>
    </>
  );
}

export function InANavigationStack() {
  const [city, setCity] = useState<string>();
  const trip = trips.find((t) => t.city === city);

  const views = [
    {
      key: 'trips',
      content: (
        <MobilePage
          title="Trips"
          largeTitle
          end={
            <Button
              variant="outlined"
              onClick={(event) => {
                // Safari does not focus a button on a tap, and there are
                // more pages here. The page with focus is the one to scroll.
                event.currentTarget.focus();
                scrollPageToTop();
              }}
            >
              To the top
            </Button>
          }
        >
          <Trips onOpen={setCity} />
        </MobilePage>
      ),
    },
  ];
  if (trip) {
    views.push({
      key: trip.city,
      content: (
        <MobilePage
          title={trip.city}
          subtitle={trip.text}
          onBack={() => setCity(undefined)}
          end={
            <Button
              variant="text"
              intent="neutral"
              aria-label={`More about ${trip.city}`}
              icon={<HiOutlineEllipsisHorizontal />}
            />
          }
        >
          <p>
            Hold this text and you can select it. The bar, the title and the
            buttons can not be selected, like in an app.
          </p>
        </MobilePage>
      ),
    });
  }

  return (
    <>
      <Intro>
        Each view in a <code>MobileNavigationStack</code> is a page that scrolls
        by itself. Scroll down, open a trip and go back: the list is where you
        left it. <code>scrollPageToTop()</code> scrolls the page that shows, and
        never one that is covered. Call it when the user taps the status bar in
        an iOS app.
      </Intro>
      <MobileNavigationStack
        as="section"
        aria-label="Trips"
        className={styles.phone}
        views={views}
        onBack={() => setCity(undefined)}
      />
    </>
  );
}

export function ContentThatScrolls() {
  const output = useRef<HTMLPreElement>(null);
  const { atEnd, scrollToEnd } = useStickToEnd(output);
  const [running, setRunning] = useState(false);
  const [lines, setLines] = useState(() =>
    Array.from({ length: 40 }, (_, i) => `Copied file ${i + 1}`),
  );
  useInterval(
    () => setLines((all) => [...all, `Copied file ${all.length + 1}`]),
    running ? 700 : null,
  );

  return (
    <>
      <Intro>
        With <code>scroll=&quot;content&quot;</code> the page is as tall as its
        place, and the content scrolls between the bar and the toolbar.{' '}
        <code>useStickToEnd</code> keeps the output at its end while new lines
        come in. Start it, and scroll up: it stays where you read until you go
        back to the end.
      </Intro>
      <div className={styles.phone}>
        <MobilePage
          title="Backup of the photos"
          subtitle={running ? 'Running' : 'Paused'}
          scroll="content"
          toolbar={
            <Button
              style={{ width: '100%' }}
              onClick={() => setRunning(!running)}
            >
              {running ? 'Pause' : 'Start'}
            </Button>
          }
        >
          <div className={styles.outputPlace}>
            {/* Keyboard users need focus to scroll it. */}
            {/* oxlint-disable-next-line jsx_a11y/no-noninteractive-tabindex */}
            <pre ref={output} className={styles.output} tabIndex={0}>
              {lines.join('\n')}
            </pre>
            <ScrollToEndButton isVisible={!atEnd} onClick={scrollToEnd} />
          </div>
        </MobilePage>
      </div>
    </>
  );
}

export function SideBySide() {
  const [city, setCity] = useState<string | undefined>('Bergen');
  const trip = trips.find((t) => t.city === city);

  return (
    <>
      <Intro>
        On a wide screen a page can stay beside another one. Give each column
        its own height and <code>overflow: auto</code>. The second page has{' '}
        <code>backIcon=&quot;close&quot;</code>, as the first one is still
        there.
      </Intro>
      <div className={styles.columns}>
        <div>
          <MobilePage title="Trips">
            <Trips short onOpen={setCity} />
          </MobilePage>
        </div>
        <div>
          {trip && (
            <MobilePage
              key={trip.city}
              title={trip.city}
              backIcon="close"
              onBack={() => setCity(undefined)}
            >
              <p>{trip.text}</p>
            </MobilePage>
          )}
        </div>
      </div>
    </>
  );
}
