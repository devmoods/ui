import type * as React from 'react';
import { type IconType } from 'react-icons';
import {
  IoIosAlert,
  IoIosCheckmarkCircle,
  IoIosClose,
  IoIosInformationCircle,
  IoIosWarning,
} from 'react-icons/io/index.js';

import styles from './Alert.module.scss';
import { cx } from './utils';

export type AlertIntent = 'success' | 'error' | 'warning' | 'info' | 'none';

export interface AlertProps
  extends Omit<React.HTMLProps<HTMLDivElement>, 'title'> {
  intent?: AlertIntent;
  title?: React.ReactNode;
  children?: React.ReactNode;
  onClose?: () => void;
}

const ICONS: { [key in AlertIntent]: IconType } = {
  success: IoIosCheckmarkCircle,
  error: IoIosAlert,
  warning: IoIosWarning,
  info: IoIosInformationCircle,
  none: IoIosInformationCircle,
};

export function Alert({
  intent = 'none',
  title,
  onClose,
  children,
  ...props
}: AlertProps) {
  const Icon = ICONS[intent];
  return (
    <div
      {...props}
      className={cx(styles.alert, props.className, styles[intent])}
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className={styles.closeButton}
          aria-label="Close"
        >
          <IoIosClose />
        </button>
      )}
      <div className={styles.title}>
        <Icon />
        {title}
      </div>

      {typeof children !== 'undefined' && (
        <div className={styles.content}>{children}</div>
      )}
    </div>
  );
}
