import { IoIosSettings } from 'react-icons/io/index.js';

import { DropdownMenu } from './DropdownMenu';
import { Stack } from './Layout';
import { type StoryProps } from './storybook/App';

export function Basic({ action }: StoryProps) {
  const items = [
    {
      label: 'View',
      action: action('Open'),
    },
    {
      label: 'Edit',
      action: action('Test'),
    },
    {
      label: <span className="dmk-text-muted">Delete</span>,
    },
    { label: null, separator: true },
    {
      label: 'Report',
      action: action('Report'),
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
