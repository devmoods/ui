// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import { type ReactNode } from 'react';
import { HiMiniAdjustmentsHorizontal } from 'react-icons/hi2';

import { NotificationBadge } from '../Badge';
import { Button } from '../Button';
import { Panel } from '../Panel';

export interface TableFilterPanelProps {
  filterCount?: number;
  children?: ReactNode;
}

export function TableFilterPanel({
  filterCount = 0,
  children,
}: TableFilterPanelProps) {
  return (
    <Ariakit.PopoverProvider>
      <Ariakit.PopoverDisclosure render={<Button variant="text" />}>
        <HiMiniAdjustmentsHorizontal />
        {filterCount > 0 && (
          <NotificationBadge count={filterCount} intent="none" />
        )}
      </Ariakit.PopoverDisclosure>
      <Ariakit.Popover>
        <Panel elevation="1">
          <Ariakit.PopoverHeading className="dmk-text-headline">
            Filters
          </Ariakit.PopoverHeading>
          <div className="dmk-margin-top-m">{children}</div>
        </Panel>
      </Ariakit.Popover>
    </Ariakit.PopoverProvider>
  );
}
