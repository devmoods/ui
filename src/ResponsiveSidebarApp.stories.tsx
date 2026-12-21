import styles from './ResponsiveSidebarApp.stories.module.scss';

import { useHideHeaderOnScroll } from './storybook/store';
import { Switch } from './Switch';

export const category = 'layout';

const MESSAGES = Array.from({ length: 40 }, (_, index) => ({
  id: index + 1,
  title: `Message ${index + 1}`,
}));

/**
 * This site is a `ResponsiveSidebarAppLayout`. On a phone, its header
 * slides away while you scroll down this list, so the list gets the whole
 * screen, and comes back when you scroll up a little. Set
 * `hideHeaderOnScroll={false}` to keep the header in place, like when the
 * page has its own sticky bar under the header. The switch at the bottom
 * of the screen changes it for this site.
 */
export function HideHeaderOnScroll() {
  const [hideHeaderOnScroll, setHideHeaderOnScroll] = useHideHeaderOnScroll();

  return (
    <div className={styles.list}>
      {MESSAGES.map((message) => (
        <div key={message.id} className={styles.row}>
          {message.title}
        </div>
      ))}
      <div className={styles.bar}>
        <Switch
          checked={hideHeaderOnScroll}
          onChange={(e) => setHideHeaderOnScroll(e.currentTarget.checked)}
        >
          Hide the header on scroll
        </Switch>
      </div>
    </div>
  );
}
