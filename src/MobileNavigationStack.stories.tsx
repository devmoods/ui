import styles from './MobileNavigationStack.stories.module.scss';

import { useEffect, useRef, useState } from 'react';
import { HiChevronLeft, HiChevronRight } from 'react-icons/hi2';
import { Link, useLocation, useNavigate } from 'react-router';

import { Button } from './Button';
import { Input } from './Input';
import { Stack } from './Layout';
import { LinkOverlay } from './LinkOverlay';
import { ListGroup, ListGroupItem } from './ListGroup';
import { MobileNavigationStack } from './MobileNavigationStack';
import { createStackHistory, useStackHistory } from './stackHistory';
import { Intro } from './storybook/Playground';
import { Switch } from './Switch';
import { useKeyboard } from './useKeyboard';

export const category = 'layout';

export function TripNotes() {
  const [city, setCity] = useState<string>();
  const [preview, setPreview] = useState<string>();
  const [animate, setAnimate] = useState(true);
  const [swipeBack, setSwipeBack] = useState(false);
  const [anywhere, setAnywhere] = useState(false);

  function back() {
    if (preview !== undefined) {
      setPreview(undefined);
    } else {
      setCity(undefined);
    }
  }

  const cities = [
    'Amsterdam',
    'Bergen',
    'Copenhagen',
    'Edinburgh',
    'Florence',
    'Helsinki',
    'Kyoto',
    'Lisbon',
    'Paris',
    'Porto',
    'Rome',
    'Stockholm',
    'Vienna',
  ];
  const views = [
    {
      key: 'trips',
      content: (
        <ListGroup flush padding="m">
          {cities.map((name) => (
            <ListGroupItem
              key={name}
              title={
                <LinkOverlay as="button" onClick={() => setCity(name)}>
                  {name}
                </LinkOverlay>
              }
              end={<HiChevronRight aria-hidden />}
            />
          ))}
        </ListGroup>
      ),
    },
  ];
  if (city) {
    views.push({
      key: city,
      content: (
        <Stack
          as="form"
          padding="m"
          spacing="m"
          onSubmit={(event) => {
            event.preventDefault();
            setPreview(String(new FormData(event.currentTarget).get('note')));
          }}
        >
          <Button
            type="button"
            variant="text"
            startIcon={<HiChevronLeft />}
            onClick={back}
          >
            All trips
          </Button>
          <Input
            label={`Notes for ${city}`}
            name="note"
            multiline
            rows={4}
            placeholder="What would you do here again?"
          />
          <Button type="submit">Preview</Button>
        </Stack>
      ),
    });
  }
  if (preview !== undefined) {
    views.push({
      key: 'preview',
      content: (
        <Stack padding="m" spacing="m">
          <Button variant="text" startIcon={<HiChevronLeft />} onClick={back}>
            Back to notes
          </Button>
          <h3 className="dmk-text-title2">{city}</h3>
          <p className={styles.note}>{preview || 'No notes yet.'}</p>
        </Stack>
      ),
    });
  }

  return (
    <>
      <Intro>
        Tap a trip, then press the down arrow to see the focus ring around the
        view. Write a note and preview it, then use Back or press Escape twice.
        Back from the preview keeps your draft. While you type, Escape leaves
        the editor open. Turn off animations to try instant navigation. In a
        host without a native back gesture, enable swipe-back and drag from the
        leading edge, or from anywhere on the page. Let go past half the width,
        or flick, to call <code>onBack</code>. Let go before that to stay. If
        your app needs to wait for a decision, return a promise from{' '}
        <code>onBack</code>.
      </Intro>
      <Stack spacing="m">
        <Switch
          checked={animate}
          onChange={(event) => setAnimate(event.currentTarget.checked)}
        >
          Animate navigation
        </Switch>
        <Switch
          checked={swipeBack}
          onChange={(event) => setSwipeBack(event.currentTarget.checked)}
        >
          Enable swipe-back
        </Switch>
        <Switch
          checked={anywhere}
          disabled={!swipeBack}
          onChange={(event) => setAnywhere(event.currentTarget.checked)}
        >
          Swipe from anywhere
        </Switch>
        <MobileNavigationStack
          as="section"
          aria-label="Trip notes"
          className={styles.phone}
          views={views}
          animate={animate}
          onBack={back}
          swipeBack={swipeBack}
          swipeArea={anywhere ? 'screen' : 'edge'}
          onKeyDown={(event) => {
            if (
              event.key === 'Escape' &&
              !event.defaultPrevented &&
              city &&
              !(event.target as HTMLElement).closest(
                'input, textarea, [contenteditable]',
              )
            ) {
              event.preventDefault();
              back();
            }
          }}
        />
      </Stack>
    </>
  );
}

export function WithReactRouter() {
  const { key, search, state } = useLocation();
  const navigate = useNavigate();
  const [swipeBack, setSwipeBack] = useState(false);
  const editing = new URLSearchParams(search).get('page') === 'profile';
  // A shared link can open the profile without a settings entry behind it.
  const back = () =>
    state?.fromSettings
      ? navigate(-1)
      : navigate({ search: '' }, { replace: true });
  // Browser history can return before the router renders the new location.
  // Keep the profile off screen until this location changes or unmounts.
  const finish = useRef<(() => void) | null>(null);
  useEffect(
    () => () => {
      finish.current?.();
      finish.current = null;
    },
    [key],
  );
  const swipeToSettings = () =>
    new Promise<void>((resolve, reject) => {
      finish.current = resolve;
      void Promise.resolve(back()).catch(reject);
    });
  const views = [
    {
      key: 'settings',
      content: (
        <Stack padding="m" spacing="m">
          <h3 className="dmk-text-headline">Settings</h3>
          <Button as={Link} to="?page=profile" state={{ fromSettings: true }}>
            Edit profile
          </Button>
        </Stack>
      ),
    },
  ];
  if (editing) {
    views.push({
      key: 'profile',
      content: (
        <Stack padding="m" spacing="m">
          <Button variant="text" startIcon={<HiChevronLeft />} onClick={back}>
            Back to settings
          </Button>
          <Input label="Display name" defaultValue="Ingrid" />
        </Stack>
      ),
    });
  }
  return (
    <>
      <Intro>
        React Router chooses the views from the URL. Open the profile, then use
        the browser’s Back and Forward buttons. Here{' '}
        <code>animate={'{false}'}</code> leaves transitions to the browser. In a
        host without a native back gesture, try swiping back. The profile waits
        for the URL to change.
      </Intro>
      <Switch
        checked={swipeBack}
        onChange={(event) => setSwipeBack(event.currentTarget.checked)}
      >
        Enable profile swipe-back
      </Switch>
      <MobileNavigationStack
        as="section"
        aria-label="Account"
        className={styles.phone}
        style={{ height: 240 }}
        views={views}
        animate={false}
        swipeBack={swipeBack}
        onBack={swipeToSettings}
      />
    </>
  );
}

const parks: Record<string, string[]> = {
  Rondane: ['Rondvassbu', 'Bjørnhollia', 'Dørålseter'],
  Jotunheimen: ['Gjendebu', 'Fannaråkhytta', 'Olavsbu'],
  Hardangervidda: ['Sandhaug', 'Litlos', 'Hadlaskard'],
};

const hikes = createStackHistory({
  // #cabin/Rondane/Olavsbu is over #park/Rondane.
  parent: (path) =>
    path.startsWith('#cabin/') ? `#park/${path.split('/')[1]}` : undefined,
});

function BackButton({ children }: { children: string }) {
  return (
    <div>
      <Button
        variant="text"
        startIcon={<HiChevronLeft />}
        onClick={() => void hikes.back()}
      >
        {children}
      </Button>
    </div>
  );
}

function CabinPage({ name }: { name: string }) {
  const { open } = useKeyboard();

  return (
    <Stack className={styles.page} padding="m" spacing="m">
      <BackButton>Back</BackButton>
      <h3 className="dmk-text-headline">{name}</h3>
      {!open && (
        <p>
          Bring a sleeping bag liner. The cabin has gas, firewood and dry food.
        </p>
      )}
      <div className={styles.bottom}>
        <Input label={`Message to ${name}`} />
      </div>
    </Stack>
  );
}

/** The park and cabin of a path, or null for a link we do not know. */
function readHike(path: string) {
  try {
    const [type, park, cabin] = decodeURIComponent(path).split('/');
    if (!Object.hasOwn(parks, park)) {
      return null;
    }
    if (type === '#park' && cabin === undefined) {
      return { park };
    }
    return type === '#cabin' && parks[park].includes(cabin)
      ? { park, cabin }
      : null;
  } catch {
    // Not a valid URL, like #park/%.
    return null;
  }
}

function ParkPage({ park }: { park: string }) {
  return (
    <Stack padding="m" spacing="m">
      <BackButton>All parks</BackButton>
      <h3 className="dmk-text-headline">{park}</h3>
      <ListGroup flush padding="m">
        {parks[park].map((name) => (
          <ListGroupItem
            key={name}
            title={
              <LinkOverlay
                as="button"
                onClick={() => hikes.open(`#cabin/${park}/${name}`)}
              >
                {name}
              </LinkOverlay>
            }
            end={<HiChevronRight aria-hidden />}
          />
        ))}
      </ListGroup>
    </Stack>
  );
}

export function PagesInTheUrl() {
  const { path, entries, animate } = useStackHistory(hikes);

  // From a link to a park or cabin we do not know, go to the page under it that
  // we know. Else the first Back only takes away a page that does not show.
  // Another part of this page can have a hash of its own.
  const isUnknown = /^#(park|cabin)\//.test(path) && !readHike(path);
  const known =
    entries.filter((entry) => readHike(entry.path)).at(-1)?.path ?? '';
  useEffect(() => {
    if (isUnknown) {
      hikes.open(known, { replace: true, reset: true });
    }
  }, [isUnknown, known]);

  const views = [
    {
      key: 'parks',
      content: (
        <Stack padding="m" spacing="m">
          <h3 className="dmk-text-headline">Parks</h3>
          <ListGroup flush padding="m">
            {Object.keys(parks).map((name) => (
              <ListGroupItem
                key={name}
                title={
                  <LinkOverlay
                    as="button"
                    onClick={() => hikes.open(`#park/${name}`)}
                  >
                    {name}
                  </LinkOverlay>
                }
                end={<HiChevronRight aria-hidden />}
              />
            ))}
          </ListGroup>
        </Stack>
      ),
    },
  ];

  for (const entry of entries) {
    const hike = readHike(entry.path);
    if (hike) {
      views.push({
        key: entry.key,
        content: hike.cabin ? (
          <CabinPage name={hike.cabin} />
        ) : (
          <ParkPage park={hike.park} />
        ),
      });
    }
  }

  return (
    <>
      <Intro>
        <code>createStackHistory</code> keeps the open pages in the URL. Open a
        cabin, then try Back, Forward and reload. A link straight to a cabin has
        its park under it. On a phone, tap the message field:{' '}
        <code>useKeyboard</code> hides the text while you type. A stack that
        fills the screen can also stay over the keyboard, with{' '}
        <code>avoidKeyboard</code>. Try that in{' '}
        <a href="/native-app">the app in full screen</a>.
      </Intro>
      <Stack spacing="m">
        <div>
          <Button
            variant="outlined"
            onClick={() =>
              hikes.open('#cabin/Rondane/Bjørnhollia', { reset: true })
            }
          >
            Go straight to a cabin
          </Button>
        </div>
        <MobileNavigationStack
          as="section"
          aria-label="Hikes"
          className={styles.phone}
          views={views}
          animate={animate}
          onBack={hikes.back}
          // Always on, to try it here. An app takes it from `useStackHistory`.
          swipeBack
          swipeArea="screen"
        />
        <output>URL: {path || 'the root, with no hash'}</output>
      </Stack>
    </>
  );
}
