import { action } from '@storybook/addon-actions';
import * as React from 'react';

import { Accordion, AccordionRow } from './Accordion';
import { Badge } from './Badge';
import { Stack } from './Layout';

export default {
  title: 'Accordion',
  component: Accordion
};

export function Basic() {
  return (
    <>
      <Accordion initialIndex={0}>
        <AccordionRow
          title={
            <Stack horizontal>
              <span>First</span>
              <Badge>1st</Badge>
            </Stack>
          }
        >
          First
        </AccordionRow>
        <AccordionRow title="Second">Second</AccordionRow>
        <AccordionRow title="Third">Third</AccordionRow>
        <AccordionRow title="Fourth">Fourth</AccordionRow>
      </Accordion>
    </>
  );
}
