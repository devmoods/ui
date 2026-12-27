import styles from './FloatingBar.stories.module.scss';

import { useState } from 'react';
import { HiOutlineEllipsisHorizontal, HiOutlinePencil } from 'react-icons/hi2';

import { Button } from './Button';
import { FloatingBar } from './FloatingBar';
import { FloatingButton } from './FloatingButton';
import { Input } from './Input';
import { Stack } from './Layout';
import { LinkOverlay } from './LinkOverlay';
import { ListGroup, ListGroupItem } from './ListGroup';
import { MobileNavigationStack } from './MobileNavigationStack';
import { Intro } from './storybook/Playground';
import { Switch } from './Switch';
import { useToast } from './Toast';

export const category = 'layout';

const notes = [
  'Packing list',
  'Cabin guest book',
  'Waffle recipe',
  'Birthday ideas',
  'Books to read',
  'Garden plan',
  'Running shoes',
  'Ski wax',
  'Meeting with Kari',
  'Paint for the hall',
  'Bike repair',
  'Fish soup',
  'Christmas gifts',
  'Train times',
];

/**
 * A list of notes on a phone. Scroll it: the bar and the button stay, and the
 * last note can be scrolled clear of them. Tap the search field: they slide
 * away while you type.
 */
export function Notes() {
  const [hasBar, setHasBar] = useState(true);
  const [hasDraft, setHasDraft] = useState(true);
  const [search, setSearch] = useState('');
  const toast = useToast();
  const found = notes.filter((name) =>
    name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <>
      <Intro>
        <code>FloatingBar</code> is a round bar over the content, for a status
        and a few buttons. <code>FloatingButton</code> is for the main action of
        the page. Put them last on the page, right in the element that scrolls
        or in one that is as tall as it. The dot is only to look at, so the name
        of the button says it too.
      </Intro>
      <Stack spacing="m">
        <Switch
          checked={hasBar}
          onChange={(event) => setHasBar(event.currentTarget.checked)}
        >
          Show the bar
        </Switch>
        <Switch
          checked={hasDraft}
          onChange={(event) => setHasDraft(event.currentTarget.checked)}
        >
          There is a draft
        </Switch>
        <MobileNavigationStack
          as="section"
          aria-label="Notes"
          className={styles.phone}
          onBack={() => {}}
          views={[
            {
              key: 'notes',
              content: (
                <>
                  <Stack padding="m" spacing="m">
                    <Input
                      aria-label="Search in notes"
                      placeholder="Search"
                      value={search}
                      onChange={(event) => setSearch(event.currentTarget.value)}
                    />
                    <ListGroup aria-label="All notes" padding="m">
                      {found.map((name) => (
                        <ListGroupItem
                          key={name}
                          title={
                            <LinkOverlay
                              as="button"
                              onClick={() => toast({ title: `Opened ${name}` })}
                            >
                              {name}
                            </LinkOverlay>
                          }
                        />
                      ))}
                    </ListGroup>
                  </Stack>
                  {hasBar && (
                    <FloatingBar>
                      <span>
                        {found.length} {found.length === 1 ? 'note' : 'notes'}
                      </span>
                      <Button
                        intent="neutral"
                        icon={<HiOutlineEllipsisHorizontal />}
                        aria-label="More"
                        onClick={() => toast({ title: 'More' })}
                      />
                    </FloatingBar>
                  )}
                  <FloatingButton
                    icon={<HiOutlinePencil />}
                    aria-label={hasDraft ? 'New note, has a draft' : 'New note'}
                    indicator={hasDraft}
                    onClick={() => toast({ title: 'New note' })}
                  />
                </>
              ),
            },
          ]}
        />
      </Stack>
    </>
  );
}
