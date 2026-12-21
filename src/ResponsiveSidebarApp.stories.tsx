import styles from './ResponsiveSidebarApp.stories.module.scss';

import { useHideHeaderOnScroll, useLayout } from './storybook/store';
import { Switch } from './Switch';

export const category = 'layout';

const MESSAGES = Array.from({ length: 40 }, (_, index) => ({
  id: index + 1,
  title: `Message ${index + 1}`,
}));

/**
 * With the desktop layout, this site is a `ResponsiveSidebarAppLayout`. On
 * a phone, its header slides away while you scroll down this list, so the
 * list gets the whole screen, and comes back when you scroll up a little.
 * Set `hideHeaderOnScroll={false}` to keep the header in place, like when
 * the page has its own sticky bar under the header. The switch at the
 * bottom of the screen changes it for this site at once.
 */
export function HideHeaderOnScroll() {
  const layout = useLayout();
  const [hideHeaderOnScroll, setHideHeaderOnScroll] = useHideHeaderOnScroll();

  return (
    <div className={styles.list}>
      {MESSAGES.map((message) => (
        <div key={message.id} className={styles.row}>
          {message.title}
        </div>
      ))}
      <div className={styles.bar}>
        {layout === 'ResponsiveSidebarAppLayout' ? (
          <Switch
            checked={hideHeaderOnScroll}
            onChange={(e) => setHideHeaderOnScroll(e.currentTarget.checked)}
          >
            Hide the header on scroll
          </Switch>
        ) : (
          // The phone layout has a header of its own, which this does not
          // change.
          <p>
            Pick the desktop layout to try this. The layout picker is in the
            header, or under Settings on a phone.
          </p>
        )}
      </div>
    </div>
  );
}
