import styles from './ListGroup.module.scss';

import { withAs, cx } from './utils';

export interface ListGroupProps {
  flush?: boolean;
}

export const ListGroup = withAs<ListGroupProps, 'ul'>(function ListGroup({
  as: Component = 'ul',
  className,
  flush,
  ...props
}) {
  return (
    <Component
      {...props}
      className={cx(styles.listGroup, className)}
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
