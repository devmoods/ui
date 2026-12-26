import styles from './ScrollToEndButton.module.scss';

import { IoMdArrowDown } from 'react-icons/io';

import { useText } from './useText';
import { cx, withAs } from './utils';

export interface ScrollToEndButtonProps {
  /** Fades the button in and out. It can not get focus while it is hidden. */
  isVisible: boolean;
}

/**
 * The "Latest" button over a chat or a log, for a user who has scrolled up.
 * It is at the bottom of the nearest parent with a `position`. Children
 * replace the text.
 */
export const ScrollToEndButton = withAs<ScrollToEndButtonProps, 'button'>(
  function ScrollToEndButton({
    as: Component = 'button',
    isVisible,
    className,
    children,
    ...props
  }) {
    const t = useText();

    return (
      <Component
        type={Component === 'button' ? 'button' : undefined}
        {...props}
        // At once, while CSS fades it out.
        inert={!isVisible || props.inert}
        className={cx(styles.button, !isVisible && styles.hidden, className)}
      >
        <IoMdArrowDown aria-hidden />
        {children ?? t('scrollToEndButton.latest')}
      </Component>
    );
  },
);
