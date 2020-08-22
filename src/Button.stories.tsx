import { action } from '@storybook/addon-actions';
import React from 'react';
import { IoIosTrash } from 'react-icons/io';

import { Button } from './Button';

export default {
  title: 'Button',
  component: Button
};

export function Basic() {
  return (
    <>
      <div>
        <Button variant="contained" intent="danger">
          Danger
          <IoIosTrash />
        </Button>
        <Button variant="outlined" intent="danger">
          Danger
          <IoIosTrash />
        </Button>
        <Button variant="text" intent="danger">
          Danger
          <IoIosTrash />
        </Button>
      </div>
      <div>
        <Button variant="contained">None</Button>
        <Button variant="outlined">None</Button>
        <Button variant="text">None</Button>
      </div>
      <div>
        <Button
          style={{
            ['--color' as any]: 'green',
            ['--hover-color' as any]: 'black'
          }}
        >
          Random Colors
        </Button>
      </div>
    </>
  );
}
