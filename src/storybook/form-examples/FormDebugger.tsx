import { type ReactNode } from 'react';

import { Accordion, AccordionRow } from '../../index.js';

export interface FormDebuggerProps {
  data: { [key: string]: any };
  renderTab?: (data: { [key: string]: any }) => ReactNode;
}

export function FormDebugger({ data: tabs, renderTab }: FormDebuggerProps) {
  const tabKeys = Object.keys(tabs);

  return (
    <Accordion initialIndex={0}>
      {tabKeys.map((tabKey) => {
        return (
          <AccordionRow key={tabKey} title={tabKey}>
            {renderTab?.(tabs[tabKey])}
          </AccordionRow>
        );
      })}
    </Accordion>
  );
}
