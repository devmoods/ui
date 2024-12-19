import styles from './Tooltip.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import { isValidElement, type ReactNode } from 'react';

export interface TooltipProps {
  title?: ReactNode;
  children?: ReactNode;
}

export function Tooltip({ title, children }: TooltipProps) {
  return (
    <Ariakit.TooltipProvider timeout={400}>
      <Ariakit.TooltipAnchor
        render={isValidElement(children) ? children : <span>{children}</span>}
      />

      <Ariakit.Tooltip unmountOnHide className={styles.tooltip}>
        {title}
      </Ariakit.Tooltip>
    </Ariakit.TooltipProvider>
  );
}
