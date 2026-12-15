'use client';

import { Button, ImageLightbox, Stack } from '@devmoods/ui';
import { useState } from 'react';

function svg(width: number, height: number, body: string) {
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${body}</svg>`,
  )}`;
}

// A tall screenshot with small text, and a landscape photo.
const IMAGES = [
  {
    src: svg(
      780,
      2400,
      `<rect width="780" height="2400" fill="#111"/>${Array.from(
        { length: 60 },
        (_, index) =>
          `<text x="24" y="${60 + index * 38}" fill="#4ade80" font-size="22" font-family="monospace">line ${index + 1}</text>`,
      ).join('')}`,
    ),
    alt: 'Terminal',
    caption: 'A tall screenshot',
  },
  {
    src: svg(
      1200,
      800,
      '<rect width="1200" height="800" fill="#4a7"/><circle cx="600" cy="300" r="120" fill="#fd8"/>',
    ),
    alt: 'Landscape',
  },
];

export default function Page() {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  return (
    <Stack padding="m">
      <p>Pinch here to zoom the page.</p>
      <Button onClick={() => setOpen(true)}>Show screenshots</Button>
      <ImageLightbox
        images={IMAGES}
        currentImage={index}
        onImageChange={setIndex}
        zoom
        open={open}
        onClose={() => setOpen(false)}
      />
    </Stack>
  );
}
