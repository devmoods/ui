import styles from './EmptyState.module.scss';

import { Fragment, useState, type ReactNode } from 'react';
import { IoIosAlert } from 'react-icons/io';

import { Button } from './Button';
import { EmptyState, type EmptyStateProps } from './EmptyState';
import { isEmptyNode } from './isEmptyNode';
import { useText } from './useText';
import { cx, withAs } from './utils';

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

  // The message is still here after a new try, so it failed again. Then the
  // text is made anew, or a screen reader says nothing.
  const [attempt, setAttempt] = useState({ count: 0, isPending });
  if (attempt.isPending !== isPending) {
    setAttempt({
      count: isPending ? attempt.count : attempt.count + 1,
      isPending,
    });
  }

  return (
    <EmptyState
      role="alert"
      {...props}
      className={cx(styles.failed, className)}
      icon={icon}
      title={
        <Fragment key={attempt.count}>
          {isEmptyNode(title) ? t('loadError.title') : title}
        </Fragment>
      }
      actions={
        onRetry ? (
          <>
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
