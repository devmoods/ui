import styles from './Loader.module.scss';

import { useText } from './useText';
import { cx, withAs } from './utils';

export interface LoaderProps {
  delay?: number;
  inline?: boolean;
}

export const Loader = withAs<LoaderProps, 'div'>(function Loader({
  as: Component = 'div',
  delay = 0,
  inline = false,
  ...props
}) {
  const t = useText();
  return (
    <Component
      role="alert"
      aria-busy
      aria-label={t('loading')}
      {...props}
      className={cx(styles.root, props.className, !inline && styles.container)}
      style={{ ...props.style, ['--loader-delay' as any]: `${delay}ms` }}
    />
  );
});
