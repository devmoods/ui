import * as React from 'react';

import { Image } from './Image';
import { Stack } from './Layout';
import { Radio, RadioGroup, useRadioGroupState } from './RadioGroup';
// @ts-ignore
import fallback from './storybook/fallback.png';
// @ts-ignore
import image from './storybook/test.png';

export function Basic() {
  return <Image src={image} />;
}

export function Fallback() {
  return <Image src="" fallback={fallback} />;
}

export function NoFallback() {
  return <Image src="" />;
}

export function Fit() {
  const fit = useRadioGroupState('none');
  return (
    <Stack>
      <RadioGroup as={Stack} {...fit} variant="toggleGroup" horizontal>
        <Radio value="cover">Cover</Radio>
        <Radio value="contain">Contain</Radio>
        <Radio value="fill">Fill</Radio>
        <Radio value="scale-down">Scale down</Radio>
        <Radio value="none">None</Radio>
      </RadioGroup>
      <div
        style={{
          width: 200,
          height: 300,
          backgroundColor: '#f0f0f0',
          display: 'flex'
        }}
      >
        <Image src={image} fit={fit.value as any} />
      </div>
    </Stack>
  );
}
