'use client';

import { Accordion, AccordionRow, Slider, Stack } from '@devmoods/ui';

// Hover and right-to-left styles. jsdom can not see them, so
// tests/hover-rtl.spec.ts checks them.
export default function Page() {
  return (
    <Stack padding="m" spacing="l">
      <Accordion defaultValue="open">
        <AccordionRow value="open" title="Shipping">
          <p>Ships in two days.</p>
        </AccordionRow>
      </Accordion>
      <div dir="rtl">
        <Slider aria-label="Right to left" defaultValue={25} />
      </div>
      <Slider aria-label="Left to right" defaultValue={25} />
    </Stack>
  );
}
