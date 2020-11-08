import * as React from 'react';
import { IoIosEye, IoIosEyeOff } from 'react-icons/io';

import { Button } from './Button';
import { Input } from './Input';
import { Stack } from './Layout';

export default {
  title: 'Input',
  component: Input
};

export function Basic() {
  const [show, setShow] = React.useState(false);
  return (
    <Stack>
      <Input id="username" label="Username" hint="A short memorable name" />
      <Input id="name" label="Your name" placeholder="John Wilkes Booth" />
      <Input label="Amount" size={200} endAdornment="NOK" />
      <Input id="hex-color" startAdornment="#" error="hello" />
      <Input
        id="password"
        type={show ? 'text' : 'password'}
        endAdornment={
          <Button
            tabIndex={-1}
            variant="text"
            style={{ fontSize: 32, lineHeight: 1, padding: 0 }}
            onClick={() => setShow(s => !s)}
          >
            {show ? <IoIosEye /> : <IoIosEyeOff />}
          </Button>
        }
      />
      <Input placeholder="Write something..." multiline />
      <Input value="Some Input here" disabled />
    </Stack>
  );
}
