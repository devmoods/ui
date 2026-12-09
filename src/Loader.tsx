import styles from './Loader.module.scss';

import { useId } from 'react';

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
  const textId = useId();
  const text = props['aria-label'] ?? t('loading');
  const named = props['aria-label'] != null || props['aria-labelledby'] != null;
  // A polite status, not an alert: loading is not urgent, and an alert
  // stops what the screen reader is saying. A status reads its content,
  // not its name, so the text is in it, hidden. The Loader is hidden until
  // `delay` has passed, so the text shows up then, and is read.
  return (
    <InsideLoaderContext value>
      <Component
        role="status"
        aria-labelledby={named ? undefined : textId}
        {...props}
        className={cx(
          styles.root,
          props.className,
          !inline && styles.container,
        )}
        style={{ ...props.style, ['--loader-delay' as any]: `${delay}ms` }}
      >
        <VisuallyHidden as="span" id={textId}>
          {text}
        </VisuallyHidden>
        {children}
      </Component>
    </InsideLoaderContext>
  );
});
