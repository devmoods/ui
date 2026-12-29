import styles from './LinkOverlay.module.scss';

import { type ElementType } from 'react';

import { cx, withAs } from './utils';

// oxlint-disable-next-line typescript/no-empty-object-type -- public, and apps can extend it
export interface LinkOverlayProps {}

/**
 * A link that makes its whole `Card`, `ListGroupItem` or `Table` row
 * clickable. Put it around the title, or in the cell that names the row.
 * Other buttons and links in the same box still work.
 */
export const LinkOverlay = withAs<LinkOverlayProps, 'a'>(function LinkOverlay({
  as: Component = 'a',
  className,
  ...props
}) {
  return (
    <Component
      // A button in a form must not submit it.
      type={(Component as ElementType) === 'button' ? 'button' : undefined}
      {...props}
      className={cx(styles.linkOverlay, className)}
      data-link-overlay=""
    />
  );
});
