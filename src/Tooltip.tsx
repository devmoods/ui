import * as Ariakit from '@ariakit/react';
import { type ReactElement } from 'react';

import styles from './Tooltip.module.scss';

export interface TooltipProps {
  trigger?: ReactElement;
  children?: React.ReactNode;
}

export function Tooltip({ trigger, children }: TooltipProps) {
  return (
    <Ariakit.TooltipProvider>
      <Ariakit.TooltipAnchor
        className={styles.link}
        render={trigger ?? <></>}
      ></Ariakit.TooltipAnchor>

      <Ariakit.Tooltip className={styles.tooltip}>{children}</Ariakit.Tooltip>
    </Ariakit.TooltipProvider>
  );
}
