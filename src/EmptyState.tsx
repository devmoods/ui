import styles from './EmptyState.module.scss';

import { type ReactNode } from 'react';

import { cx, withAs } from './utils';

export interface EmptyStateProps {
  /** An icon or a small illustration. */
  icon?: ReactNode;
  title: ReactNode;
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
      {icon != null && (
        <div className={styles.icon} aria-hidden="true">
          {icon}
        </div>
      )}
      <h2 className={styles.title}>{title}</h2>
      {description != null && (
        <div className={styles.description}>{description}</div>
      )}
      {children}
      {actions != null && <div className={styles.actions}>{actions}</div>}
    </Component>
  );
});
