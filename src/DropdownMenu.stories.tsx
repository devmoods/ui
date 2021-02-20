import { action } from '@storybook/addon-actions';
import * as React from 'react';
import { IoIosSettings } from 'react-icons/io';

import { DropdownMenu } from './DropdownMenu';

export default {
  title: 'DropdownMenu',
  component: DropdownMenu
};

export function Basic() {
  const items = [
    {
      label: 'Open',
      action: action('Open')
    },
    {
      label: 'Delete',
      action: action('Delete')
    }
  ];
  return (
    <>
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
          variant: 'text'
        }}
      />
      <DropdownMenu
        label={<IoIosSettings />}
        buttonProps={{
          variant: 'text'
        }}
        items={items}
        arrow={false}
      />
    </>
  );
}
