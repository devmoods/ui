import * as Ariakit from '@ariakit/react';
import { isValidElement, type ReactNode } from 'react';

import styles from './Tooltip.module.scss';

export interface TooltipProps {
  title?: ReactNode;
  children?: ReactNode;
}

export function Tooltip({ title, children }: TooltipProps) {
  return (
    <Ariakit.TooltipProvider>
      <Ariakit.TooltipAnchor
        className={styles.link}
        render={isValidElement(children) ? children : <span>{children}</span>}
      ></Ariakit.TooltipAnchor>

      <Ariakit.Tooltip className={styles.tooltip}>{title}</Ariakit.Tooltip>
    </Ariakit.TooltipProvider>
  );
}
