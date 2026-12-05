import styles from './HamburgerButton.stories.module.scss';

import { useEffect, useId } from 'react';
import { HiOutlineShoppingBag } from 'react-icons/hi2';

import { HamburgerButton } from './HamburgerButton';
import { Stack } from './Layout';
import { useBoolean } from './useBoolean';

const LINKS = [
  { href: '#jackets', label: 'Jackets' },
  { href: '#boots', label: 'Boots' },
  { href: '#tents', label: 'Tents' },
  { href: '#stores', label: 'Stores in Lom and Oslo' },
];

/**
 * The menu button in the header of a small site on a phone. It turns into
 * a cross when the menu is open, and has the name "Menu" and
 * `aria-expanded` for screen readers. Point `aria-controls` at the menu.
 * `ResponsiveSidebarApp` has one built in, so use this on its own only in
 * your own header.
 */
export function SiteHeader() {
  const menu = useBoolean();
  const menuId = useId();
  const { value: open, disable: close } = menu;

  // Escape closes the menu.
  useEffect(() => {
    if (!open) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, close]);

  return (
    <div className={styles.screen}>
      <Stack
        as="header"
        horizontal
        alignItems="center"
        justifyContent="space-between"
        className={styles.header}
      >
        <a href="#home" className={styles.brand}>
          <HiOutlineShoppingBag aria-hidden /> Fjellbutikken
        </a>
        <HamburgerButton
          open={menu.value}
          onClick={menu.toggle}
          aria-controls={menuId}
        />
      </Stack>
      <nav id={menuId} aria-label="Main" hidden={!menu.value}>
        <ul className={styles.links}>
          {LINKS.map((link) => (
            <li key={link.href}>
              <a href={link.href} onClick={menu.disable}>
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <p className={styles.content}>
        Outdoor gear from Norwegian makers, sent from Lom. Free delivery on
        orders over 1 000 kr.
      </p>
    </div>
  );
}
