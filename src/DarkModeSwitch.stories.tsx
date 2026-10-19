import styles from './DarkModeSwitch.stories.module.scss';

import { type ReactNode, useId } from 'react';
import {
  HiOutlineBell,
  HiOutlineGlobeAlt,
  HiOutlineMoon,
  HiOutlineShoppingBag,
} from 'react-icons/hi2';

import { Avatar } from './Avatar';
import { Card } from './Card';
import { DarkModeSwitch } from './DarkModeSwitch';
import { Stack } from './Layout';
import { LinkOverlay } from './LinkOverlay';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Intro, Playground as PlaygroundLayout } from './storybook/Playground';
import { Switch } from './Switch';
import { useDarkMode } from './theme';

export function Playground() {
  const [darkMode] = useDarkMode();

  return (
    <>
      <Intro>
        DarkModeSwitch is a small button that turns dark mode on and off for the
        whole app. It shows a moon in light mode and a sun in dark mode. Dark
        mode needs <code>allowDarkMode</code> on the <code>ThemeProvider</code>,
        and the choice is saved in the browser.
      </Intro>
      <PlaygroundLayout
        code="<ThemeProvider theme={theme} allowDarkMode>
  <DarkModeSwitch />
</ThemeProvider>"
        controls={
          <p className="dmk-text-muted">
            Dark mode is <strong>{darkMode ? 'on' : 'off'}</strong>. Press the
            button to change it for this whole page.
          </p>
        }
      >
        <DarkModeSwitch />
      </PlaygroundLayout>
    </>
  );
}

/** The header of a web shop. DarkModeSwitch sits with the other small buttons at the end. */
export function InHeader() {
  return (
    <header className={styles.header}>
      <a href="#home" className={styles.brand}>
        <HiOutlineShoppingBag aria-hidden size={22} /> Fjellbutikken
      </a>
      <nav aria-label="Main" className={styles.nav}>
        <a href="#jackets">Jackets</a>
        <a href="#boots">Boots</a>
        <a href="#sale">Sale</a>
      </nav>
      <div className={styles.end}>
        <DarkModeSwitch />
        <Avatar name="Kari Nordmann" size={36} />
      </div>
    </header>
  );
}

function SettingRow({
  icon,
  title,
  description,
  checked,
  onChange,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <ListGroupItem
      start={icon}
      title={
        <LinkOverlay as="label" htmlFor={id}>
          {title}
        </LinkOverlay>
      }
      description={description}
      end={
        <Switch
          id={id}
          checked={checked}
          defaultChecked={checked === undefined ? true : undefined}
          onChange={(e) => onChange?.(e.currentTarget.checked)}
        />
      }
    />
  );
}

/** A settings page. Every row has a label here, so a `Switch` with `useDarkMode` fits better than the icon button. A tap anywhere on the row flips it. Both change the same setting. */
export function InSettings() {
  const [darkMode, setDarkMode] = useDarkMode();

  return (
    <Card title="Settings" style={{ maxWidth: 480 }}>
      <ListGroup flush>
        <SettingRow
          icon={<HiOutlineMoon aria-hidden size={22} />}
          title="Dark mode"
          description="Easier on the eyes in the evening"
          checked={darkMode}
          onChange={setDarkMode}
        />
        <SettingRow
          icon={<HiOutlineBell aria-hidden size={22} />}
          title="Notifications"
          description="When an order is sent"
        />
        <ListGroupItem
          start={<HiOutlineGlobeAlt aria-hidden size={22} />}
          title="Language"
          end={<span className="dmk-text-muted">Norsk bokmål</span>}
        />
      </ListGroup>
      <Stack
        horizontal
        alignItems="center"
        spacing="s"
        className="dmk-margin-top-m dmk-text-footnote dmk-text-muted"
      >
        <span>Or use the quick button:</span>
        <DarkModeSwitch />
      </Stack>
    </Card>
  );
}
