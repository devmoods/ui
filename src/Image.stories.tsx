import { useState } from 'react';

import { Button } from './Button';
import { Image, ImageContainer } from './Image';
import { ImageLightbox } from './ImageLightbox';
import { Stack } from './Layout';
import { Radio, RadioGroup, useRadioGroupState } from './RadioGroup';
// @ts-expect-error: importing files
import fallback from './storybook/fallback.png';
// @ts-expect-error: importing files
import image from './storybook/test.png';
import { useBoolean } from './useBoolean';

export function Basic() {
  return <Image src={image} />;
}

export function InContainer() {
  return (
    <ImageContainer>
      <Image src={image} />
    </ImageContainer>
  );
}

export function Lightbox() {
  const state = useBoolean(false);
  const [index, setIndex] = useState<number>(0);
  const images = [image, fallback];
  return (
    <>
      <ImageLightbox
        images={images}
        currentImage={index}
        onImageChange={setIndex}
        open={state.value}
        onClose={state.disable}
      />
      <Button onClick={state.enable}>Open</Button>
    </>
  );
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
          display: 'flex',
        }}
      >
        <Image src={image} fit={fit.value as any} />
      </div>
    </Stack>
  );
}
