import * as React from 'react';

import { Avatar } from './Avatar';
import { Stack } from './Layout';
import { Slider } from './Slider';
// @ts-ignore
import avatarImage from './storybook/test.png';

export function Basic() {
  const [value, setValue] = React.useState(20);
  const onChange: React.ChangeEventHandler<HTMLInputElement> = e =>
    setValue(+e.currentTarget.value);

  return (
    <Stack>
      <div>
        <code>size = {value}px</code>
      </div>
      <Slider value={value} onChange={onChange} min={0} max={200} />

      <Avatar src={avatarImage} name="John Doe" size={value} />
      <Avatar name="John Doe" size={value} />
      <Avatar name="Man with many names" size={value} />
      <Avatar name="John" size={value} />
      <Avatar name="" size={value} />
    </Stack>
  );
}
