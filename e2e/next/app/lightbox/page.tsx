'use client';

import { Button, ImageLightbox, Stack } from '@devmoods/ui';
import { useState } from 'react';

// Enough photos for the thumbnail strip to scroll on a phone.
const PHOTOS = Array.from({ length: 20 }, (_, index) => ({
  src: `/test.png?photo=${index + 1}`,
  alt: `Photo ${index + 1}`,
}));

export default function Page() {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  return (
    <Stack padding="m">
      <Button onClick={() => setOpen(true)}>Show photos</Button>
      <ImageLightbox
        images={PHOTOS}
        currentImage={index}
        onImageChange={setIndex}
        open={open}
        onClose={() => setOpen(false)}
      />
    </Stack>
  );
}
