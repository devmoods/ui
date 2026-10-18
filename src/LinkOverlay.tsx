import styles from './LinkOverlay.module.scss';

import { cx, withAs } from './utils';

export interface LinkOverlayProps {}

/**
 * A link that makes its whole `Card` or `ListGroupItem` clickable. Put it
 * around the title. Other buttons and links in the same box still work.
 */
export const LinkOverlay = withAs<LinkOverlayProps, 'a'>(function LinkOverlay({
  as: Component = 'a',
  className,
  ...props
}) {
  return (
    <Component
      {...props}
      className={cx(styles.linkOverlay, className)}
      data-link-overlay=""
    />
  );
});
