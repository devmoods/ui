import styles from './Panel.module.scss';
import { forwardRefWithAs, cx } from './utils';

export interface PanelProps {}

export const Panel = forwardRefWithAs<PanelProps, 'div'>(function Panel(
  { as: Component = 'div', className, ...props },
  ref,
) {
  return (
    <Component ref={ref} {...props} className={cx(styles.panel, className)} />
  );
});
