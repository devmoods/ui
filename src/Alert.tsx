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

/**
 * The live region role for each intent. Errors and warnings interrupt the
 * screen reader (`alert`), success and info are read when it is idle
 * (`status`). A plain alert (`none`) is not announced.
 */
const ROLES: { [key in AlertIntent]: string | undefined } = {
  success: 'status',
  error: 'alert',
  warning: 'alert',
  info: 'status',
  none: undefined,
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
      role={ROLES[intent]}
      {...props}
      className={cx(
        styles.alert,
        props.className,
        styles[intent],
        onClose && styles.dismissible,
        title == null && styles.noTitle,
      )}
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className={styles.closeButton}
          aria-label={t('close')}
        >
          <IoIosClose aria-hidden="true" />
        </button>
      )}
      <div className={styles.title}>
        <Icon className={styles.icon} aria-hidden="true" />
        {/* One flex item, so text and elements in the title flow as text. */}
        {title != null && <span className={styles.titleText}>{title}</span>}
      </div>

      {/* `{details && <p />}` gives `false`. No empty box with a margin
          for that, but `0` is shown. */}
      {children != null && children !== false && children !== '' && (
        <div className={styles.content}>{children}</div>
      )}
    </div>
  );
}
