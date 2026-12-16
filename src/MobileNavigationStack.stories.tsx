import styles from './MobileNavigationStack.stories.module.scss';

import { useState } from 'react';
import { HiChevronLeft, HiChevronRight } from 'react-icons/hi2';
import { Link, useLocation, useNavigate } from 'react-router';

import { Button } from './Button';
import { Input } from './Input';
import { Stack } from './Layout';
import { LinkOverlay } from './LinkOverlay';
import { ListGroup, ListGroupItem } from './ListGroup';
import { MobileNavigationStack } from './MobileNavigationStack';
import { Intro } from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'layout';

export function TripNotes() {
  const [city, setCity] = useState<string>();
  const [preview, setPreview] = useState<string>();
  const [swipeBack, setSwipeBack] = useState(false);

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
        Scroll down, pick a trip and write a note. Preview it, then go back
        twice. The draft and the list keep their place. In a host without a
        native back gesture, enable swipe-back and drag from the leading edge.
        Drag back to cancel. Finish the swipe to call <code>onBack</code>. If
        your app needs to wait for a decision, return a promise from it.
      </Intro>
      <Stack spacing="m">
        <Switch
          checked={swipeBack}
          onChange={(event) => setSwipeBack(event.currentTarget.checked)}
        >
          Enable swipe-back
        </Switch>
        <MobileNavigationStack
          as="section"
          aria-label="Trip notes"
          className={styles.phone}
          views={views}
          onBack={back}
          swipeBack={swipeBack}
        />
      </Stack>
    </>
  );
}

export function WithReactRouter() {
  const { search, state } = useLocation();
  const navigate = useNavigate();
  const editing = new URLSearchParams(search).get('page') === 'profile';
  // A shared link can open the profile without a settings entry behind it.
  const back = () =>
    state?.fromSettings
      ? navigate(-1)
      : navigate({ search: '' }, { replace: true });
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
        the browser’s Back and Forward buttons. Swipe-back stays off.
      </Intro>
      <MobileNavigationStack
        as="section"
        aria-label="Account"
        className={styles.phone}
        style={{ height: 240 }}
        views={views}
        onBack={back}
      />
    </>
  );
}
