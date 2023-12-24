import * as React from 'react';
import { IoIosEye, IoIosEyeOff } from 'react-icons/io/index.js';

import { Button } from './Button';
import { Input } from './Input';
import { Stack } from './Layout';

export const category = 'forms';

export function Basic() {
  const [show, setShow] = React.useState(false);
  return (
    <Stack>
      <Input id="username" label="Username" hint="A short memorable name" />
      <Input label="Your name" placeholder="John Wilkes Booth" />
      <Input label="Birthday" type="date" placeholder="" />
      <Input label="Amount" size={200} endAdornment="NOK" />
      <Input startAdornment="#" error="Invalid color" />
      <Input
        id="password"
        type={show ? 'text' : 'password'}
        endAdornment={
          <Button
            tabIndex={-1}
            variant="text"
            style={{ fontSize: 32, lineHeight: 1, padding: 0 }}
            onClick={() => setShow((s) => !s)}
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
