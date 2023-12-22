import * as React from 'react';

import { Button } from './Button';
import { Image, ImageContainer } from './Image';
import { ImageLightbox } from './ImageLightbox';
import { Stack } from './Layout';
import { Radio, RadioGroup, useRadioGroupState } from './RadioGroup';
// @ts-ignore
import fallback from './storybook/fallback.png';
// @ts-ignore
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
  const [index, setIndex] = React.useState<number>(0);
  const images = [image, fallback];
  return (
    <>
      <ImageLightbox
        mainSrc={images[index]}
        nextSrc={images[(index + 1) % images.length]}
        prevSrc={images[(index + images.length - 1) % images.length]}
        open={state.value}
        onClose={state.disable}
        onPrev={() =>
          setIndex(
            (prevIndex) => (prevIndex + images.length - 1) % images.length,
          )
        }
        onNext={() => setIndex((prevIndex) => (prevIndex + 1) % images.length)}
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
