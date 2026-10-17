import { useState } from 'react';

import { Button } from './Button';
import { Input } from './Input';
import { Stack } from './Layout';
import { Popover } from './Popover';

export function Basic() {
  return (
    <Popover content="Some content in a popover.">
      <Button>Open popover</Button>
    </Popover>
  );
}

export function WithTitleAndArrow() {
  return (
    <Popover
      title="Filters"
      arrow
      placement="bottom-start"
      content={
        <Stack>
          <Input label="Name" />
          <Button>Apply</Button>
        </Stack>
      }
    >
      <Button>Filters</Button>
    </Popover>
  );
}

export function Placements() {
  return (
    <Stack horizontal>
      {(['top', 'right', 'bottom', 'left'] as const).map((placement) => (
        <Popover
          key={placement}
          placement={placement}
          arrow
          content={placement}
        >
          <Button>{placement}</Button>
        </Popover>
      ))}
    </Stack>
  );
}

export function Controlled() {
  const [open, setOpen] = useState(false);
  return (
    <Stack horizontal alignItems="center">
      <Popover
        open={open}
        onOpenChange={setOpen}
        content={<Button onClick={() => setOpen(false)}>Close</Button>}
      >
        <Button>Toggle</Button>
      </Popover>
      <span>Open: {String(open)}</span>
    </Stack>
  );
}
