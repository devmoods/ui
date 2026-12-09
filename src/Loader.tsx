import styles from './Loader.module.scss';

import { InsideLoaderContext } from './loaderContext';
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
  // A polite status, not an alert: loading is not urgent, and an alert
  // stops what the screen reader is saying.
  return (
    <InsideLoaderContext value>
      <Component
        role="status"
        aria-label={t('loading')}
        {...props}
        className={cx(
          styles.root,
          props.className,
          !inline && styles.container,
        )}
        style={{ ...props.style, ['--loader-delay' as any]: `${delay}ms` }}
      />
    </InsideLoaderContext>
  );
});
