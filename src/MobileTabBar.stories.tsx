import styles from './MobileTabBar.stories.module.scss';

import { useState } from 'react';
import {
  HiBell,
  HiCog6Tooth,
  HiHome,
  HiOutlineBell,
  HiOutlineCog6Tooth,
  HiOutlineHome,
  HiOutlinePencil,
} from 'react-icons/hi2';

import { FloatingButton } from './FloatingButton';
import { Input } from './Input';
import { Stack } from './Layout';
import { LinkOverlay } from './LinkOverlay';
import { ListGroup, ListGroupItem } from './ListGroup';
import { MobileNavigationStack } from './MobileNavigationStack';
import { MobilePage, scrollPageToTop } from './MobilePage';
import { MobileTabBar, MobileTabBarItem } from './MobileTabBar';
import { Intro } from './storybook/Playground';
import { Switch } from './Switch';
import { useToast } from './Toast';

export const category = 'layout';

const tabs = [
  {
    id: 'home',
    name: 'Home',
    icon: <HiOutlineHome />,
    activeIcon: <HiHome />,
  },
  {
    id: 'news',
    name: 'News',
    icon: <HiOutlineBell />,
    activeIcon: <HiBell />,
  },
  {
    id: 'settings',
    name: 'Settings',
    icon: <HiOutlineCog6Tooth />,
    activeIcon: <HiCog6Tooth />,
  },
] as const;

type Tab = (typeof tabs)[number]['id'];

const jobs = [
  'Paint the hall',
  'Fix the gate',
  'Order new lamps',
  'Wash the stairs',
  'Change the lock',
  'Cut the grass',
  'Check the boiler',
  'Clean the windows',
  'Empty the gutters',
  'Repair the fence',
];

/**
 * The main pages of an app on a phone. Go to another page, open a job, and tap
 * the page that shows to go to its top.
 */
export function MainPages() {
  const [tab, setTab] = useState<Tab>('home');
  const [job, setJob] = useState<string | null>(null);
  const [hasNews, setHasNews] = useState(true);
  const toast = useToast();

  const pages = {
    home: (
      <MobilePage key="home" title="Home" largeTitle>
        <ListGroup aria-label="Jobs" padding="m">
          {jobs.map((name) => (
            <ListGroupItem
              key={name}
              chevron
              title={
                <LinkOverlay as="button" onClick={() => setJob(name)}>
                  {name}
                </LinkOverlay>
              }
            />
          ))}
        </ListGroup>
        <FloatingButton
          icon={<HiOutlinePencil />}
          aria-label="New job"
          onClick={() => toast({ title: 'New job' })}
        />
      </MobilePage>
    ),
    news: (
      <MobilePage key="news" title="News" largeTitle>
        <p>{hasNews ? '3 jobs are done.' : 'Nothing new.'}</p>
      </MobilePage>
    ),
    settings: (
      <MobilePage key="settings" title="Settings" largeTitle>
        <Input label="Your name" defaultValue="Kari" />
      </MobilePage>
    ),
  };

  const views = [
    {
      key: 'main',
      content: (
        <>
          {pages[tab]}
          <MobileTabBar show>
            {tabs.map(({ id, name, icon, activeIcon }) => (
              <MobileTabBarItem
                key={id}
                as="button"
                icon={icon}
                activeIcon={activeIcon}
                count={id === 'news' && hasNews ? 3 : 0}
                aria-current={id === tab ? 'page' : undefined}
                onClick={() => {
                  if (id === tab) {
                    scrollPageToTop();
                  }
                  setTab(id);
                }}
              >
                {name}
              </MobileTabBarItem>
            ))}
          </MobileTabBar>
        </>
      ),
    },
  ];
  if (job !== null) {
    views.push({
      key: job,
      content: (
        <MobilePage title={job} onBack={() => setJob(null)}>
          <p>This page is over the bar.</p>
        </MobilePage>
      ),
    });
  }

  return (
    <>
      <Intro>
        <code>MobileTabBar</code> has links to the three to five main pages of
        an app, where the thumb is. It shows only on phones, so give larger
        screens a menu of their own. Here it has <code>show</code>, to be there
        on all screens. It slides away while you type.
      </Intro>
      <Stack spacing="m">
        <Switch
          checked={hasNews}
          onChange={(event) => setHasNews(event.currentTarget.checked)}
        >
          There is news
        </Switch>
        <MobileNavigationStack
          as="section"
          aria-label="App"
          className={styles.phone}
          onBack={() => setJob(null)}
          views={views}
        />
      </Stack>
    </>
  );
}
