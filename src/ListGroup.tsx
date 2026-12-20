import styles from './ListGroup.module.scss';

import { type ReactNode } from 'react';

import { type ResponsiveSpacingValue } from './Layout';
import { responsiveCss } from './responsiveCss';
import { withAs, cx } from './utils';

export interface ListGroupProps {
  /**
   * No outer border or corners. Directly inside a `Card` or `Panel`, the
   * dividers reach the edges and the text lines up with the content.
   */
  flush?: boolean;
  padding?: ResponsiveSpacingValue;
}

export const ListGroup = withAs<ListGroupProps, 'ul'>(function ListGroup({
  as: Component = 'ul',
  className,
  flush,
  style,
  padding = 's',
  ...props
}) {
  return (
    <Component
      {...props}
      className={cx(styles.listGroup, className)}
      style={{
        ['--list-group-padding' as string]: responsiveCss(
          padding,
          (x) => `var(--spacing-${x})`,
        ),
        ...style,
      }}
      data-flush={flush}
    />
  );
});

export interface ListGroupItemProps {
  /** Icon, avatar or checkbox before the text. */
  start?: ReactNode;
  /** Put a `LinkOverlay` in the title to make the whole row clickable. */
  title?: ReactNode;
  description?: ReactNode;
  /** Value, badge or button after the text. */
  end?: ReactNode;
}

export const ListGroupItem = withAs<ListGroupItemProps, 'li'>(
  function ListGroupItem({
    as: Component = 'li',
    className,
    start,
    title,
    description,
    end,
    children,
    ...props
  }) {
    if (start == null && title == null && description == null && end == null) {
      return (
        <Component
          {...props}
          className={cx(styles.listGroupItem, className)}
          // A table row with a list in a cell leaves the row's link to it.
          data-link-overlay-holder=""
        >
          {children}
        </Component>
      );
    }

    return (
      <Component
        {...props}
        className={cx(styles.listGroupItem, styles.rich, className)}
        data-link-overlay-holder=""
      >
        {start != null && <div className={styles.start}>{start}</div>}
        <div className={styles.content}>
          {title != null && <div className={styles.title}>{title}</div>}
          {description != null && (
            <div className={styles.description}>{description}</div>
          )}
          {children}
        </div>
        {end != null && <div className={styles.end}>{end}</div>}
      </Component>
    );
  },
);
