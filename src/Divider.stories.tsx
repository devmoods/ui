import styles from './Divider.stories.module.scss';

import { useState } from 'react';
import {
  HiOutlineArrowRightStartOnRectangle,
  HiOutlineBold,
  HiOutlineCog6Tooth,
  HiOutlineItalic,
  HiOutlineLink,
  HiOutlineListBullet,
  HiOutlineNumberedList,
  HiOutlineShoppingBag,
  HiOutlineUnderline,
  HiOutlineUser,
} from 'react-icons/hi2';

import { Avatar } from './Avatar';
import { Button } from './Button';
import { Divider } from './Divider';
import { Input } from './Input';
import { Stack } from './Layout';
import { Panel } from './Panel';

export const category = 'layout';

/**
 * A Divider is vertical by default, for a row. Here it splits the buttons
 * of a text editor toolbar into groups. The line is as tall as the row.
 */
export function Toolbar() {
  const [marks, setMarks] = useState<string[]>(['bold']);
  const toggle = (mark: string) =>
    setMarks((current) =>
      current.includes(mark)
        ? current.filter((m) => m !== mark)
        : [...current, mark],
    );

  const markButtons = [
    { mark: 'bold', label: 'Bold', icon: <HiOutlineBold aria-hidden /> },
    { mark: 'italic', label: 'Italic', icon: <HiOutlineItalic aria-hidden /> },
    {
      mark: 'underline',
      label: 'Underline',
      icon: <HiOutlineUnderline aria-hidden />,
    },
  ];

  return (
    <Panel padding="s" style={{ width: 'fit-content', maxWidth: '100%' }}>
      <Stack
        horizontal
        wrap
        alignItems="center"
        spacing={['xs', 's', 's']}
        role="group"
        aria-label="Text formatting"
      >
        {markButtons.map(({ mark, label, icon }) => (
          <Button
            key={mark}
            variant={marks.includes(mark) ? 'contained' : 'text'}
            size={['m', 's', 's']}
            icon={icon}
            aria-label={label}
            aria-pressed={marks.includes(mark)}
            onClick={() => toggle(mark)}
          />
        ))}
        <Divider />
        <Button
          variant="text"
          size={['m', 's', 's']}
          icon={<HiOutlineListBullet />}
          aria-label="Bulleted list"
        />
        <Button
          variant="text"
          size={['m', 's', 's']}
          icon={<HiOutlineNumberedList />}
          aria-label="Numbered list"
        />
        <Divider />
        <Button
          variant="text"
          size={['m', 's', 's']}
          icon={<HiOutlineLink />}
          aria-label="Insert link"
        />
      </Stack>
    </Panel>
  );
}

/**
 * With `horizontal`, the line goes across, between stacked content. Here
 * it splits an account menu into who you are, where to go, and signing out.
 */
export function AccountMenu() {
  return (
    <Panel elevation="1" style={{ maxWidth: 300 }}>
      <Stack spacing="s">
        <Stack horizontal alignItems="center" spacing="s">
          <Avatar name="Kari Nordmann" size={40} aria-hidden />
          <Stack spacing="none">
            <strong>Kari Nordmann</strong>
            <span className="dmk-text-muted dmk-text-footnote">
              kari@example.com
            </span>
          </Stack>
        </Stack>
        <Divider horizontal />
        <Stack as="nav" aria-label="Account" spacing="none">
          <a href="#profile" className={styles.menuItem}>
            <HiOutlineUser aria-hidden /> Profile
          </a>
          <a href="#orders" className={styles.menuItem}>
            <HiOutlineShoppingBag aria-hidden /> Your orders
          </a>
          <a href="#settings" className={styles.menuItem}>
            <HiOutlineCog6Tooth aria-hidden /> Settings
          </a>
        </Stack>
        <Divider horizontal />
        <button type="button" className={styles.menuItem} data-danger>
          <HiOutlineArrowRightStartOnRectangle aria-hidden /> Sign out
        </button>
      </Stack>
    </Panel>
  );
}

/**
 * A `title` sits in the middle of the line. Use it for a short word
 * between two ways to do the same thing, like "or" on a sign in page.
 */
export function SignInChoices() {
  return (
    <Panel style={{ maxWidth: 400 }}>
      <Stack spacing="l">
        <h2 className="dmk-text-headline">Sign in to Delemarked</h2>
        <Stack spacing="s">
          <Button variant="outlined">Continue with Vipps</Button>
          <Button variant="outlined">Continue with Google</Button>
        </Stack>
        <Divider horizontal title="or" />
        <Stack as="form" spacing="m" onSubmit={(e) => e.preventDefault()}>
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
          />
          <Button type="submit">Send me a sign in link</Button>
        </Stack>
      </Stack>
    </Panel>
  );
}
