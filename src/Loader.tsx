import styles from './Loader.module.scss';

import { useEffect, useState } from 'react';

import { InsideLoaderContext } from './loaderContext';
import { useText } from './useText';
import { cx, withAs } from './utils';
import { VisuallyHidden } from './VisuallyHidden';

export interface LoaderProps {
  delay?: number;
  inline?: boolean;
}

export const Loader = withAs<LoaderProps, 'div'>(function Loader({
  as: Component = 'div',
  delay = 0,
  inline = false,
  children,
  ...props
}) {
  const t = useText();
  const text = props['aria-label'] ?? t('loading');
  // A polite status, not an alert: loading is not urgent, and an alert
  // stops what the screen reader is saying. A status reads changes to its
  // content, not its name, and a region that comes with its content is
  // often not read. So the text goes into the hidden span after the
  // status is on the page. With a `delay`, the Loader is also hidden until
  // then, and the text shows up when the delay is over.
  const [announce, setAnnounce] = useState(false);
  useEffect(() => {
    setAnnounce(true);
  }, []);
  return (
    <InsideLoaderContext value>
      <Component
        role="status"
        aria-label={props['aria-labelledby'] == null ? text : undefined}
        {...props}
        className={cx(
          styles.root,
          props.className,
          !inline && styles.container,
        )}
        style={{ ...props.style, ['--loader-delay' as any]: `${delay}ms` }}
      >
        <VisuallyHidden as="span">{announce && text}</VisuallyHidden>
        {children}
      </Component>
    </InsideLoaderContext>
  );
});
