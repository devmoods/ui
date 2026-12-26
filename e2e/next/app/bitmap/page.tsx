'use client';

import { useQuery } from '@devmoods/ui';
import { useEffect, useState } from 'react';

export default function BitmapPage() {
  const [width, setWidth] = useState(1);
  const [cached, setCached] = useState<{ image: ImageBitmap }>();
  const { data, refetch, resolvedCount } = useQuery(
    async () => ({
      image:
        cached?.image ?? (await createImageBitmap(new ImageData(width, 1))),
    }),
    [width],
  );
  const image = data?.image;

  useEffect(() => () => image?.close(), [image]);

  return (
    <>
      <output aria-label="Width">{image?.width}</output>
      <output aria-label="Requests">{resolvedCount}</output>
      <output aria-label="Reference">{cached === data ? 'same' : 'new'}</output>
      <button type="button" onClick={() => setWidth(2)}>
        Next record
      </button>
      <button
        type="button"
        onClick={() => {
          setCached(data ?? undefined);
          refetch();
        }}
      >
        Refetch cached image
      </button>
    </>
  );
}
