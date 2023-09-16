import * as React from 'react';
import { IoIosSettings } from 'react-icons/io/index.js';

import { DropdownMenu } from './DropdownMenu';
import { Stack } from './Layout';

export function Basic({ action }: any) {
  const items = [
    {
      label: 'Open',
      action: action('Open'),
    },
    {
      label: 'Test',
      action: action('Test'),
    },
    {
      label: 'Delete',
      action: action('Delete'),
    },
  ];
  return (
    <Stack alignItems="start">
      <DropdownMenu items={items} />
      <DropdownMenu
        items={items}
        label="Options"
        buttonProps={{ variant: 'text' }}
      />
      <DropdownMenu items={items} />
      <DropdownMenu
        items={items}
        arrow={false}
        buttonProps={{
          variant: 'text',
        }}
      />
      <DropdownMenu
        label={<IoIosSettings />}
        buttonProps={{
          variant: 'text',
        }}
        items={items}
        arrow={false}
      />
    </Stack>
  );
}
