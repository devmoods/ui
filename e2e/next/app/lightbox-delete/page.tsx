'use client';

import { Button, ImageLightbox, Stack } from '@devmoods/ui';
import { useState } from 'react';

// A gallery where photos can be deleted while the lightbox is open. The
// index is not changed on delete, so the lightbox must handle an index
// that is out of range, and no photos at all.
export default function Page() {
  const [photos, setPhotos] = useState(() =>
    Array.from({ length: 3 }, (_, index) => `Photo ${index + 1}`),
  );
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  return (
    <Stack padding="m">
      <Button onClick={() => setOpen(true)}>Show photos</Button>
      <ImageLightbox
        images={photos.map((name) => ({
          src: `/test.png?photo=${encodeURIComponent(name)}`,
          alt: name,
          caption: (
            <Button
              onClick={() =>
                setPhotos((current) => current.filter((item) => item !== name))
              }
            >
              Delete {name}
            </Button>
          ),
        }))}
        currentImage={index}
        onImageChange={setIndex}
        open={open}
        onClose={() => setOpen(false)}
      />
    </Stack>
  );
}
