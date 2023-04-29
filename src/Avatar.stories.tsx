import * as React from 'react';

import { Avatar } from './Avatar';
import { Stack } from './Layout';
import { Slider, useSliderState } from './Slider';
// @ts-ignore
import avatarImage from './storybook/test.png';

export function Basic() {
  const slider = useSliderState(40);
  return (
    <Stack>
      <div>
        <code>size = {slider.value}px</code>
      </div>
      <Slider {...slider} min={0} max={200} />

      <Avatar src={avatarImage} name="John Doe" size={slider.value} />
      <Avatar name="John Doe" size={slider.value} />
      <Avatar name="Man with many names" size={slider.value} />
      <Avatar name="John" size={slider.value} />
      <Avatar name="" size={slider.value} />
    </Stack>
  );
}
