import styles from './Alert.module.scss';

import { type HTMLProps, type ReactNode } from 'react';
import { type IconType } from 'react-icons';
import {
  IoIosAlert,
  IoIosCheckmarkCircle,
  IoIosClose,
  IoIosInformationCircle,
  IoIosWarning,
} from 'react-icons/io';

import { useText } from './useText';
import { cx } from './utils';

export const ALERT_INTENTS = [
  'success',
  'error',
  'warning',
  'info',
  'none',
] as const;

export type AlertIntent = (typeof ALERT_INTENTS)[number];

export interface AlertProps extends Omit<HTMLProps<HTMLDivElement>, 'title'> {
  intent?: AlertIntent;
  title?: ReactNode;
  children?: ReactNode;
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
  const t = useText();
  const Icon = ICONS[intent];
  return (
    <div
      {...props}
      className={cx(
        styles.alert,
        props.className,
        styles[intent],
        onClose && styles.dismissible,
      )}
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className={styles.closeButton}
          aria-label={t('close')}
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
