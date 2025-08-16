import styles from './ListGroup.module.scss';

import { type ResponsiveSpacingValue } from './Layout';
import { withAs, cx } from './utils';

export interface ListGroupProps {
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
        ...style,
        ['--list-group-padding' as string]: `var(--spacing-${padding})`,
      }}
      data-flush={flush}
    />
  );
});

export interface ListGroupItemProps {}

export const ListGroupItem = withAs<ListGroupItemProps, 'li'>(
  function ListGroupItem({ as: Component = 'li', className, ...props }) {
    return (
      <Component {...props} className={cx(styles.listGroupItem, className)} />
    );
  },
);
