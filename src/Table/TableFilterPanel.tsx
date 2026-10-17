import styles from './Table.module.scss';

import { type ReactNode } from 'react';
import { HiMiniAdjustmentsHorizontal } from 'react-icons/hi2';

import { NotificationBadge } from '../Badge';
import { Button } from '../Button';
import { Popover } from '../Popover';

export interface TableFilterPanelProps {
  filterCount?: number;
  children?: ReactNode;
}

export function TableFilterPanel({
  filterCount = 0,
  children,
}: TableFilterPanelProps) {
  return (
    <NotificationBadge count={filterCount} intent="none" gap="12px">
      <Popover
        title="Filters"
        content={<div className="dmk-margin-top-s">{children}</div>}
        className={styles.filterPanel}
      >
        <Button variant="text" aria-label="Filters">
          <HiMiniAdjustmentsHorizontal />
        </Button>
      </Popover>
    </NotificationBadge>
  );
}
