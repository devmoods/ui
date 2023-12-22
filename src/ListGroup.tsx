import styles from './ListGroup.module.scss';
import { forwardRefWithAs, cx } from './utils';

export interface ListGroupProps {
  flush?: boolean;
}

export const ListGroup = forwardRefWithAs<ListGroupProps, 'ul'>(
  function ListGroup(
    { as: Component = 'ul', className, flush, ...props },
    ref,
  ) {
    return (
      <Component
        ref={ref}
        {...props}
        className={cx(styles.listGroup, className)}
        data-flush={flush}
      />
    );
  },
);

export interface ListGroupItemProps {}

export const ListGroupItem = forwardRefWithAs<ListGroupItemProps, 'li'>(
  function ListGroupItem({ as: Component = 'li', className, ...props }, ref) {
    return (
      <Component
        ref={ref}
        {...props}
        className={cx(styles.listGroupItem, className)}
      />
    );
  },
);
