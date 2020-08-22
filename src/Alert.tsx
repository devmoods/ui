import cx from 'classnames';
import React, { HTMLProps, ReactNode } from 'react';
import {
  IoIosAlert,
  IoIosCheckmarkCircle,
  IoIosClose,
  IoIosInformationCircle
} from 'react-icons/io';
import { IconType } from 'react-icons/lib/cjs';

import styles from './Alert.module.css';

type Props = {
  intent: 'success' | 'error' | 'warning' | 'info' | 'none';
  title?: ReactNode;
  children?: ReactNode;
  onClose?: () => void;
} & HTMLProps<HTMLDivElement>;

const ICONS: { [key in Props['intent']]: IconType } = {
  success: IoIosCheckmarkCircle,
  error: IoIosAlert,
  warning: IoIosAlert,
  info: IoIosInformationCircle,
  none: IoIosInformationCircle
};

export function Alert({ intent, title, onClose, children, ...props }: Props) {
  const Icon = ICONS[intent];
  return (
    <div
      {...props}
      className={cx(styles.alert, props.className, styles[intent])}
    >
      {onClose && (
        <button type="button" onClick={onClose} className={styles.closeButton}>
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
