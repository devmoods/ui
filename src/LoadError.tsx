import styles from './EmptyState.module.scss';

import { useState, type ReactNode } from 'react';
import { IoIosAlert } from 'react-icons/io';

import { Button } from './Button';
import { EmptyState, type EmptyStateProps } from './EmptyState';
import { isEmptyNode } from './isEmptyNode';
import { useText } from './useText';
import { cx, withAs } from './utils';
import { VisuallyHidden } from './VisuallyHidden';

export interface LoadErrorProps extends Omit<EmptyStateProps, 'title'> {
  /** What did not load. Without it, the text says so in general words. */
  title?: ReactNode;
  /** Shows a "Try again" button. With `useQuery`, pass `refetch`. */
  onRetry?: () => void;
  /**
   * The new request is running. The button shows a spinner and keeps focus.
   * With `useQuery`, pass `loading`, and show the message on `lastError`.
   */
  isPending?: boolean;
}

/**
 * What to show in place of a list, a card or a page that did not load.
 */
export const LoadError = withAs<LoadErrorProps, 'div'>(function LoadError({
  className,
  icon = <IoIosAlert />,
  title,
  actions,
  onRetry,
  isPending = false,
  ...props
}) {
  const t = useText();

  // The message is still here after a new try, so it failed again. Then a
  // hidden text comes, or a screen reader says nothing.
  const [hasRetried, setHasRetried] = useState(isPending);
  if (isPending && !hasRetried) {
    setHasRetried(true);
  }

  return (
    <EmptyState
      role="alert"
      {...props}
      className={cx(styles.failed, className)}
      icon={icon}
      title={isEmptyNode(title) ? t('loadError.title') : title}
      actions={
        onRetry ? (
          <>
            {hasRetried && !isPending && (
              <VisuallyHidden>{t('loadError.failedAgain')}</VisuallyHidden>
            )}
            <Button
              variant="outlined"
              isPending={isPending}
              onClick={() => onRetry()}
            >
              {t('loadError.tryAgain')}
            </Button>
            {actions}
          </>
        ) : (
          actions
        )
      }
    />
  );
});
