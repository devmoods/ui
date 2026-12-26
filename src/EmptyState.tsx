import styles from './EmptyState.module.scss';

import { type ReactNode } from 'react';

import { flowText } from './flowText';
import { isEmptyNode } from './isEmptyNode';
import { cx, withAs } from './utils';

export interface EmptyStateProps {
  /** An icon or a small illustration. */
  icon?: ReactNode;
  title: ReactNode;
  /**
   * The element of the title. Defaults to `h2`. Pick the level that fits
   * the page, like `h4` inside a `Card` (its title is an `h3`), or `p`
   * when the title should not be a heading.
   */
  titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'div';
  description?: ReactNode;
  /** Buttons that help the user move on, like "Add item" or "Clear filters". */
  actions?: ReactNode;
  size?: 's' | 'm';
}

/**
 * What to show when a list, a search or a page has nothing in it.
 */
export const EmptyState = withAs<EmptyStateProps, 'div'>(function EmptyState({
  as: Component = 'div',
  className,
  icon,
  title,
  titleAs: Title = 'h2',
  description,
  actions,
  size = 'm',
  children,
  ...props
}) {
  return (
    <Component
      {...props}
      className={cx(styles.emptyState, className)}
      data-size={size}
    >
      {!isEmptyNode(icon) && (
        <div className={styles.icon} aria-hidden="true">
          {icon}
        </div>
      )}
      <Title className={styles.title}>{title}</Title>
      {!isEmptyNode(description) && (
        <div className={styles.description}>{description}</div>
      )}
      {flowText(children, styles.text)}
      {!isEmptyNode(actions) && <div className={styles.actions}>{actions}</div>}
    </Component>
  );
});
